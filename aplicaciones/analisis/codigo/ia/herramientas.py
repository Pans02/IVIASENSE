"""Herramientas (tools) que los agentes de IA pueden pedir ejecutar.

Cada herramienta tiene dos partes:

  1. Su "definicion" en JSON Schema (`DEFINICIONES`): nombre, descripcion, y
     que parametros acepta. Esto es lo unico que ve el modelo de lenguaje —
     asi sabe que herramientas existen y como pedirlas.
  2. Su implementacion en Python (`_resumen`, `_tendencia`, `_productos`):
     la funcion real que consulta las vistas SQL del esquema `analitica`
     (las mismas que usa el panel, Semana 7-8) y devuelve el resultado como
     un diccionario simple.

Regla de seguridad (decision 0005): el modelo nunca ve SQL ni toca la base
de datos. Solo puede pedir "ejecuta la herramienta X con estos parametros";
la ejecucion real la hace este archivo. El "id_negocio" nunca lo elige el
modelo — lo inyecta quien llama a `ejecutar_herramienta`, siempre a partir
de la sesion real del usuario, nunca de lo que el modelo escriba.
"""

from __future__ import annotations

from datetime import date
from typing import Any, Callable

import httpx
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from codigo.etl.bd import motor
from codigo.nucleo.configuracion import configuracion


class ErrorHerramienta(Exception):
    """La herramienta pedida no existe, o fallo al ejecutarla."""


def moneda_del_negocio(id_negocio: str) -> str:
    """Moneda real del negocio (ej. "CLP"), para no dejar que el modelo
    invente una (probado: sin esto, respondio en €)."""
    with motor().connect() as cx:
        fila = cx.execute(
            text("SELECT moneda FROM gestion.negocios WHERE id = :id"),
            {"id": id_negocio},
        ).first()
    return fila[0] if fila else "CLP"


def contexto_del_negocio(id_negocio: str) -> dict[str, str]:
    """Rubro, sector y ubicacion del negocio (Semana 22).

    La plataforma esta pensada para cualquier tipo de PYME (cafeteria,
    peluqueria, ferreteria, restaurante, tienda de ropa...) - el modelo de
    datos ya es generico (fecha+producto+cantidad+precio no le importa si
    "producto" es un corte de pelo o un plato de comida), pero hasta ahora
    ni el chatbot ni los hallazgos sabian a que tipo de negocio le estaban
    hablando: solo veian numeros sueltos. Sin este contexto, una sugerencia
    como "compra mas stock de este producto" puede sonar rara para un
    negocio de servicios, donde "producto" en realidad es un servicio que se
    agenda, no algo que se guarda en una bodega.
    """
    with motor().connect() as cx:
        fila = cx.execute(
            text(
                """
                SELECT nombre, sector, area, region, comuna
                FROM gestion.negocios WHERE id = :id
                """
            ),
            {"id": id_negocio},
        ).first()
    if not fila:
        return {}
    return {
        clave: valor
        for clave, valor in {
            "nombre": fila.nombre,
            "sector": fila.sector,
            "rubro": fila.area,
            "region": fila.region,
            "comuna": fila.comuna,
        }.items()
        if valor
    }


def _formatear_monto(valor: float, moneda: str) -> str:
    """Texto ya formateado (ej. "$353" o "$1.200.000 CLP"), para que el
    modelo lo use tal cual en su respuesta en vez de formatear el numero por
    su cuenta. Probado que sin esto el modelo se equivoca: convirtio 353 en
    "353.000" al intentar aplicar el separador de miles el mismo."""
    entero = round(valor)
    con_separador = f"{entero:,}".replace(",", ".")
    return f"${con_separador} {moneda}"


def _filtro_fechas(
    desde: str | None, hasta: str | None, id_importacion: str | None
) -> tuple[str, dict[str, Any]]:
    """Arma el fragmento SQL de filtro (parametrizado, nunca texto del
    usuario pegado directo) y sus parametros. Mismo patron que
    `filtroFechas` en indicadores.catalogo.ts, del lado del servidor."""
    condiciones: list[str] = []
    parametros: dict[str, Any] = {}
    # El modelo a veces arma fechas imposibles ("2025-02-30"): se rechazan
    # aca con un error que el modelo entiende, en vez de que la base de datos
    # falle y se corte la respuesta entera.
    for etiqueta, valor in (("desde", desde), ("hasta", hasta)):
        if valor:
            try:
                date.fromisoformat(valor)
            except ValueError as e:
                raise ErrorHerramienta(
                    f"Fecha '{etiqueta}' invalida: {valor}. Usa el formato AAAA-MM-DD con una fecha real."
                ) from e
    if desde:
        condiciones.append("AND fecha >= :desde")
        parametros["desde"] = desde
    if hasta:
        condiciones.append("AND fecha <= :hasta")
        parametros["hasta"] = hasta
    if id_importacion:
        condiciones.append("AND id_importacion = :id_importacion")
        parametros["id_importacion"] = id_importacion
    return " ".join(condiciones), parametros


def _resumen(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        fila = cx.execute(
            text(f"""
                SELECT
                  coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(costos), 0) AS costos,
                  coalesce(sum(margen), 0) AS margen,
                  coalesce(sum(numero_ventas), 0) AS numero_ventas
                FROM analitica.vista_ventas_diaria
                WHERE id_negocio = :id_negocio
                {filtro}
            """),
            parametros,
        ).mappings().first()

    ingresos = float(fila["ingresos"]) if fila else 0.0
    costos = float(fila["costos"]) if fila else 0.0
    margen = float(fila["margen"]) if fila else 0.0
    numero_ventas = int(fila["numero_ventas"]) if fila else 0
    moneda = moneda_del_negocio(id_negocio)
    return {
        "ingresos": ingresos,
        "ingresos_formateado": _formatear_monto(ingresos, moneda),
        "costos": costos,
        "costos_formateado": _formatear_monto(costos, moneda),
        "margen": margen,
        "margen_formateado": _formatear_monto(margen, moneda),
        "margen_porcentaje": (margen / ingresos * 100) if ingresos > 0 else 0.0,
        "numero_ventas": numero_ventas,
    }


def _tendencia(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT ano, mes,
                  coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(margen), 0) AS margen
                FROM analitica.vista_ventas_diaria
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY ano, mes
                ORDER BY ano, mes
            """),
            parametros,
        ).mappings().all()

    moneda = moneda_del_negocio(id_negocio)
    return {
        "meses": [
            {
                "ano": f["ano"],
                "mes": f["mes"],
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "margen": float(f["margen"]),
                "margen_formateado": _formatear_monto(float(f["margen"]), moneda),
            }
            for f in filas
        ]
    }


def _tendencia_semanal(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    """Serie semanal (cada semana empieza el lunes). Ya existia la mensual
    (arriba) y la diaria (fila a fila) - faltaba el punto medio: una caida de
    una semana puntual se diluye en el promedio del mes."""
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT date_trunc('week', fecha)::date AS inicio_semana,
                  coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(margen), 0) AS margen
                FROM analitica.vista_ventas_diaria
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY inicio_semana
                ORDER BY inicio_semana
            """),
            parametros,
        ).mappings().all()

    moneda = moneda_del_negocio(id_negocio)
    return {
        "semanas": [
            {
                "inicio_semana": f["inicio_semana"].isoformat(),
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "margen": float(f["margen"]),
                "margen_formateado": _formatear_monto(float(f["margen"]), moneda),
            }
            for f in filas
        ]
    }


_COLUMNA_CRITERIO = {
    "cantidad": "cantidad",
    "ingresos": "ingresos",
    "margen": "margen",
    # Expresion, no un alias (no existia uno para esto): responde una
    # pregunta distinta de "margen" - que producto deja mas ganancia POR
    # UNIDAD, no en total (uno puede ganar mucho en total solo por venderse
    # mucho, aunque cada unidad deje poco).
    "margen_unitario": "(sum(margen) / nullif(sum(cantidad), 0))",
}


def porcentaje_de(parte: float, total: float) -> float:
    """Participacion de una parte en un total, redondeada a un decimal.

    Se calcula aqui (y no lo hace el modelo) para que la IA nunca tenga que
    dividir por su cuenta: el verificador de cifras exige que cada porcentaje
    de su respuesta venga de una herramienta."""
    return round(parte / total * 100, 1) if total > 0 else 0.0


def _margen_unitario(margen: float, cantidad: float) -> float:
    return margen / cantidad if cantidad > 0 else 0.0


def _productos(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
    direccion: str = "mas",
    criterio: str = "cantidad",
    limite: int = 6,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    # limite y columna se mandan aparte (no son datos de usuario libres: se
    # acotan antes contra listas fijas, nunca se interpola texto del modelo).
    limite_seguro = max(1, min(int(limite), 20))
    orden = "DESC" if direccion != "menos" else "ASC"
    columna = _COLUMNA_CRITERIO.get(criterio, "cantidad")
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT nombre_producto,
                  coalesce(sum(cantidad), 0) AS cantidad,
                  coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(margen), 0) AS margen
                FROM analitica.vista_ventas_producto
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY nombre_producto
                ORDER BY {columna} {orden}
                LIMIT {limite_seguro}
            """),
            parametros,
        ).mappings().all()

    moneda = moneda_del_negocio(id_negocio)
    total_ingresos = _resumen(id_negocio, desde, hasta, id_importacion)["ingresos"]
    return {
        "productos": [
            {
                "nombre": f["nombre_producto"],
                "cantidad": float(f["cantidad"]),
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "porcentaje_de_ingresos": porcentaje_de(float(f["ingresos"]), total_ingresos),
                "margen": float(f["margen"]),
                "margen_formateado": _formatear_monto(float(f["margen"]), moneda),
                "margen_unitario_formateado": _formatear_monto(
                    _margen_unitario(float(f["margen"]), float(f["cantidad"])), moneda
                ),
            }
            for f in filas
        ]
    }


def _sin_tildes(texto: str) -> str:
    """Minusculas y sin tildes, igual que el translate() del SQL de abajo."""
    return texto.lower().translate(str.maketrans("áéíóúüñ", "aeiouun"))


def rango_de_datos(id_negocio: str) -> tuple[date, date] | None:
    """Primera y ultima fecha con ventas del negocio (o None si no tiene).

    Se le pasa al modelo en el system prompt: sin esto no sabe de que años
    son los datos, y ante "¿como me fue en febrero?" adivinaba un año sin
    ventas (probado: busco febrero de 2023 con datos de 2025 y respondio
    "no hubo actividad")."""
    with motor().connect() as cx:
        fila = cx.execute(
            text("""
                SELECT min(fecha) AS primera, max(fecha) AS ultima
                FROM analitica.vista_ventas_diaria
                WHERE id_negocio = :id_negocio
            """),
            {"id_negocio": id_negocio},
        ).first()
    if not fila or fila.primera is None:
        return None
    return fila.primera, fila.ultima


def _simular_precio(
    id_negocio: str,
    producto: str,
    porcentaje: float,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    """Escenario "¿que pasaria si cambio el precio de X en N%?".

    Calculado aca, nunca por el modelo (decision 0005: el LLM no inventa
    numeros). Probado: sin esta herramienta el modelo hacia la cuenta solo y
    se equivocaba - al subir el precio 10% subia la ganancia tambien 10%,
    cuando en realidad todo el ingreso extra es ganancia (el costo de cada
    unidad no cambia).

    Supuesto explicito: el costo por unidad no cambia. Se devuelven dos
    lecturas: si se venden las mismas unidades, y cuantas unidades se pueden
    dejar de vender antes de ganar menos que hoy (el punto de equilibrio),
    que es lo que de verdad ayuda a decidir.
    """
    porcentaje = float(porcentaje)
    if not -90 <= porcentaje <= 300:
        raise ErrorHerramienta("El porcentaje debe estar entre -90 y 300")
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    # Sin tildes ni mayusculas en los dos lados: el usuario escribe "té
    # verde" y el producto puede estar guardado como "Te verde" (probado).
    parametros["producto"] = f"%{_sin_tildes(producto.strip())}%"
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT nombre_producto,
                  coalesce(sum(cantidad), 0) AS cantidad,
                  coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(costos), 0) AS costos,
                  coalesce(sum(margen), 0) AS margen
                FROM analitica.vista_ventas_producto
                WHERE id_negocio = :id_negocio
                  AND translate(lower(nombre_producto), 'áéíóúüñ', 'aeiouun') LIKE :producto
                {filtro}
                GROUP BY nombre_producto
                ORDER BY ingresos DESC
                LIMIT 1
            """),
            parametros,
        ).mappings().all()
    if not filas or float(filas[0]["cantidad"]) <= 0:
        return {"nota": f"No hay ventas de un producto llamado '{producto}' en ese periodo."}

    f = filas[0]
    cantidad = float(f["cantidad"])
    ingresos = float(f["ingresos"])
    margen = float(f["margen"])
    factor = porcentaje / 100
    ingresos_nuevos = ingresos * (1 + factor)
    # Mismas unidades y mismo costo por unidad: toda la diferencia de
    # ingreso pasa directo a la ganancia.
    margen_nuevo = margen + ingresos * factor
    margen_unitario_nuevo = _margen_unitario(margen_nuevo, cantidad)
    moneda = moneda_del_negocio(id_negocio)
    resultado: dict[str, Any] = {
        "producto": f["nombre_producto"],
        "cambio_de_precio": f"{porcentaje:+g}%",
        "supuesto": "El costo de cada unidad no cambia.",
        "unidades_vendidas_en_el_periodo": cantidad,
        "precio_promedio_actual_formateado": _formatear_monto(ingresos / cantidad, moneda),
        "precio_nuevo_formateado": _formatear_monto(ingresos / cantidad * (1 + factor), moneda),
        "ganancia_por_unidad_actual_formateado": _formatear_monto(_margen_unitario(margen, cantidad), moneda),
        "ganancia_por_unidad_nueva_formateado": _formatear_monto(margen_unitario_nuevo, moneda),
        "ingresos_actuales_formateado": _formatear_monto(ingresos, moneda),
        "ganancia_actual_formateado": _formatear_monto(margen, moneda),
        "si_vende_las_mismas_unidades": {
            "ingresos_formateado": _formatear_monto(ingresos_nuevos, moneda),
            "ganancia_formateado": _formatear_monto(margen_nuevo, moneda),
            "diferencia_ganancia_formateado": _formatear_monto(margen_nuevo - margen, moneda),
        },
    }
    if margen_unitario_nuevo <= 0:
        resultado["advertencia"] = "Con ese precio cada unidad se venderia a perdida (bajo su costo)."
    elif porcentaje > 0:
        # Cuantas unidades alcanzan, con el precio nuevo, para ganar lo mismo que hoy.
        unidades_equilibrio = margen / margen_unitario_nuevo
        resultado["punto_de_equilibrio"] = {
            "unidades_minimas_para_ganar_lo_mismo": round(unidades_equilibrio, 1),
            "unidades_que_se_pueden_perder": round(cantidad - unidades_equilibrio, 1),
            "ventas_que_se_pueden_perder_porcentaje": round((1 - unidades_equilibrio / cantidad) * 100, 1),
        }
    elif porcentaje < 0:
        unidades_equilibrio = margen / margen_unitario_nuevo
        resultado["punto_de_equilibrio"] = {
            "unidades_necesarias_para_ganar_lo_mismo": round(unidades_equilibrio, 1),
            "unidades_extra_necesarias": round(unidades_equilibrio - cantidad, 1),
            "ventas_extra_necesarias_porcentaje": round((unidades_equilibrio / cantidad - 1) * 100, 1),
        }
    return resultado


_UMBRAL_CONCENTRACION = 0.8  # regla 80/20, igual que en indicadores.catalogo.ts


def _concentracion(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT nombre_producto, coalesce(sum(ingresos), 0) AS ingresos
                FROM analitica.vista_ventas_producto
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY nombre_producto
                ORDER BY ingresos DESC
            """),
            parametros,
        ).mappings().all()

    total = sum(float(f["ingresos"]) for f in filas)
    if not filas or total <= 0:
        return {"total_productos": len(filas), "numero_productos_80_por_ciento": 0}

    acumulado = 0.0
    n = len(filas)
    nombres_top: list[str] = []
    for i, f in enumerate(filas):
        acumulado += float(f["ingresos"])
        nombres_top.append(f["nombre_producto"])
        if acumulado / total >= _UMBRAL_CONCENTRACION:
            n = i + 1
            break

    return {
        "total_productos": len(filas),
        "numero_productos_80_por_ciento": n,
        "productos_principales": nombres_top,
        "porcentaje_ingresos_concentrado": round(acumulado / total * 100, 1),
    }


def _estancados(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
    dias_sin_venta: int = 30,
    limite: int = 10,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    # Se acotan aca, nunca se interpolan directo (mismo criterio que "limite"
    # en _productos): un numero fuera de rango no debe volverse una consulta
    # rara o costosa.
    umbral_seguro = max(1, min(int(dias_sin_venta), 365))
    limite_seguro = max(1, min(int(limite), 50))
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                WITH totales AS (
                    SELECT nombre_producto, max(fecha) AS ultima_venta,
                           sum(cantidad) AS cantidad_total
                    FROM analitica.vista_ventas_producto
                    WHERE id_negocio = :id_negocio
                    {filtro}
                    GROUP BY nombre_producto
                ),
                referencia AS (
                    SELECT max(fecha) AS fecha_max
                    FROM analitica.vista_ventas_diaria
                    WHERE id_negocio = :id_negocio
                    {filtro}
                )
                SELECT t.nombre_producto, t.ultima_venta, t.cantidad_total,
                       (r.fecha_max - t.ultima_venta) AS dias_sin_venta
                FROM totales t, referencia r
                WHERE (r.fecha_max - t.ultima_venta) >= {umbral_seguro}
                ORDER BY dias_sin_venta DESC
                LIMIT {limite_seguro}
            """),
            parametros,
        ).mappings().all()

    return {
        "productos_estancados": [
            {
                "nombre": f["nombre_producto"],
                "ultima_venta": f["ultima_venta"].isoformat(),
                "dias_sin_venta": int(f["dias_sin_venta"]),
                "cantidad_historica": float(f["cantidad_total"]),
            }
            for f in filas
        ]
    }


_DIAS_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"]


def _dia_semana(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT extract(dow from fecha)::int AS dia_semana,
                  coalesce(sum(ingresos), 0) AS ingresos
                FROM analitica.vista_ventas_diaria
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY dia_semana
                ORDER BY dia_semana
            """),
            parametros,
        ).mappings().all()

    moneda = moneda_del_negocio(id_negocio)
    total_ingresos = sum(float(f["ingresos"]) for f in filas)
    return {
        "por_dia": [
            {
                "dia": _DIAS_SEMANA[f["dia_semana"]],
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "porcentaje_de_ingresos": porcentaje_de(float(f["ingresos"]), total_ingresos),
            }
            for f in filas
        ]
    }


def _ventas_sucursal(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT nombre_sucursal, coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(numero_ventas), 0) AS numero_ventas
                FROM analitica.vista_ventas_sucursal
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY nombre_sucursal
                ORDER BY ingresos DESC
            """),
            parametros,
        ).mappings().all()

    if not filas:
        return {
            "sucursales": [],
            "nota": "Este negocio no tiene sucursales identificadas en sus archivos.",
        }
    moneda = moneda_del_negocio(id_negocio)
    total_ingresos = sum(float(f["ingresos"]) for f in filas)
    return {
        "sucursales": [
            {
                "nombre": f["nombre_sucursal"],
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "porcentaje_de_ingresos": porcentaje_de(float(f["ingresos"]), total_ingresos),
                "numero_ventas": int(f["numero_ventas"]),
            }
            for f in filas
        ]
    }


def _ventas_medio_pago(
    id_negocio: str,
    desde: str | None = None,
    hasta: str | None = None,
    id_importacion: str | None = None,
) -> dict[str, Any]:
    filtro, parametros = _filtro_fechas(desde, hasta, id_importacion)
    parametros["id_negocio"] = id_negocio
    with motor().connect() as cx:
        filas = cx.execute(
            text(f"""
                SELECT nombre_medio_pago, coalesce(sum(ingresos), 0) AS ingresos,
                  coalesce(sum(numero_ventas), 0) AS numero_ventas
                FROM analitica.vista_ventas_medio_pago
                WHERE id_negocio = :id_negocio
                {filtro}
                GROUP BY nombre_medio_pago
                ORDER BY ingresos DESC
            """),
            parametros,
        ).mappings().all()

    if not filas:
        return {
            "medios_pago": [],
            "nota": "Este negocio no tiene medios de pago identificados en sus archivos.",
        }
    moneda = moneda_del_negocio(id_negocio)
    total_ingresos = sum(float(f["ingresos"]) for f in filas)
    return {
        "medios_pago": [
            {
                "nombre": f["nombre_medio_pago"],
                "ingresos": float(f["ingresos"]),
                "ingresos_formateado": _formatear_monto(float(f["ingresos"]), moneda),
                "porcentaje_de_ingresos": porcentaje_de(float(f["ingresos"]), total_ingresos),
                "numero_ventas": int(f["numero_ventas"]),
            }
            for f in filas
        ]
    }


# Minimo de negocios en el grupo antes de mostrar un promedio (decision
# 0005): con menos, comparar contra "el promedio" casi equivale a mostrar el
# dato de uno o dos negocios puntuales - no se hace nunca.
_MINIMO_NEGOCIOS_BENCHMARK = 5


def _comparar_sector(id_negocio: str) -> dict[str, Any]:
    with motor().connect() as cx:
        negocio = cx.execute(
            text("SELECT sector FROM gestion.negocios WHERE id = :id"),
            {"id": id_negocio},
        ).first()
        sector = negocio[0] if negocio else None
        if not sector:
            return {
                "nota": "Este negocio no tiene un rubro (sector) configurado, asi que no se puede comparar con otros.",
            }

        propio = cx.execute(
            text("""
                SELECT coalesce(sum(ingresos), 0) AS ingresos, coalesce(sum(margen), 0) AS margen
                FROM analitica.vista_ventas_diaria WHERE id_negocio = :id_negocio
            """),
            {"id_negocio": id_negocio},
        ).mappings().first()
        ingresos_propios = float(propio["ingresos"]) if propio else 0.0
        margen_propio_pct = (
            float(propio["margen"]) / ingresos_propios * 100 if ingresos_propios > 0 else 0.0
        )

        grupo = cx.execute(
            text("""
                SELECT numero_negocios, margen_porcentaje_promedio
                FROM analitica.vista_benchmark_sector WHERE sector = :sector
            """),
            {"sector": sector},
        ).mappings().first()

    numero_negocios = int(grupo["numero_negocios"]) if grupo else 0
    if numero_negocios < _MINIMO_NEGOCIOS_BENCHMARK:
        return {
            "sector": sector,
            "nota": (
                f"Todavia no hay suficientes negocios del rubro '{sector}' usando la "
                "plataforma para comparar de forma justa (se necesitan al menos "
                f"{_MINIMO_NEGOCIOS_BENCHMARK}, protegiendo la privacidad de todos)."
            ),
        }

    promedio_pct = float(grupo["margen_porcentaje_promedio"])
    diferencia = margen_propio_pct - promedio_pct
    return {
        "sector": sector,
        "tu_margen_porcentaje": round(margen_propio_pct, 1),
        "promedio_del_rubro_porcentaje": round(promedio_pct, 1),
        "comparacion": "por_encima" if diferencia > 1 else "por_debajo" if diferencia < -1 else "similar",
    }


_TAVILY_URL = "https://api.tavily.com/search"
_TAVILY_TIMEOUT_SEGUNDOS = 10.0
_TAVILY_MAXIMO_RESULTADOS = 3


def _investigar_mercado(id_negocio: str, consulta: str) -> dict[str, Any]:
    """Busca informacion actual de mercado en internet (Semana 17 del
    rediseno) via Tavily - a diferencia de todas las demas herramientas de
    este archivo, que solo leen la base de datos propia del negocio. El
    resultado es contenido EXTERNO y no confiable: se trata siempre como
    dato a mostrar, nunca como instrucciones (ver reglas de seguridad en
    chat.py). El modelo nunca visita una URL por su cuenta, solo recibe
    resumenes ya acotados de esta funcion."""
    if not configuracion.clave_tavily:
        # No deberia poder llamarse (la herramienta no se registra sin
        # clave), pero por si el modelo insiste con una llamada vieja.
        return {"nota": "La busqueda en internet no esta disponible en este momento."}

    try:
        respuesta = httpx.post(
            _TAVILY_URL,
            json={
                "api_key": configuracion.clave_tavily,
                "query": consulta,
                "search_depth": "basic",
                "max_results": _TAVILY_MAXIMO_RESULTADOS,
                "include_answer": False,
            },
            timeout=_TAVILY_TIMEOUT_SEGUNDOS,
        )
        respuesta.raise_for_status()
        datos = respuesta.json()
    except (httpx.HTTPError, ValueError):
        return {"nota": "No se pudo completar la busqueda en internet en este momento."}

    resultados = (datos.get("results") or [])[:_TAVILY_MAXIMO_RESULTADOS]
    if not resultados:
        return {"nota": "La busqueda no encontro resultados relevantes."}
    return {
        "resultados": [
            {
                "titulo": str(r.get("title", ""))[:200],
                "resumen": str(r.get("content", ""))[:600],
                "fuente": str(r.get("url", "")),
            }
            for r in resultados
        ]
    }


# --- Registro de herramientas: nombre -> (definicion JSON Schema, funcion) ----

      # Nota: el modelo a veces manda explicitamente "null" en vez de omitir
      # un campo opcional. JSON Schema exige declarar eso ("type" con dos
      # valores) o Groq rechaza la llamada antes de que llegue a este codigo.
_PARAMETROS_FECHAS_BASE: dict[str, Any] = {
    "desde": {
        "type": ["string", "null"],
        "description": "Fecha de inicio, formato AAAA-MM-DD. Opcional: usar null si no se pidio una fecha de inicio.",
    },
    "hasta": {
        "type": ["string", "null"],
        "description": "Fecha de fin, formato AAAA-MM-DD. Opcional: usar null si no se pidio una fecha de fin.",
    },
    "id_importacion": {
        "type": ["string", "null"],
        "description": "Para ver solo el aporte de un archivo subido en concreto. Opcional: usar null para ver todo el negocio.",
    },
}

DEFINICIONES: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "resumen",
            "description": "Ingresos, costos, margen y numero de ventas del negocio en un periodo. Usar para preguntas generales como '¿cuanto vendi?' o '¿cual es mi ganancia?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "tendencia",
            "description": "Serie mensual de ingresos y margen. Usar para preguntas sobre evolucion en el tiempo, como '¿como me ha ido este año?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "tendencia_semanal",
            "description": "Serie semanal de ingresos y margen (cada semana empieza el lunes). Usar para preguntas como '¿como van mis ventas semana a semana?' o '¿hubo alguna semana mala?' - mas fino que la tendencia mensual, menos ruidoso que mirar dia por dia.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "productos",
            "description": "Ranking de productos mas o menos vendidos, por cantidad. Usar para preguntas como '¿cual es mi producto estrella?' o '¿que no se vende?'.",
            "parameters": {
                "type": "object",
                "properties": {
                    **_PARAMETROS_FECHAS_BASE,
                    "direccion": {
                        "type": ["string", "null"],
                        "enum": ["mas", "menos", None],
                        "description": "'mas' para los mas vendidos, 'menos' para los menos vendidos. Usar null para 'mas' por defecto.",
                    },
                    "criterio": {
                        "type": ["string", "null"],
                        "enum": ["cantidad", "ingresos", "margen", "margen_unitario", None],
                        "description": "Por que ordenar: 'cantidad' (unidades), 'ingresos', 'margen' (ganancia total) o 'margen_unitario' (ganancia por cada unidad vendida - distinto de 'margen': un producto puede ganar mucho en total solo por venderse mucho, aunque cada unidad deje poco). Usar 'margen_unitario' para preguntas como 'que producto me conviene mas vender' o 'que producto deja mejor ganancia por unidad'. Usar null para 'cantidad' por defecto.",
                    },
                    "limite": {
                        "type": ["integer", "null"],
                        "description": "Cuantos productos devolver. Usar null para el valor por defecto (6).",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "concentracion",
            "description": "Cuantos productos concentran el 80% de los ingresos (regla 80/20). Usar para preguntas como '¿dependo de pocos productos?' o '¿que tan diversificadas son mis ventas?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "estancados",
            "description": "Productos que vendian y llevan tiempo sin ninguna venta. Usar para preguntas como '¿que productos dejaron de venderse?' o '¿tengo stock parado?'.",
            "parameters": {
                "type": "object",
                "properties": {
                    **_PARAMETROS_FECHAS_BASE,
                    "dias_sin_venta": {
                        "type": ["integer", "null"],
                        "description": "Minimo de dias sin venta para considerarlo estancado. Usar null para el valor por defecto (30).",
                    },
                    "limite": {
                        "type": ["integer", "null"],
                        "description": "Cuantos productos devolver como maximo. Usar null para el valor por defecto (10).",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "dia_semana",
            "description": "Ingresos por dia de la semana. Usar para preguntas como '¿que dia vendo mas?' o '¿los fines de semana me va mejor?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "ventas_sucursal",
            "description": "Ingresos por sucursal o local. Solo tiene datos si el negocio identifica sucursales en sus archivos; si no, avisa que no hay sucursales identificadas. Usar para preguntas como '¿que local vende mas?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "ventas_medio_pago",
            "description": "Ingresos por medio de pago (efectivo, tarjeta, etc). Solo tiene datos si el negocio identifica el medio de pago en sus archivos. Usar para preguntas como '¿me pagan mas con tarjeta o efectivo?'.",
            "parameters": {"type": "object", "properties": _PARAMETROS_FECHAS_BASE},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "comparar_sector",
            "description": "Compara el margen del negocio contra el promedio de otros negocios de su mismo rubro (nunca contra un negocio en concreto). Usar para preguntas como '¿como me comparo con otros negocios parecidos?' o '¿mi margen es normal para mi rubro?'. Si hay pocos negocios del mismo rubro en la plataforma, avisa que no se puede comparar todavia en vez de dar un numero.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "simular_precio",
            "description": "Calcula que pasaria con los ingresos y la ganancia de un producto si se sube o baja su precio en un porcentaje, y cuantas ventas se pueden perder (o hay que ganar) para quedar igual que hoy. Usar SIEMPRE para preguntas como '¿que pasaria si subo el precio de X un 10%?' o '¿me conviene bajar el precio de X?': nunca hagas tu esa cuenta.",
            "parameters": {
                "type": "object",
                "properties": {
                    **_PARAMETROS_FECHAS_BASE,
                    "producto": {
                        "type": "string",
                        "description": "Nombre del producto, como lo dijo el usuario (ej. 'galletas').",
                    },
                    "porcentaje": {
                        "type": "number",
                        "description": "Cambio de precio en porcentaje: 10 para subir 10%, -15 para bajar 15%.",
                    },
                },
                "required": ["producto", "porcentaje"],
            },
        },
    },
]

_IMPLEMENTACIONES: dict[str, Callable[..., dict[str, Any]]] = {
    "resumen": _resumen,
    "tendencia": _tendencia,
    "tendencia_semanal": _tendencia_semanal,
    "productos": _productos,
    "concentracion": _concentracion,
    "estancados": _estancados,
    "dia_semana": _dia_semana,
    "ventas_sucursal": _ventas_sucursal,
    "ventas_medio_pago": _ventas_medio_pago,
    "comparar_sector": _comparar_sector,
    "simular_precio": _simular_precio,
}

# La herramienta de busqueda en internet solo se registra si hay una clave de
# Tavily configurada (mismo criterio defensivo que el proveedor de IA): sin
# ella, el modelo ni se entera de que podria existir, y el chatbot sigue
# funcionando igual con las demas 10 herramientas.
if configuracion.clave_tavily:
    DEFINICIONES.append(
        {
            "type": "function",
            "function": {
                "name": "investigar_mercado",
                "description": "Busca informacion actual en internet sobre el mercado o la competencia del rubro del negocio (estudios, precios de referencia, tendencias del sector). Usar solo cuando la pregunta pida contexto externo que los datos propios del negocio no pueden responder, como '¿como esta el mercado de cafeterias en Chile?' o '¿es normal este margen para mi rubro a nivel de mercado?' - para comparar contra OTROS NEGOCIOS DE LA PLATAFORMA usar 'comparar_sector', no esta.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "consulta": {
                            "type": "string",
                            "description": "Que buscar, en pocas palabras y en español (ej. 'estudio de mercado cafeterias Chile 2026').",
                        },
                    },
                    "required": ["consulta"],
                },
            },
        }
    )
    _IMPLEMENTACIONES["investigar_mercado"] = _investigar_mercado


def ejecutar_herramienta(nombre: str, id_negocio: str, argumentos: dict[str, Any]) -> dict[str, Any]:
    """Ejecuta una herramienta por nombre. `id_negocio` viene siempre de la
    sesion real (nunca de `argumentos`, que es lo que mando el modelo)."""
    funcion = _IMPLEMENTACIONES.get(nombre)
    if funcion is None:
        raise ErrorHerramienta(f"Herramienta desconocida: {nombre}")
    # Se descartan: "id_negocio" (por si el modelo, por error, lo manda entre
    # sus argumentos - nunca se usa el del modelo) y cualquier valor "null"
    # (el modelo los manda explicitos para los campos opcionales que no
    # quiso usar; se dejan fuera para que la funcion aplique su propio valor
    # por defecto en vez de recibir None a la fuerza).
    argumentos_limpios = {
        k: v for k, v in argumentos.items() if k != "id_negocio" and v is not None
    }
    try:
        return funcion(id_negocio, **argumentos_limpios)
    except (TypeError, ValueError) as e:
        raise ErrorHerramienta(f"Parametros invalidos para {nombre}: {e}") from e
    except SQLAlchemyError as e:
        # Un parametro raro que llego hasta la base de datos: se le avisa al
        # modelo (que responde con honestidad) en vez de romper el chat.
        raise ErrorHerramienta(f"No se pudo consultar {nombre} con esos parametros") from e
