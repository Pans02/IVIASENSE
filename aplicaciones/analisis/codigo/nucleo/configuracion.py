"""Lectura de la configuracion desde variables de entorno.

El archivo .env vive en la raiz del repositorio; aqui se calcula su ruta
absoluta para que funcione sin importar desde donde se arranque el servicio.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# configuracion.py -> nucleo -> codigo -> analisis -> aplicaciones -> raiz
RAIZ = Path(__file__).resolve().parents[4]


class Configuracion(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(RAIZ / ".env"), extra="ignore"
    )

    entorno: str = "desarrollo"
    analisis_puerto: int = 8000

    # Conexion a la base de datos (necesaria para el ETL).
    database_url: str | None = None

    # Token compartido con el servidor Node. Obligatorio fuera de desarrollo.
    token_entre_servicios: str | None = None

    # Carpeta donde el servidor Node deja los archivos subidos. Si es relativa,
    # se resuelve desde la raiz del repositorio (los dos servicios coinciden).
    carpeta_almacenamiento: str = "./almacenamiento"

    @property
    def carpeta_almacenamiento_abs(self) -> Path:
        p = Path(self.carpeta_almacenamiento)
        return p if p.is_absolute() else (RAIZ / p).resolve()

    @property
    def url_sqlalchemy(self) -> str:
        """DATABASE_URL adaptada al driver psycopg 3."""
        url = self.database_url or ""
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url


configuracion = Configuracion()
