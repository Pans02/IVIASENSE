"""ETL: de un archivo subido al modelo analitico (estrella).

Pasos:
  1. Buscar la importacion y su archivo.
  2. Leer el archivo (CSV o Excel) con pandas.
  3. Mapear las columnas del usuario a los conceptos del modelo.
  4. Limpiar fila a fila (fechas, numeros); descartar las que no sirven.
  5. Cargar analitica.dim_producto, analitica.dim_negocio y analitica.fact_ventas.
  6. Actualizar gestion.importaciones y registrar el proceso en gestion.procesos.
"""

from __future__ import annotations

import json
import uuid
from io import BytesIO
from pathlib import Path
from urllib.parse import quote

import httpx

import pandas as pd
from sqlalchemy import text

from codigo.etl.bd import motor
from codigo.etl.limpieza import a_fecha, a_numero, clave_tiempo
from codigo.etl.mapeo import (
    faltan_obligatorias,
    inferir_por_contenido,
    mapear_columnas,
    validar_por_contenido,
)
from codigo.ia.hallazgos import generar_hallazgos
from codigo.nucleo.configuracion import configuracion


class ErrorEtl(Exception):
    """Problema que impide procesar el archivo (formato, columnas...)."""


def _origen_archivo(ubicacion: str) -> Path | BytesIO:
    """Donde esta el archivo subido: en la carpeta local compartida con el
    servidor (desarrollo/Docker) o en Supabase Storage (despliegue en
    Vercel, sin disco compartido - ver almacenamiento.ts del servidor)."""
    if configuracion.supabase_url:
        url = configuracion.supabase_url.rstrip("/")
        ruta = "/".join(quote(parte) for parte in ubicacion.split("/"))
        clave = configuracion.supabase_clave_servicio or ""
        try:
            respuesta = httpx.get(
                f"{url}/storage/v1/object/{configuracion.supabase_bucket}/{ruta}",
                headers={"Authorization": f"Bearer {clave}", "apikey": clave},
                timeout=60,
            )
        except httpx.HTTPError as e:
            raise ErrorEtl("No se pudo descargar el archivo del almacenamiento") from e
        if respuesta.status_code != 200:
            raise ErrorEtl("No se encontro el archivo en el almacenamiento")
        return BytesIO(respuesta.content)
    ruta_local = configuracion.carpeta_almacenamiento_abs / ubicacion
    if not ruta_local.exists():
        raise ErrorEtl(f"No se encontro el archivo en {ruta_local}")
    return ruta_local


def _leer_archivo(ruta: Path | BytesIO, formato: str) -> pd.DataFrame:
    if formato == "csv":
        return pd.read_csv(
            ruta, sep=None, engine="python", dtype=str, keep_default_na=False
        )
    if formato in ("xlsx", "xls"):
        return pd.read_excel(ruta, dtype=str).fillna("")
    raise ErrorEtl(f"Formato no soportado: {formato}")


def ejecutar_etl(id_importacion: str) -> dict:
    eng = motor()

    with eng.begin() as cx:
        fila = cx.execute(
            text(
                """
                SELECT i.id, a.id_negocio, a.ubicacion, a.formato,
                       CAST(i.tipo AS text) AS tipo
                FROM gestion.importaciones i
                JOIN gestion.archivos a ON a.id = i.id_archivo
                WHERE i.id = :id
                """
            ),
            {"id": id_importacion},
        ).first()

    if fila is None:
        raise ErrorEtl("La importacion no existe")

    id_negocio: str = fila.id_negocio
    # "ventas" (dinero que entra) o "gastos" (dinero que sale) - confirmado
    # por la persona en ResultadoImportacion.tsx antes de procesar (Semana
    # 21). Sin esta distincion, un archivo de gastos/compras se contaba como
    # ingreso: "Gasto operacional $690.200" quedaba como una "venta" de
    # $690.200 en vez de un gasto que reduce el margen. Ver _transformar.
    tipo: str = fila.tipo

    try:
        df = _leer_archivo(_origen_archivo(fila.ubicacion), fila.formato)
        columnas = [str(c) for c in df.columns]
        # 1) por el nombre de la columna (sinonimos conocidos); 2) lo que no
        # se identifico asi, se intenta de nuevo mirando el contenido real de
        # la columna (Semana 19) - para no rechazar un archivo solo porque
        # una columna tiene un nombre que el diccionario no previo.
        mapa = mapear_columnas(columnas)
        # red de seguridad: si el nombre de una columna engaño al mapeo (ej.
        # "Centro de Costo" contiene la palabra "costo" pero es una categoria
        # de texto, no un monto), se descarta antes de seguir - ver el
        # docstring de validar_por_contenido.
        mapa = validar_por_contenido(df, mapa)
        mapa = inferir_por_contenido(df, mapa)
        faltan = faltan_obligatorias(mapa)
        if faltan:
            raise ErrorEtl(_mensaje_columnas_faltantes(faltan))

        supuestos = _supuestos_aplicados(mapa)
        ventas, errores, posible_mezcla = _transformar(df, mapa, id_negocio, tipo)
        if posible_mezcla:
            supuestos.append(
                "Este archivo tiene una mezcla real de montos positivos y "
                "negativos: podria juntar ventas y gastos en un mismo "
                f'archivo, cargado entero como "{tipo}". Si es asi, separa '
                "las filas en dos archivos (uno de ventas, otro de gastos) "
                "para que los indicadores sean correctos."
            )

        with eng.begin() as cx:
            _asegurar_dim_negocio(cx, id_negocio)
            id_por_producto = _cargar_productos(cx, id_negocio, ventas)
            id_por_sucursal = _cargar_dimension_opcional(
                cx, "dim_sucursal", "id_sucursal", id_negocio, ventas, "sucursal"
            )
            id_por_medio_pago = _cargar_dimension_opcional(
                cx, "dim_medio_pago", "id_medio_pago", id_negocio, ventas, "medio_pago"
            )
            insertadas, fuera_de_calendario = _cargar_hechos(
                cx,
                id_negocio,
                id_importacion,
                ventas,
                id_por_producto,
                id_por_sucursal,
                id_por_medio_pago,
            )
            errores += fuera_de_calendario
            _marcar_ok(cx, id_importacion, id_negocio, insertadas, errores, mapa, supuestos)

        # Orquestador sin IA (decision 0005): el ETL, al terminar bien, es
        # quien decide disparar el generador de hallazgos - no hace falta
        # preguntarle a ningun modelo "que hago ahora". Best effort: si
        # falla, no debe romper la respuesta de "archivo procesado".
        if insertadas > 0:
            generar_hallazgos(id_negocio)

        return {
            "estado": "completado",
            "cargados": insertadas,
            "con_error": errores,
            "columnas_usadas": {k: v for k, v in mapa.items() if v},
            "supuestos": supuestos,
        }

    except ErrorEtl as e:
        _marcar_error(id_importacion, id_negocio, str(e))
        return {"estado": "error", "detalle": str(e)}
    except Exception as e:  # noqa: BLE001  (cualquier fallo se registra)
        _marcar_error(id_importacion, id_negocio, f"Error inesperado: {e}")
        return {"estado": "error", "detalle": str(e)}


def _mensaje_columnas_faltantes(faltan: list[str]) -> str:
    """Mensaje especifico segun que es lo que de verdad falta - no un generico
    "no se identificaron columnas" (Semana 19). 'producto' y 'cantidad' ya no
    pueden aparecer aca: tienen un valor por defecto (ver OBLIGATORIOS en
    mapeo.py), asi que si esto se dispara es porque falta algo que
    realmente no se puede inventar: una fecha, o cualquier dato de dinero."""
    tiene_fecha = "fecha" not in faltan
    tiene_monto = "precio o total" not in faltan
    if not tiene_fecha and not tiene_monto:
        return (
            "No pudimos encontrar una columna de fecha ni de precio/monto en tu "
            "archivo (ni por su nombre ni por sus valores). Sin esos dos datos "
            "no se puede calcular nada: revisa que el archivo tenga al menos "
            "una columna con fechas y otra con un valor en dinero."
        )
    if not tiene_fecha:
        return (
            "No pudimos encontrar una columna de fecha en tu archivo (ni por "
            "su nombre ni por sus valores). Sin fecha no se puede armar una "
            "tendencia en el tiempo: revisa que exista una columna con fechas."
        )
    return (
        "No pudimos encontrar una columna de precio, monto o total en tu "
        "archivo (ni por su nombre ni por sus valores). Sin un dato de "
        "dinero no se pueden calcular ingresos ni margen."
    )


def _supuestos_aplicados(mapa: dict[str, str | None]) -> list[str]:
    """Que se asumio porque el archivo no traia esa columna (Semana 19): se
    le muestra siempre a la persona, nunca queda escondido."""
    supuestos: list[str] = []
    if not mapa.get("producto"):
        supuestos.append(
            'No encontramos una columna de producto: todas las filas se '
            'agruparon bajo un unico item llamado "General".'
        )
    if not mapa.get("cantidad"):
        supuestos.append(
            "No encontramos una columna de cantidad: se asumio 1 unidad por fila."
        )
    return supuestos


# --- transformacion -------------------------------------------------------

def _transformar(
    df: pd.DataFrame, mapa: dict[str, str | None], id_negocio: str, tipo: str = "ventas"
) -> tuple[list[dict], int, bool]:
    ventas: list[dict] = []
    errores = 0
    col = mapa  # alias corto
    es_gasto = tipo == "gastos"
    positivos = 0
    negativos = 0

    for _, r in df.iterrows():
        f = a_fecha(r[col["fecha"]])
        # producto y cantidad ya no son obligatorios (Semana 19): si el
        # archivo no trae esa columna, se usa un valor por defecto para TODAS
        # las filas (documentado en _supuestos_aplicados). Si la columna SI
        # existe pero una celda puntual viene vacia, esa fila puntual se
        # sigue descartando mas abajo, como antes - solo se asume el valor
        # cuando la columna no existe en absoluto.
        nombre = str(r[col["producto"]]).strip() if col.get("producto") else "General"
        cant = a_numero(r[col["cantidad"]]) if col.get("cantidad") else 1.0
        precio = a_numero(r[col["precio"]]) if col["precio"] else None
        total = a_numero(r[col["total"]]) if col.get("total") else None
        costo = a_numero(r[col["costo"]]) if col.get("costo") else 0.0
        dcto = a_numero(r[col["descuento"]]) if col.get("descuento") else 0.0

        if precio is None and total is not None and cant:
            precio = (total + (dcto or 0)) / cant

        if f is None or not nombre or cant is None or precio is None:
            errores += 1
            continue

        monto = total if total is not None else cant * precio - (dcto or 0)
        if monto > 0:
            positivos += 1
        elif monto < 0:
            negativos += 1

        # Semana 21: un archivo de gastos/compras describe dinero que SALE
        # del negocio, no ventas. Contarlo como ingreso (el bug real que
        # motivo este cambio) inflaba ingresos y margen con gasto operativo -
        # "Gasto operacional $690.200" aparecia como una venta de $690.200 en
        # vez de reducir el margen en esa cifra. Aca el mismo monto pasa
        # integro a costo, con ingreso en cero, para que el resto del motor
        # de indicadores (que solo suma "ingreso" y "costo") lo refleje bien
        # sin necesitar una tabla ni un indicador aparte.
        if es_gasto:
            ingreso = 0.0
            costo_fila = monto
            margen = -monto
        else:
            ingreso = monto
            costo_fila = (costo or 0) * cant
            margen = ingreso - costo_fila

        # Opcionales: si el archivo no trae la columna, o la fila viene vacia,
        # la venta se carga igual, solo sin ese dato (ver mapeo.OPCIONALES).
        sucursal = str(r[col["sucursal"]]).strip() if col.get("sucursal") else ""
        medio_pago = str(r[col["medio_pago"]]).strip() if col.get("medio_pago") else ""

        ventas.append(
            {
                "id_tiempo": clave_tiempo(f),
                "producto": nombre,
                "sucursal": sucursal or None,
                "medio_pago": medio_pago or None,
                "cantidad": cant,
                "precio_unitario": precio,
                "descuento": dcto or 0,
                "ingreso": ingreso,
                "costo": costo_fila,
                "margen": margen,
            }
        )

    # Posible archivo mezclado (Semana 22): en Chile, el SII exige llevar los
    # libros de Compras y de Ventas por separado, asi que la mayoria de los
    # exports contables ya vienen separados por naturaleza - pero un libro
    # de caja informal (una planilla armada a mano, sin pasar por un sistema
    # contable) puede mezclar ingresos y gastos en el mismo archivo, a veces
    # distinguidos solo por el signo del monto. Elegir "ventas" o "gastos"
    # para el archivo COMPLETO (paso anterior) seria incorrecto para la mitad
    # de esas filas. No se intenta separar solo por signo (mismo riesgo que
    # adivinar por nombre de columna - un monto negativo en un archivo de
    # ventas casi siempre es solo una devolucion, no un gasto) - se avisa
    # para que la persona lo revise, en vez de mezclar todo en silencio.
    total_valido = positivos + negativos
    posible_mezcla = (
        total_valido >= 10
        and min(positivos, negativos) >= 5
        and min(positivos, negativos) / total_valido >= 0.15
    )

    return ventas, errores, posible_mezcla


# --- carga --------------------------------------------------------------

def _asegurar_dim_negocio(cx, id_negocio: str) -> None:
    cx.execute(
        text(
            """
            INSERT INTO analitica.dim_negocio
                (id_negocio, nombre, sector, region, tamano, fecha_inicio, estado)
            SELECT id, nombre, sector, region, tamano,
                   make_date(coalesce(anio_inicio, 2000), 1, 1), estado
            FROM gestion.negocios WHERE id = :id
            ON CONFLICT (id_negocio) DO NOTHING
            """
        ),
        {"id": id_negocio},
    )


def _cargar_productos(cx, id_negocio: str, ventas: list[dict]) -> dict[str, str]:
    nombres = sorted({v["producto"] for v in ventas})
    for nombre in nombres:
        cx.execute(
            text(
                """
                INSERT INTO analitica.dim_producto (id_producto, id_negocio, nombre)
                VALUES (:idp, :idn, :nombre)
                ON CONFLICT (id_negocio, nombre) DO NOTHING
                """
            ),
            {"idp": uuid.uuid4().hex, "idn": id_negocio, "nombre": nombre},
        )
    filas = cx.execute(
        text(
            "SELECT id_producto, nombre FROM analitica.dim_producto "
            "WHERE id_negocio = :idn"
        ),
        {"idn": id_negocio},
    ).all()
    return {f.nombre: f.id_producto for f in filas}


def _cargar_dimension_opcional(
    cx,
    tabla: str,
    columna_id: str,
    id_negocio: str,
    ventas: list[dict],
    campo: str,
) -> dict[str, str]:
    """Alta bajo demanda de una dimension opcional (sucursal, medio de pago):
    solo se crea si al menos una fila del archivo trae ese dato. Devuelve
    {nombre: id} para las filas que sí lo traen; las que no, quedan sin
    entrada (la venta se carga con esa columna en NULL)."""
    nombres = sorted({v[campo] for v in ventas if v.get(campo)})
    if not nombres:
        return {}
    for nombre in nombres:
        cx.execute(
            text(
                f"""
                INSERT INTO analitica.{tabla} ({columna_id}, id_negocio, nombre)
                VALUES (:idd, :idn, :nombre)
                ON CONFLICT (id_negocio, nombre) DO NOTHING
                """
            ),
            {"idd": uuid.uuid4().hex, "idn": id_negocio, "nombre": nombre},
        )
    filas = cx.execute(
        text(
            f"SELECT {columna_id} AS id, nombre FROM analitica.{tabla} "
            "WHERE id_negocio = :idn"
        ),
        {"idn": id_negocio},
    ).all()
    return {f.nombre: f.id for f in filas}


def _cargar_hechos(
    cx,
    id_negocio: str,
    id_importacion: str,
    ventas: list[dict],
    id_por_producto: dict[str, str],
    id_por_sucursal: dict[str, str],
    id_por_medio_pago: dict[str, str],
) -> tuple[int, int]:
    """Devuelve (insertadas, fuera_de_calendario)."""
    tiempos_ok = {
        r.id_tiempo
        for r in cx.execute(text("SELECT id_tiempo FROM analitica.dim_tiempo")).all()
    }
    insertadas = 0
    fuera_de_calendario = 0
    for v in ventas:
        if v["id_tiempo"] not in tiempos_ok:
            fuera_de_calendario += 1
            continue  # fecha fuera del calendario cargado (ver dim_tiempo)
        cx.execute(
            text(
                """
                INSERT INTO analitica.fact_ventas
                  (id_venta, id_tiempo, id_negocio, id_producto, id_sucursal,
                   id_medio_pago, id_importacion,
                   cantidad, precio_unitario, descuento, ingreso, costo, margen)
                VALUES
                  (:idv, :idt, :idn, :idp, :ids, :idmp, :idimp,
                   :cant, :precio, :dcto, :ingreso, :costo, :margen)
                """
            ),
            {
                "idv": uuid.uuid4().hex,
                "idt": v["id_tiempo"],
                "idn": id_negocio,
                "idp": id_por_producto[v["producto"]],
                "ids": id_por_sucursal.get(v["sucursal"]) if v.get("sucursal") else None,
                "idmp": id_por_medio_pago.get(v["medio_pago"]) if v.get("medio_pago") else None,
                "idimp": id_importacion,
                "cant": v["cantidad"],
                "precio": v["precio_unitario"],
                "dcto": v["descuento"],
                "ingreso": v["ingreso"],
                "costo": v["costo"],
                "margen": v["margen"],
            },
        )
        insertadas += 1
    return insertadas, fuera_de_calendario


# --- registrar el resultado -------------------------------------------

def _marcar_ok(
    cx, id_imp: str, id_negocio: str, cargadas: int, errores: int, mapa, supuestos
) -> None:
    obs = f"{cargadas} ventas cargadas al panel, {errores} filas descartadas."
    if supuestos:
        obs += " " + " ".join(supuestos)
    cx.execute(
        text(
            """
            UPDATE gestion.importaciones
            SET estado = 'completado', procesado = true, fecha_fin = now(),
                registros_validos = :ok, registros_error = :err,
                observaciones = :obs
            WHERE id = :id
            """
        ),
        {"id": id_imp, "ok": cargadas, "err": errores, "obs": obs},
    )
    cx.execute(
        text(
            """
            INSERT INTO gestion.procesos
              (id, id_negocio, tipo_proceso, descripcion, estado, resultado)
            VALUES (:id, :idn, 'etl', :desc, 'completado', CAST(:res AS jsonb))
            """
        ),
        {
            "id": uuid.uuid4().hex,
            "idn": id_negocio,
            "desc": f"ETL de la importacion {id_imp}",
            "res": json.dumps(
                {
                    "idImportacion": id_imp,
                    "cargadas": cargadas,
                    "errores": errores,
                    "columnas": {k: v for k, v in mapa.items() if v},
                    "supuestos": supuestos,
                }
            ),
        },
    )


def _marcar_error(id_imp: str, id_negocio: str, detalle: str) -> None:
    with motor().begin() as cx:
        cx.execute(
            text(
                """
                UPDATE gestion.importaciones
                SET estado = 'error', fecha_fin = now(), observaciones = :obs
                WHERE id = :id
                """
            ),
            {"id": id_imp, "obs": detalle},
        )
        cx.execute(
            text(
                """
                INSERT INTO gestion.procesos
                  (id, id_negocio, tipo_proceso, descripcion, estado, observaciones)
                VALUES (:id, :idn, 'etl', :desc, 'error', :obs)
                """
            ),
            {
                "id": uuid.uuid4().hex,
                "idn": id_negocio,
                "desc": f"ETL de la importacion {id_imp}",
                "obs": detalle,
            },
        )
