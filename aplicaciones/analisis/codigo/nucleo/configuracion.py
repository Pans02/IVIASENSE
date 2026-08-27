"""Lectura de la configuracion desde variables de entorno."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracion(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    entorno: str = "desarrollo"
    analisis_puerto: int = 8000

    # Conexion a la base de datos (se usa desde la Semana 6).
    database_url: str | None = None

    # Token compartido con el servidor Node. Obligatorio fuera de desarrollo.
    token_entre_servicios: str | None = None


configuracion = Configuracion()
