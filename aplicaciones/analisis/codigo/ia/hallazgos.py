"""Generador automatico de hallazgos del panel (Mes 3, Semana 11).

A diferencia del chatbot (que conversa porque alguien le pregunta), esto NO
es una conversacion: se dispara solo, justo despues de que el ETL procesa un
archivo (ver `codigo/etl/proceso.py`), mira los indicadores del negocio de
una sola vez, y escribe entre 2 y 4 frases en lenguaje simple para la
pestana "Hallazgos" del Asistente. El "orquestador" que decide activar esto
es codigo normal (el propio ETL llamando a esta funcion al terminar), sin
IA de por medio en esa decision.

Se guarda en `gestion.negocios.configuracion` (columna JSON que ya existia
para esto, sin necesidad de una tabla nueva).
"""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import text

from codigo.etl.bd import motor
from codigo.ia.herramientas import (
    _concentracion,
    _estancados,
    _resumen,
    _tendencia,
    moneda_del_negocio,
)
from codigo.ia.proveedor_ia import ErrorProveedorIa, generar_respuesta

INSTRUCCIONES_HALLAZGOS = """
Eres el analista de IVIASENSE. Se te dan los indicadores YA CALCULADOS de un
negocio pequeno. Tu trabajo es escribir entre 2 y 4 hallazgos breves para el
dueno del negocio, en español simple y cotidiano (nunca jerga tecnica).

Reglas:
- Cada hallazgo tiene un "titulo" corto (3-6 palabras) y un "texto" de una
  frase (maximo 25 palabras), con numeros concretos cuando aporten algo.
- Prioriza lo que NO se nota a simple vista viendo el panel: patrones,
  riesgos u oportunidades, no solo repetir un numero grande.
- Si un dato no esta disponible o es irrelevante (ej. sin productos
  estancados), no inventes un hallazgo sobre eso - se honesto y da menos
  hallazgos si hace falta.
- Nunca uses Markdown (nada de asteriscos ni encabezados).
- Responde SOLO con JSON valido, con esta forma exacta:
  {"hallazgos": [{"titulo": "...", "texto": "..."}, ...]}
""".strip()


def _reunir_datos(id_negocio: str) -> dict[str, Any]:
    """Junta los indicadores clave ya calculados (nunca los recalcula el
    modelo: solo interpreta numeros que ya vienen resueltos)."""
    return {
        "resumen": _resumen(id_negocio),
        "concentracion": _concentracion(id_negocio),
        "estancados": _estancados(id_negocio, dias_sin_venta=30, limite=5),
        "tendencia": _tendencia(id_negocio),
    }


def generar_hallazgos(id_negocio: str) -> list[dict[str, str]]:
    """Genera y guarda los hallazgos de un negocio. No lanza si algo falla
    (es un "best effort" disparado por el ETL: un fallo aca nunca debe
    romper la respuesta de "archivo procesado correctamente")."""
    try:
        datos = _reunir_datos(id_negocio)
        if datos["resumen"]["numero_ventas"] <= 0:
            return []

        moneda = moneda_del_negocio(id_negocio)
        mensajes = [
            {"role": "system", "content": INSTRUCCIONES_HALLAZGOS},
            {
                "role": "user",
                "content": json.dumps(
                    {"moneda": moneda, "indicadores": datos}, ensure_ascii=False
                ),
            },
        ]
        respuesta = generar_respuesta(mensajes, forzar_json=True, temperatura=0.4)
        analizado = json.loads(respuesta.texto or "{}")
        hallazgos = [
            {"titulo": str(h.get("titulo", "")).strip(), "texto": str(h.get("texto", "")).strip()}
            for h in analizado.get("hallazgos", [])
            if h.get("titulo") and h.get("texto")
        ][:4]

        _guardar_hallazgos(id_negocio, hallazgos)
        return hallazgos
    except (ErrorProveedorIa, ValueError, TypeError):
        # Best effort: un fallo generando hallazgos nunca debe romper el ETL
        # ni dejar al usuario sin saber que su archivo si se proceso bien.
        return []


def obtener_hallazgos_guardados(id_negocio: str) -> list[dict[str, str]]:
    """Los ultimos hallazgos generados para un negocio (o vacio si nunca se
    generaron: negocio sin datos aun, o la generacion fallo)."""
    with motor().connect() as cx:
        fila = cx.execute(
            text("SELECT configuracion FROM gestion.negocios WHERE id = :id"),
            {"id": id_negocio},
        ).first()
    if not fila or not fila[0]:
        return []
    return fila[0].get("hallazgosIA", {}).get("items", [])


def _guardar_hallazgos(id_negocio: str, hallazgos: list[dict[str, str]]) -> None:
    with motor().begin() as cx:
        cx.execute(
            text("""
                UPDATE gestion.negocios
                SET configuracion = configuracion || CAST(:valor AS jsonb)
                WHERE id = :id
            """),
            {
                "id": id_negocio,
                "valor": json.dumps({"hallazgosIA": {"items": hallazgos}}),
            },
        )
