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
import re
from dataclasses import dataclass, field
from typing import Any

from groq import Groq
from openai import OpenAI

from codigo.nucleo.configuracion import configuracion

# Modelo abierto (gpt-oss, de OpenAI, alojado por Groq) elegido porque tiene
# buen soporte de tool calling y esta disponible en el nivel gratuito. El
# catalogo de modelos gratis de Groq cambia con el tiempo (verificado en vivo
# con cliente.models.list() el 2026-09-22) - si este deja de existir, hay que
# revisar la lista de modelos disponibles en console.groq.com.
MODELO_POR_DEFECTO = "openai/gpt-oss-120b"

# Proveedores compatibles con la API de OpenAI: (direccion, modelo por
# defecto). Los dos valores se pueden reemplazar con URL_IA y MODELO_IA en
# .env - los catalogos de modelos cambian seguido, asi que si el modelo por
# defecto deja de existir basta con poner otro en MODELO_IA.
PROVEEDORES_COMPATIBLES: dict[str, tuple[str | None, str]] = {
    "xai": ("https://api.x.ai/v1", "grok-3-mini"),
    "openrouter": ("https://openrouter.ai/api/v1", "openai/gpt-oss-120b:free"),
    "openai": (None, "gpt-4o-mini"),
}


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


# El system prompt le pide al modelo no usar Markdown (chat.py, hallazgos.py),
# pero eso es solo una instruccion: se probo en vivo que a veces igual
# devuelve "**negrita**" (los LLM tienden a este formato por su
# entrenamiento, con cualquier temperatura). Confiar solo en la instruccion
# no basta - esto lo limpia siempre, sin depender de que el modelo obedezca.
_PATRON_NEGRITA = re.compile(r"\*\*(.+?)\*\*|__(.+?)__")
_PATRON_CURSIVA = re.compile(r"(?<!\*)\*(?!\*)([^*\n]+?)\*(?!\*)|(?<!_)_(?!_)([^_\n]+?)_(?!_)")
_PATRON_CODIGO_EN_LINEA = re.compile(r"`([^`\n]+?)`")
_PATRON_ENCABEZADO = re.compile(r"^#{1,6}\s+", re.MULTILINE)
_PATRON_VINETA = re.compile(r"^[-*]\s+", re.MULTILINE)


def _texto_plano(texto: str | None) -> str | None:
    """Quita cualquier Markdown que el modelo haya usado, para que la
    pantalla de chat (que muestra texto tal cual, sin interpretarlo) no
    termine mostrando asteriscos o gatos literales."""
    if not texto:
        return texto
    texto = _PATRON_NEGRITA.sub(lambda m: m.group(1) or m.group(2), texto)
    texto = _PATRON_CURSIVA.sub(lambda m: m.group(1) or m.group(2), texto)
    texto = _PATRON_CODIGO_EN_LINEA.sub(r"\1", texto)
    texto = _PATRON_ENCABEZADO.sub("", texto)
    texto = _PATRON_VINETA.sub("• ", texto)
    return texto


def _cliente() -> tuple[Groq | OpenAI, str]:
    """Devuelve el cliente del proveedor configurado y el modelo a usar.

    Groq y los proveedores compatibles con OpenAI exponen la misma llamada
    (`cliente.chat.completions.create`), asi que el resto del archivo no
    necesita saber cual es.
    """
    proveedor = (configuracion.proveedor_ia or "groq").strip().lower()
    if not configuracion.clave_ia:
        raise ErrorProveedorIa("Falta CLAVE_IA en la configuracion (.env)")
    if proveedor == "groq":
        cliente: Groq | OpenAI = Groq(
            api_key=configuracion.clave_ia, base_url=configuracion.url_ia or None
        )
        return cliente, configuracion.modelo_ia or MODELO_POR_DEFECTO
    if proveedor in PROVEEDORES_COMPATIBLES or configuracion.url_ia:
        url, modelo = PROVEEDORES_COMPATIBLES.get(proveedor, (None, ""))
        modelo = configuracion.modelo_ia or modelo
        if not modelo:
            raise ErrorProveedorIa(
                f"Falta MODELO_IA en .env para el proveedor '{proveedor}'"
            )
        return OpenAI(api_key=configuracion.clave_ia, base_url=configuracion.url_ia or url), modelo
    raise ErrorProveedorIa(
        f"Proveedor de IA no soportado: {proveedor}. Usa groq, xai, openrouter u "
        "openai, o indica URL_IA y MODELO_IA para otro compatible con OpenAI."
    )


def generar_respuesta(
    mensajes: list[dict[str, Any]],
    herramientas: list[dict[str, Any]] | None = None,
    modelo: str | None = None,
    forzar_json: bool = False,
    temperatura: float = 0.2,
    permitir_herramientas: bool = True,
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
    cliente, modelo_configurado = _cliente()
    modelo = modelo or modelo_configurado
    # Groq (a diferencia de OpenAI) rechaza "tool_choice"/"response_format"
    # si se mandan explicitos en null - hay que omitirlos del todo, no
    # alcanza con pasar None (probado: error 400 "invalid_request_error").
    argumentos_opcionales: dict[str, Any] = {}
    if herramientas:
        argumentos_opcionales["tools"] = herramientas
        # "none" obliga al modelo a responder con texto usando lo que ya
        # reunio (se usa en la ultima vuelta del chat, para que una pregunta
        # muy abierta no se quede pidiendo herramientas sin responder nunca).
        argumentos_opcionales["tool_choice"] = "auto" if permitir_herramientas else "none"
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
    return RespuestaIa(texto=_texto_plano(eleccion.content), llamadas_herramientas=llamadas)


def _leer_json(texto: str) -> dict[str, Any]:
    try:
        return json.loads(texto)
    except (ValueError, TypeError):
        return {}
