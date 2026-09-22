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
from pathlib import Path

import pandas as pd
from sqlalchemy import text

from codigo.etl.bd import motor
from codigo.etl.limpieza import a_fecha, a_numero, clave_tiempo
from codigo.etl.mapeo import faltan_obligatorias, mapear_columnas
from codigo.ia.hallazgos import generar_hallazgos
from codigo.nucleo.configuracion import configuracion


class ErrorEtl(Exception):
    """Problema que impide procesar el archivo (formato, columnas...)."""


def _leer_archivo(ruta: Path, formato: str) -> pd.DataFrame:
    if not ruta.exists():
        raise ErrorEtl(f"No se encontro el archivo en {ruta}")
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
                SELECT i.id, a.id_negocio, a.ubicacion, a.formato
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
    ruta = configuracion.carpeta_almacenamiento_abs / fila.ubicacion

    try:
        df = _leer_archivo(ruta, fila.formato)
        columnas = [str(c) for c in df.columns]
        mapa = mapear_columnas(columnas)
        faltan = faltan_obligatorias(mapa)
        if faltan:
            raise ErrorEtl(
                "No se pudieron identificar las columnas: " + ", ".join(faltan)
            )

        ventas, errores = _transformar(df, mapa, id_negocio)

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
            _marcar_ok(cx, id_importacion, id_negocio, insertadas, errores, mapa)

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
        }

    except ErrorEtl as e:
        _marcar_error(id_importacion, id_negocio, str(e))
        return {"estado": "error", "detalle": str(e)}
    except Exception as e:  # noqa: BLE001  (cualquier fallo se registra)
        _marcar_error(id_importacion, id_negocio, f"Error inesperado: {e}")
        return {"estado": "error", "detalle": str(e)}


# --- transformacion -------------------------------------------------------

def _transformar(
    df: pd.DataFrame, mapa: dict[str, str | None], id_negocio: str
) -> tuple[list[dict], int]:
    ventas: list[dict] = []
    errores = 0
    col = mapa  # alias corto

    for _, r in df.iterrows():
        f = a_fecha(r[col["fecha"]])
        nombre = str(r[col["producto"]]).strip()
        cant = a_numero(r[col["cantidad"]])
        precio = a_numero(r[col["precio"]]) if col["precio"] else None
        total = a_numero(r[col["total"]]) if col.get("total") else None
        costo = a_numero(r[col["costo"]]) if col.get("costo") else 0.0
        dcto = a_numero(r[col["descuento"]]) if col.get("descuento") else 0.0

        if precio is None and total is not None and cant:
            precio = (total + (dcto or 0)) / cant

        if f is None or not nombre or cant is None or precio is None:
            errores += 1
            continue

        ingreso = total if total is not None else cant * precio - (dcto or 0)
        margen = ingreso - (costo or 0) * cant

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
                "costo": (costo or 0) * cant,
                "margen": margen,
            }
        )

    return ventas, errores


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

def _marcar_ok(cx, id_imp: str, id_negocio: str, cargadas: int, errores: int, mapa) -> None:
    obs = f"{cargadas} ventas cargadas al panel, {errores} filas descartadas."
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
