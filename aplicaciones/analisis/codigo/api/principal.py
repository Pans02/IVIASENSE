"""Aplicacion FastAPI del servicio de analisis.

Arrancar en desarrollo:
    uvicorn codigo.api.principal:app --reload --port 8000
"""

from datetime import datetime, timezone

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from codigo.etl.proceso import ejecutar_etl
from codigo.nucleo.configuracion import configuracion

app = FastAPI(title="IVIASENSE - servicio de analisis", version="0.1.0")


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


# Proximas rutas:
#   GET  /indicadores/...     motor de indicadores (Mes 2, Semana 7)
#   POST /ia/chat             agentes de IA (Mes 3)
