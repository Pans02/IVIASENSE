"""Aplicacion FastAPI del servicio de analisis.

Arrancar en desarrollo:
    uvicorn codigo.api.principal:app --reload --port 8000
"""

from datetime import datetime, timezone

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from codigo.etl.proceso import ejecutar_etl
from codigo.ia.chat import MAXIMO_CARACTERES_PREGUNTA, ErrorChat, PreguntaInvalida
from codigo.ia.chat import responder as responder_chat
from codigo.nucleo.configuracion import configuracion

# La documentacion automatica (/docs, /openapi.json) solo en desarrollo: en
# la nube este servicio queda en una direccion publica (protegida por el
# token entre servicios) y no hay por que mostrar sus rutas internas.
_es_desarrollo = configuracion.entorno == "desarrollo"
app = FastAPI(
    title="IVIASENSE - servicio de analisis",
    version="0.1.0",
    docs_url="/docs" if _es_desarrollo else None,
    redoc_url="/redoc" if _es_desarrollo else None,
    openapi_url="/openapi.json" if _es_desarrollo else None,
)


class RespuestaEstado(BaseModel):
    servicio: str
    estado: str
    version: str
    fecha_hora: str


@app.get("/estado", response_model=RespuestaEstado)
def estado() -> RespuestaEstado:
    """Comprueba que el servicio esta vivo."""
    return RespuestaEstado(
        servicio="analisis",
        estado="ok",
        version="0.1.0",
        fecha_hora=datetime.now(timezone.utc).isoformat(),
    )


class PeticionEtl(BaseModel):
    id_importacion: str


def _comprobar_token(token: str | None) -> None:
    """Solo el servidor Node puede llamar al ETL (token compartido)."""
    esperado = configuracion.token_entre_servicios
    if configuracion.entorno != "desarrollo" and not esperado:
        raise HTTPException(500, "Falta TOKEN_ENTRE_SERVICIOS")
    if esperado and token != esperado:
        raise HTTPException(401, "Token entre servicios invalido")


@app.post("/etl/ejecutar")
def etl(
    peticion: PeticionEtl,
    x_token_servicios: str | None = Header(default=None),
) -> dict:
    """Limpia el archivo de una importacion y lo carga al modelo analitico."""
    _comprobar_token(x_token_servicios)
    return ejecutar_etl(peticion.id_importacion)


class MensajeHistorial(BaseModel):
    role: str
    content: str


class PeticionChat(BaseModel):
    id_negocio: str
    # min/max_length: primera barrera contra un mensaje vacio o gigante,
    # antes incluso de que el codigo de chat.py lo revise de nuevo (defensa
    # en profundidad: no depender de una sola capa de validacion).
    pregunta: str = Field(min_length=1, max_length=MAXIMO_CARACTERES_PREGUNTA)
    historial: list[MensajeHistorial] = Field(default_factory=list)


@app.post("/ia/chat")
def chat(
    peticion: PeticionChat,
    x_token_servicios: str | None = Header(default=None),
) -> dict:
    """Responde una pregunta del chatbot para un negocio (Mes 3, Semana 9).

    Igual que /etl/ejecutar: solo el servidor Node puede llamar esta ruta
    (nunca el navegador directo), con el token entre servicios. El
    "id_negocio" que llega aca ya fue validado por el servidor (el usuario
    es dueño de ese negocio) antes de reenviar la pregunta.
    """
    _comprobar_token(x_token_servicios)
    try:
        historial = [m.model_dump() for m in peticion.historial]
        respuesta = responder_chat(peticion.id_negocio, peticion.pregunta, historial)
    except PreguntaInvalida as e:
        raise HTTPException(422, str(e)) from e
    except ErrorChat as e:
        raise HTTPException(502, str(e)) from e
    return {"respuesta": respuesta}
