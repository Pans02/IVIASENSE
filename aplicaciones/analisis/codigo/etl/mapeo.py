"""Adivina que columna del archivo del usuario corresponde a cada concepto.

El usuario puede llamar a sus columnas como quiera ("Fecha venta", "Producto",
"Cant.", "Precio unitario"...). Aqui se normaliza el nombre y se busca contra
una lista de sinonimos. Si por el nombre no se encuentra nada (columna
renombrada, en otro idioma no previsto, o directamente sin nombre util como
"Columna1"), se intenta de nuevo mirando el CONTENIDO real de la columna
(ver inferir_por_contenido): asi un archivo de gastos/finanzas sin la
palabra "fecha" en ningun encabezado igual puede cargarse, en vez de
rechazarse solo por el nombre (Semana 19).
"""

from __future__ import annotations

import unicodedata

from codigo.etl.limpieza import a_fecha, a_numero

# concepto -> palabras que suelen usarse para nombrarlo (castellano e ingles,
# porque las planillas de sistemas extranjeros llegan con cabeceras en ingles)
SINONIMOS: dict[str, list[str]] = {
    "fecha": [
        "fecha",
        "date",
        "dia",
        "fecha venta",
        "fecha de venta",
        "emision",
        "datetime",
        "transaction date",
        "sale date",
    ],
    "producto": [
        "producto",
        "articulo",
        "item",
        "descripcion",
        "sku",
        "nombre producto",
        "detalle",
        "product",
        "product name",
        "product category",
        "product line",
    ],
    "cantidad": [
        "cantidad",
        "cant",
        "qty",
        "unidades",
        "n unidades",
        "cantidad vendida",
        "quantity",
        "units",
        "units sold",
    ],
    "precio": [
        "precio",
        "precio unitario",
        "precio unit",
        "valor unitario",
        "p unitario",
        "precio venta",
        "price",
        "unit price",
        "price per unit",
    ],
    "costo": [
        "costo",
        "costo unitario",
        "coste",
        "cost",
        "costo unit",
        "unit cost",
        "cost of goods sold",
    ],
    # "desc" a proposito NO esta en esta lista (aunque se ve en planillas
    # reales): es tan corto que queda contenido dentro de "descripcion",
    # haciendo que esa columna de texto se mal-asigne aqui (bug real,
    # encontrado con un archivo contable chileno real - ver tambien
    # validar_por_contenido, que es la red de seguridad para este tipo de
    # falso positivo aunque aparezca un sinonimo igual de ambiguo a futuro).
    "descuento": ["descuento", "dcto", "rebaja", "discount"],
    "total": [
        "total",
        "monto",
        "importe",
        "subtotal",
        "monto total",
        "venta total",
        "total amount",
        "revenue",
        "line total",
    ],
    # Opcionales (no todos los archivos las traen; ver OBLIGATORIOS): si
    # aparecen, se usan para crear/asociar dim_sucursal y dim_medio_pago.
    "sucursal": [
        "sucursal",
        "local",
        "tienda",
        "sede",
        "region",
        "ciudad",
        "store",
        "store id",
        "branch",
        "city",
        "location",
    ],
    "medio_pago": [
        "medio de pago",
        "medio pago",
        "forma de pago",
        "metodo de pago",
        "pago",
        "payment",
        "payment method",
    ],
}

# Unico concepto que de verdad no se puede reemplazar por un supuesto: sin
# fecha no hay con que armar una tendencia ni un panel (todo se apoya en
# analitica.dim_tiempo). "producto" y "cantidad" ya NO son obligatorios desde
# la Semana 19 - si faltan, proceso.py les pone un valor por defecto en vez
# de rechazar el archivo entero (ver _transformar y OBLIGATORIOS_DEFECTO).
OBLIGATORIOS = ("fecha",)

# Conceptos que, si no se encuentran (ni por nombre ni por contenido), se
# rellenan con un valor por defecto en vez de bloquear el archivo. El valor
# exacto de cada supuesto vive en proceso.py (para no repetirlo aca).
CON_VALOR_POR_DEFECTO = ("producto", "cantidad")

# Conceptos opcionales: si el archivo no los trae, la venta se carga igual,
# simplemente sin ese dato (no se les inventa un valor).
OPCIONALES = ("sucursal", "medio_pago")


def normalizar(texto: str) -> str:
    """minusculas, sin tildes, sin signos, espacios colapsados."""
    t = unicodedata.normalize("NFKD", str(texto))
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.lower()
    t = "".join(c if c.isalnum() or c.isspace() else " " for c in t)
    return " ".join(t.split())


def mapear_columnas(columnas: list[str]) -> dict[str, str | None]:
    """Devuelve {concepto: nombre_de_columna_o_None}."""
    normalizadas = {col: normalizar(col) for col in columnas}
    resultado: dict[str, str | None] = {}

    for concepto, palabras in SINONIMOS.items():
        elegido: str | None = None
        # 1) coincidencia exacta con un sinonimo
        for col, norm in normalizadas.items():
            if norm in palabras:
                elegido = col
                break
        # 2) el nombre contiene (o esta contenido en) un sinonimo
        if elegido is None:
            for col, norm in normalizadas.items():
                if any(p in norm or norm in p for p in palabras):
                    elegido = col
                    break
        resultado[concepto] = elegido

    return resultado


def faltan_obligatorias(mapa: dict[str, str | None]) -> list[str]:
    """Lista de conceptos obligatorios que no se pudieron mapear.

    'precio' o 'total' vale: si hay total pero no precio, se calcula el precio.
    """
    faltan = [c for c in OBLIGATORIOS if not mapa.get(c)]
    if not mapa.get("precio") and not mapa.get("total"):
        faltan.append("precio o total")
    return faltan


# --- inferencia por contenido (Semana 19) ----------------------------------
#
# Si el nombre de una columna no dice nada ("Columna1", un encabezado en un
# idioma no previsto, o directamente sin encabezado util), en vez de rendirse
# se le echa un vistazo a los valores reales de esa columna. Es la misma idea
# que usaria una persona mirando el archivo por primera vez: "esta columna
# tiene puros numeros con fecha, debe ser la fecha".

_MUESTRA = 30  # filas que se miran; no hace falta revisar el archivo entero
_UMBRAL = 0.7  # 70% de la muestra debe "parecer" ese tipo de dato


def _muestra_no_vacia(serie) -> list:
    valores = []
    for v in serie:
        if str(v).strip():
            valores.append(v)
        if len(valores) >= _MUESTRA:
            break
    return valores


def _parece_fecha(serie, minimo: int = 3) -> bool:
    valores = _muestra_no_vacia(serie)
    if len(valores) < minimo:
        return False
    validos = sum(1 for v in valores if a_fecha(v) is not None)
    return validos / len(valores) >= _UMBRAL


def _parece_numero(serie, minimo: int = 3) -> bool:
    valores = _muestra_no_vacia(serie)
    if len(valores) < minimo:
        return False
    validos = sum(1 for v in valores if a_numero(v) is not None)
    return validos / len(valores) >= _UMBRAL


def _puntaje_de_monto(serie) -> float:
    """0 = parece un conteo (cantidad); 1 = parece dinero (precio/total).

    Heuristica simple: los montos suelen tener decimales o ser mas grandes
    que un conteo de unidades tipico. No es perfecto (no puede serlo sin
    mas contexto), por eso solo se usa cuando el nombre de la columna no
    dio ninguna pista.
    """
    numeros = [a_numero(v) for v in _muestra_no_vacia(serie)]
    numeros = [n for n in numeros if n is not None]
    if not numeros:
        return 0.0
    con_decimales = sum(1 for n in numeros if n != int(n))
    promedio = sum(abs(n) for n in numeros) / len(numeros)
    puntaje = 0.0
    if con_decimales / len(numeros) > 0.2:
        puntaje += 0.6
    if promedio > 100:
        puntaje += 0.4
    return min(puntaje, 1.0)


# Conceptos numericos donde un mal-match por nombre es peligroso: si su
# contenido no parece del tipo correcto, se descarta la asignacion (ver
# validar_por_contenido). "cantidad" no esta aca porque un valor incorrecto
# ahi contamina el margen por unidad; se prefiere no tener el dato antes que
# adivinarlo mal (ver el comentario en inferir_por_contenido).
_CONCEPTOS_NUMERICOS = ("precio", "costo", "total", "descuento")


def validar_por_contenido(df, mapa: dict[str, str | None]) -> dict[str, str | None]:
    """Red de seguridad para los falsos positivos del emparejamiento por
    nombre (Semana 19): un archivo contable real trajo "Centro de Costo"
    (una CATEGORIA de texto, ej. "Ventas", "Operaciones") que se asigno a
    "costo" solo porque la palabra "costo" esta contenida en el nombre, y
    "Descripcion" que se asigno a "descuento" por el mismo motivo. Ninguna
    de las dos columnas tiene contenido numerico, asi que aca se descartan
    ANTES de intentar inferir nada por contenido - es mejor no tener el dato
    que tener uno equivocado ensuciando los calculos en silencio.
    """
    # minimo=1: aca la columna YA se reconocio por su nombre, solo se
    # confirma que su contenido no lo contradiga. Exigir 3 valores (como al
    # adivinar por contenido) rechazaba archivos de 1-2 filas con columnas
    # bien nombradas ("fecha", "precio") - probado con un CSV de 2 ventas.
    resultado = dict(mapa)
    for concepto in _CONCEPTOS_NUMERICOS:
        col = resultado.get(concepto)
        if col is not None and not _parece_numero(df[col], minimo=1):
            resultado[concepto] = None
    fecha_col = resultado.get("fecha")
    if fecha_col is not None and not _parece_fecha(df[fecha_col], minimo=1):
        resultado["fecha"] = None
    return resultado


def inferir_por_contenido(df, mapa: dict[str, str | None]) -> dict[str, str | None]:
    """Completa, con lo que se pueda, los conceptos que mapear_columnas no
    encontro por el nombre de la columna - mirando los valores en vez del
    encabezado. Nunca reemplaza una columna ya identificada por su nombre.

    "cantidad" a proposito NO se adivina por contenido: en un archivo
    contable real, la unica columna numerica libre que quedaba era
    "N Documento" (un numero de folio/factura) - adivinar eso como cantidad
    de unidades vendidas hubiera sido peor que no tener cantidad en absoluto
    (queda en 1 por defecto, claramente documentado; ver _supuestos_aplicados
    en proceso.py). "fecha" y "total" si vale la pena adivinarlos: sin ellos
    el archivo no se puede procesar de ninguna forma, asi que hasta un
    acierto parcial es mejor que rechazar todo el archivo.
    """
    resultado = dict(mapa)
    usadas = {v for v in resultado.values() if v}
    libres = [c for c in df.columns if c not in usadas]

    if not resultado.get("fecha"):
        for c in libres:
            if _parece_fecha(df[c]):
                resultado["fecha"] = c
                usadas.add(c)
                libres.remove(c)
                break

    if not resultado.get("precio") and not resultado.get("total"):
        numericas = [c for c in libres if _parece_numero(df[c])]
        if numericas:
            # la que mas "parece dinero" (mas decimales / montos mas grandes)
            elegido = max(numericas, key=lambda c: _puntaje_de_monto(df[c]))
            resultado["total"] = elegido
            usadas.add(elegido)
            libres.remove(elegido)

    if not resultado.get("producto"):
        for c in libres:
            if not _parece_numero(df[c]) and not _parece_fecha(df[c]):
                resultado["producto"] = c
                break

    return resultado
