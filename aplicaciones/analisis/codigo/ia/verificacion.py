"""Verificador de cifras: comprueba que los numeros que escribe la IA salgan
de los datos calculados por el codigo.

La idea central de IVIASENSE es que el codigo calcula y la IA explica. Las
instrucciones ya le prohiben al modelo inventar cifras, pero una instruccion
no es una garantia: este modulo revisa, despues de que el modelo responde,
que cada monto, porcentaje o cantidad de su texto aparezca en los resultados
de las herramientas (o en la pregunta del usuario). Lo que no calza se
informa para que el chat pida una correccion o el generador de hallazgos
descarte esa idea.

Es deliberadamente tolerante con el redondeo (15 % frente a 15,2 %) y no
revisa numeros chicos sin unidad ni anos (dias del mes, "3 productos",
"2026"), para no marcar como error lo que no es una cifra del negocio.
"""
from __future__ import annotations

import re
from typing import Any, Iterable

# Un token numerico: signo peso opcional, digitos con separadores y signo %
# opcional. Ej.: "$1.234.567", "15,2 %", "4590", "50.5%".
_TOKEN = re.compile(
    r"(\$\s?)?(\d[\d.,]*\d|\d)(\s?%)?"
    r"(\s+(?:mil\s+millones|millones|mill[oó]n|mil|lucas?)\b)?",
    re.IGNORECASE,
)

# Palabras que multiplican la cifra: "$40 mil", "500 lucas" (miles de pesos
# en Chile), "2 millones". Una cifra escrita asi es una aproximacion, por eso
# se compara con mas holgura (ver _HOLGURA_APROXIMADA).
_MULTIPLICADORES = {
    "mil millones": 1e9,
    "millones": 1e6,
    "millon": 1e6,
    "millón": 1e6,
    "mil": 1e3,
    "luca": 1e3,
    "lucas": 1e3,
}
_HOLGURA_APROXIMADA = 0.10

# Numeros sin unidad hasta este valor no se revisan: suelen ser dias del mes,
# conteos ("3 productos", "las 10 preguntas") o partes de una fecha.
_MAXIMO_SIN_UNIDAD_IGNORADO = 31


def _a_numero(texto: str) -> float | None:
    """'1.234.567' -> 1234567 ; '15,2' -> 15.2 ; '15.2' -> 15.2."""
    s = texto.strip()
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif "." in s:
        partes = s.split(".")
        # "1.234.567" o "4.590": puntos de miles. "15.2": punto decimal.
        if all(len(p) == 3 for p in partes[1:]):
            s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def extraer_cifras(texto: str) -> list[tuple[str, float, str]]:
    """Cifras de un texto como (texto original, valor, tipo).

    tipo es "monto" (con $), "porcentaje" (con %) o "numero". Se omiten los
    numeros chicos sin unidad y los que parecen anos.
    """
    cifras = []
    for m in _TOKEN.finditer(texto or ""):
        valor = _a_numero(m.group(2))
        if valor is None:
            continue
        palabra = (m.group(4) or "").strip().lower()
        if palabra:
            valor *= _MULTIPLICADORES[re.sub(r"\s+", " ", palabra)]
        tipo = (
            "monto"
            if m.group(1) or palabra.startswith("luca")
            else "porcentaje" if m.group(3) else "numero"
        )
        if tipo == "numero":
            if valor <= _MAXIMO_SIN_UNIDAD_IGNORADO:
                continue
            if valor.is_integer() and 1990 <= valor <= 2100:
                continue
        cifras.append((m.group(0).strip(), valor, tipo))
    return cifras


def valores_de(objeto: Any) -> set[float]:
    """Todos los numeros que aparecen en un resultado (anidado), incluidos los
    que vienen como texto ya formateado ("$1.234")."""
    valores: set[float] = set()

    def recorrer(o: Any) -> None:
        if isinstance(o, bool) or o is None:
            return
        if isinstance(o, (int, float)):
            valores.add(float(o))
        elif isinstance(o, str):
            for _, valor, _ in extraer_cifras(o):
                valores.add(valor)
        elif isinstance(o, dict):
            for v in o.values():
                recorrer(v)
        elif isinstance(o, (list, tuple, set)):
            for v in o:
                recorrer(v)

    recorrer(objeto)
    return valores


def _calza(valor: float, permitidos: Iterable[float], relativa: float = 0.005) -> bool:
    for p in permitidos:
        tolerancia = max(0.6, abs(p) * relativa)
        # El valor tal cual, o expresado como porcentaje (0,152 -> 15,2 %).
        if abs(valor - p) <= tolerancia or abs(valor - p * 100) <= max(0.6, abs(p * 100) * 0.005):
            return True
    return False


def cifras_no_verificadas(texto: str, fuentes: Iterable[Any]) -> list[str]:
    """Cifras del texto que no aparecen en ninguna de las fuentes.

    `fuentes`: resultados de herramientas, indicadores entregados al modelo o
    textos que el usuario escribio (su pregunta). Devuelve las cifras tal
    como estan escritas, sin repetir, para poder mostrarlas o pedir una
    correccion.
    """
    permitidos: set[float] = set()
    for fuente in fuentes:
        permitidos |= valores_de(fuente)
    faltan: list[str] = []
    for original, valor, _ in extraer_cifras(texto):
        aproximada = re.search(r"mil|mill|luca", original, re.IGNORECASE)
        relativa = _HOLGURA_APROXIMADA if aproximada else 0.005
        if not _calza(valor, permitidos, relativa) and original not in faltan:
            faltan.append(original)
    return faltan
