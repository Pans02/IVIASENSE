"""Adivina que columna del archivo del usuario corresponde a cada concepto.

El usuario puede llamar a sus columnas como quiera ("Fecha venta", "Producto",
"Cant.", "Precio unitario"...). Aqui se normaliza el nombre y se busca contra
una lista de sinonimos.
"""

from __future__ import annotations

import unicodedata

# concepto -> palabras que suelen usarse para nombrarlo
SINONIMOS: dict[str, list[str]] = {
    "fecha": ["fecha", "date", "dia", "fecha venta", "fecha de venta", "emision"],
    "producto": [
        "producto",
        "articulo",
        "item",
        "descripcion",
        "sku",
        "nombre producto",
        "detalle",
    ],
    "cantidad": ["cantidad", "cant", "qty", "unidades", "n unidades", "cantidad vendida"],
    "precio": [
        "precio",
        "precio unitario",
        "precio unit",
        "valor unitario",
        "p unitario",
        "precio venta",
    ],
    "costo": ["costo", "costo unitario", "coste", "cost", "costo unit"],
    "descuento": ["descuento", "dcto", "desc", "rebaja"],
    "total": ["total", "monto", "importe", "subtotal", "monto total", "venta total"],
}

# Conceptos que hacen falta para poder cargar una venta.
OBLIGATORIOS = ("fecha", "producto", "cantidad")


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
