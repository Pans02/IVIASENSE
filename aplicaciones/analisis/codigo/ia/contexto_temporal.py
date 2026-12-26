"""Contexto de la fecha para la IA: estacion del ano y fechas importantes en
Chile.

Sirve para que el chat y los hallazgos den ideas aterrizadas en el momento
real del negocio (preparar stock antes de Fiestas Patrias, aprovechar las
vacaciones de invierno) sin depender de un servicio externo: todo se calcula
aqui a partir de la fecha. Solo se incluyen feriados de fecha fija y Semana
Santa (calculada); los feriados que la ley traslada a lunes o viernes se
omiten para no dar una fecha equivocada.

Es contexto para ideas, nunca para cifras: las instrucciones le piden a la
IA que no invente numeros a partir de esto.
"""
from __future__ import annotations

from datetime import date, timedelta

_MESES = (
    "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre",
)

# Dias de anticipacion con que se avisan las fechas importantes.
DIAS_DE_ANTICIPACION = 45


def estacion(fecha: date) -> str:
    """Estacion del ano en Chile (hemisferio sur), por mes."""
    m = fecha.month
    if m in (12, 1, 2):
        return "verano"
    if m in (3, 4, 5):
        return "otoño"
    if m in (6, 7, 8):
        return "invierno"
    return "primavera"


def domingo_de_pascua(ano: int) -> date:
    """Domingo de Pascua (algoritmo gregoriano anonimo)."""
    a = ano % 19
    b, c = divmod(ano, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l_ = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l_) // 451
    mes = (h + l_ - 7 * m + 114) // 31
    dia = (h + l_ - 7 * m + 114) % 31 + 1
    return date(ano, mes, dia)


def _enesimo_domingo(ano: int, mes: int, n: int) -> date:
    primero = date(ano, mes, 1)
    primer_domingo = primero + timedelta(days=(6 - primero.weekday()) % 7)
    return primer_domingo + timedelta(weeks=n - 1)


def fechas_importantes(ano: int) -> list[tuple[date, str]]:
    """Feriados de fecha fija, Semana Santa y fechas comerciales de un ano."""
    pascua = domingo_de_pascua(ano)
    return sorted([
        (date(ano, 1, 1), "Año Nuevo (feriado)"),
        (date(ano, 3, 2), "regreso a clases (aprox.)"),
        (pascua - timedelta(days=2), "Viernes Santo (feriado)"),
        (pascua - timedelta(days=1), "Sábado Santo (feriado)"),
        (date(ano, 5, 1), "Día del Trabajo (feriado)"),
        (_enesimo_domingo(ano, 5, 2), "Día de la Madre"),
        (date(ano, 5, 21), "Día de las Glorias Navales (feriado)"),
        (_enesimo_domingo(ano, 6, 3), "Día del Padre"),
        (date(ano, 7, 1), "vacaciones de invierno (aprox., julio)"),
        (date(ano, 7, 16), "Día de la Virgen del Carmen (feriado)"),
        (date(ano, 8, 15), "Asunción de la Virgen (feriado)"),
        (date(ano, 9, 18), "Fiestas Patrias (feriado)"),
        (date(ano, 9, 19), "Día de las Glorias del Ejército (feriado)"),
        (date(ano, 11, 1), "Día de Todos los Santos (feriado)"),
        (date(ano, 12, 8), "Inmaculada Concepción (feriado)"),
        (date(ano, 12, 25), "Navidad (feriado)"),
    ])


def proximas_fechas(fecha: date, dias: int = DIAS_DE_ANTICIPACION) -> list[tuple[date, str]]:
    """Fechas importantes desde hoy hasta `dias` despues (cruza de ano)."""
    hasta = fecha + timedelta(days=dias)
    fechas = fechas_importantes(fecha.year) + fechas_importantes(fecha.year + 1)
    return [(f, nombre) for f, nombre in fechas if fecha <= f <= hasta]


def _fecha_corta(f: date) -> str:
    return f"{f.day} de {_MESES[f.month - 1]}"


def contexto_temporal(fecha: date) -> dict[str, object]:
    """Contexto en forma de datos (para el JSON de los hallazgos)."""
    return {
        "hoy": fecha.isoformat(),
        "estacion_en_chile": estacion(fecha),
        "fechas_importantes_proximas": [
            {"fecha": f.isoformat(), "que_es": nombre} for f, nombre in proximas_fechas(fecha)
        ],
    }


def texto_contexto_temporal(fecha: date) -> str:
    """Frase para el system prompt del chat."""
    proximas = proximas_fechas(fecha)
    texto = f"En Chile es {estacion(fecha)} (hemisferio sur)."
    if proximas:
        lista = "; ".join(f"{nombre}, el {_fecha_corta(f)}" for f, nombre in proximas)
        texto += f" Fechas importantes de los proximos {DIAS_DE_ANTICIPACION} dias: {lista}."
    return (
        texto + " Son fechas futuras: usalas solo para dar ideas oportunas (por ejemplo, prepararse "
        "para una fecha o la temporada), nunca para explicar ventas pasadas ni para inventar cifras "
        "o pronosticos."
    )
