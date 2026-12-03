"""Punto de entrada del servicio de analisis (FastAPI) como funcion de Vercel.

El servidor Node lo llama en https://<tu-dominio>/interno/analisis/... (ver
ANALISIS_URL y los "rewrites" de vercel.json). Las rutas reales del servicio
son /estado, /etl/ejecutar, /ia/chat...: se montan debajo de ese prefijo.
Las rutas que hacen algo exigen el TOKEN_ENTRE_SERVICIOS, igual que en local.
"""

import sys
from pathlib import Path

# El codigo vive en aplicaciones/analisis/codigo (se incluye en la funcion con
# "includeFiles" en vercel.json).
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "aplicaciones" / "analisis"))

from fastapi import FastAPI  # noqa: E402

from codigo.api.principal import app as servicio_analisis  # noqa: E402

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/interno/analisis", servicio_analisis)
