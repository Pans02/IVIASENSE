"""Aplicacion FastAPI del servicio de analisis.

Arrancar en desarrollo:
    uvicorn codigo.api.principal:app --reload --port 8000
"""

from datetime import datetime, timezone

from fastapi import FastAPI
from pydantic import BaseModel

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


# Proximas rutas:
#   POST /etl/ejecutar        limpieza de datos (Mes 2, Semana 6)
#   GET  /indicadores/...     motor de indicadores (Mes 2, Semana 7)
#   POST /ia/chat             agentes de IA (Mes 3)
_ = configuracion  # se usara al conectar la base de datos
