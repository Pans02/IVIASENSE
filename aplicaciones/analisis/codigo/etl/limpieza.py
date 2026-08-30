"""Convierte texto suelto a numeros y fechas de forma tolerante.

Los archivos reales traen "$ 1.500", "1.234,56", "2/1/2025", celdas vacias,
espacios de mas, etc. Aqui se normaliza todo eso.
"""

from __future__ import annotations

from datetime import date

import pandas as pd


def a_numero(valor: object) -> float | None:
    """'1.234,56' -> 1234.56 ; '$1.500' -> 1500.0 ; '' -> None."""
    if valor is None:
        return None
    s = str(valor).strip()
    if s == "":
        return None
    # deja solo digitos, signo y separadores
    s = "".join(c for c in s if c.isdigit() or c in ",.-")
    if s in ("", "-", ".", ","):
        return None

    negativo = s.startswith("-")
    s = s.lstrip("-")
    tiene_coma = "," in s
    tiene_punto = "." in s

    if tiene_coma and tiene_punto:
        # el ultimo separador que aparece es el decimal
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif tiene_coma:
        s = s.replace(",", ".")
    elif tiene_punto:
        # Solo puntos. Si TODOS los grupos tras un punto tienen 3 digitos, es
        # separador de miles (es-CL: "1.500" = 1500). Si no, es decimal.
        grupos = s.split(".")
        if len(grupos) > 1 and all(len(g) == 3 for g in grupos[1:]):
            s = s.replace(".", "")

    try:
        n = float(s)
    except ValueError:
        return None
    return -n if negativo else n


_ISO = None


def a_fecha(valor: object) -> date | None:
    """Fechas en formato dia/mes/ano (es-CL) o ISO. Devuelve None si no se puede."""
    if valor is None:
        return None
    s = str(valor).strip()
    if s == "":
        return None
    # ISO (2025-03-15) primero, para no interpretarlo como dia/mes/ano.
    global _ISO
    if _ISO is None:
        import re

        _ISO = re.compile(r"^\d{4}-\d{1,2}-\d{1,2}")
    ts = pd.to_datetime(s, dayfirst=not _ISO.match(s), errors="coerce")
    if pd.isna(ts):
        return None
    return ts.date()


def clave_tiempo(f: date) -> int:
    """date(2025, 1, 2) -> 20250102 (clave de analitica.dim_tiempo)."""
    return f.year * 10000 + f.month * 100 + f.day
