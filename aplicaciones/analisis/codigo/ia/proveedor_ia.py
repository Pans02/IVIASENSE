"""Conexion con el proveedor de IA (Mes 3).

Punto UNICO de contacto con el modelo de lenguaje (LLM): el resto del
programa (el chatbot, el generador de hallazgos) llama a
`generar_respuesta(...)` sin saber si por dentro se usa Groq, otro proveedor
de pago, o un modelo abierto corriendo en local con Ollama (decision
0005-agentes-de-ia.md). Cambiar de proveedor es reescribir solo este
archivo, nunca el codigo que lo usa.

"Tool calling" (llamado a herramientas): en vez de que el modelo solo
devuelva texto, se le pasa una lista de funciones que puede "pedir"
ejecutar (con nombre y parametros en formato JSON Schema). El modelo NUNCA
las ejecuta el mismo: decide cual pedir, nosotros la ejecutamos de verdad
(ver codigo/ia/herramientas.py) y le devolvemos el resultado para que arme
la respuesta final en palabras.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any

from groq import Groq

from codigo.nucleo.configuracion import configuracion

# Modelo abierto (gpt-oss, de OpenAI, alojado por Groq) elegido porque tiene
# buen soporte de tool calling y esta disponible en el nivel gratuito. El
# catalogo de modelos gratis de Groq cambia con el tiempo (verificado en vivo
# con cliente.models.list() el 2026-09-22) - si este deja de existir, hay que
# revisar la lista de modelos disponibles en console.groq.com.
MODELO_POR_DEFECTO = "openai/gpt-oss-120b"


class ErrorProveedorIa(Exception):
    """El proveedor de IA no esta configurado, o fallo al responder."""


@dataclass
class LlamadaHerramienta:
    """Una herramienta que el modelo pidio ejecutar, con que parametros."""

    id: str
    nombre: str
    argumentos: dict[str, Any]


@dataclass
class RespuestaIa:
    """Lo que devuelve el modelo: texto final, o herramientas para ejecutar.

    Nunca las dos cosas a la vez: si pide ejecutar una herramienta, `texto`
    viene vacio (todavia no hay respuesta final para el usuario).
    """

    texto: str | None
    llamadas_herramientas: list[LlamadaHerramienta] = field(default_factory=list)


def _cliente() -> Groq:
    if configuracion.proveedor_ia != "groq":
        raise ErrorProveedorIa(
            f"Proveedor de IA no soportado todavia: {configuracion.proveedor_ia}"
        )
    if not configuracion.clave_ia:
        raise ErrorProveedorIa("Falta CLAVE_IA en la configuracion (.env)")
    return Groq(api_key=configuracion.clave_ia)


def generar_respuesta(
    mensajes: list[dict[str, Any]],
    herramientas: list[dict[str, Any]] | None = None,
    modelo: str = MODELO_POR_DEFECTO,
    forzar_json: bool = False,
    temperatura: float = 0.2,
) -> RespuestaIa:
    """Manda la conversacion al modelo; devuelve texto o llamadas a herramientas.

    `mensajes`: la conversacion hasta ahora, en el formato
    `[{"role": "system"|"user"|"assistant"|"tool", "content": "..."}, ...]`
    (el mismo formato que usan todas las APIs de chat con IA, no es propio
    de Groq).

    `herramientas`: la lista de funciones que el modelo puede pedir ejecutar
    en esta conversacion (ver `codigo/ia/herramientas.py`).

    `forzar_json`: le pide al modelo que su respuesta sea un JSON valido (sin
    esto a veces agrega texto alrededor). Lo usa el generador de hallazgos
    (`codigo/ia/hallazgos.py`), que no conversa, solo pide un resultado
    estructurado de una sola vez.
    """
    cliente = _cliente()
    # Groq (a diferencia de OpenAI) rechaza "tool_choice"/"response_format"
    # si se mandan explicitos en null - hay que omitirlos del todo, no
    # alcanza con pasar None (probado: error 400 "invalid_request_error").
    argumentos_opcionales: dict[str, Any] = {}
    if herramientas:
        argumentos_opcionales["tools"] = herramientas
        argumentos_opcionales["tool_choice"] = "auto"
    if forzar_json:
        argumentos_opcionales["response_format"] = {"type": "json_object"}
    try:
        respuesta = cliente.chat.completions.create(
            model=modelo,
            messages=mensajes,  # type: ignore[arg-type]
            # Temperatura baja: menos "creatividad", mas consistencia al
            # elegir la herramienta correcta con los parametros correctos.
            temperature=temperatura,
            **argumentos_opcionales,
        )
    except Exception as e:  # noqa: BLE001 - cualquier fallo de red/API se envuelve igual
        raise ErrorProveedorIa(f"Fallo al llamar al proveedor de IA: {e}") from e

    eleccion = respuesta.choices[0].message
    llamadas = [
        LlamadaHerramienta(
            id=tc.id,
            nombre=tc.function.name,
            argumentos=_leer_json(tc.function.arguments),
        )
        for tc in (eleccion.tool_calls or [])
    ]
    return RespuestaIa(texto=eleccion.content, llamadas_herramientas=llamadas)


def _leer_json(texto: str) -> dict[str, Any]:
    try:
        return json.loads(texto)
    except (ValueError, TypeError):
        return {}
