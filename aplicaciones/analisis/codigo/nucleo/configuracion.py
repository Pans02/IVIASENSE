"""Lectura de la configuracion desde variables de entorno.

El archivo .env vive en la raiz del repositorio; aqui se busca subiendo
directorios desde este archivo, en vez de asumir una profundidad fija, porque
esa profundidad cambia segun donde se ejecute el servicio: en local hay cuatro
niveles hasta la raiz del monorepo, pero dentro del contenedor Docker (que solo
copia ./aplicaciones/analisis, sin el resto del monorepo) esos niveles no
existen. Si no se encuentra .env (como en Docker, donde las variables las
inyecta docker-compose directamente), se sigue sin el, sin fallar.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _buscar_env() -> Path | None:
    for directorio in Path(__file__).resolve().parents:
        candidato = directorio / ".env"
        if candidato.is_file():
            return candidato
    return None


RAIZ = (_buscar_env() or Path(__file__).resolve()).parent


class Configuracion(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_buscar_env()) if _buscar_env() else None, extra="ignore"
    )

    entorno: str = "desarrollo"
    analisis_puerto: int = 8000

    # Conexion a la base de datos (necesaria para el ETL).
    database_url: str | None = None

    # Token compartido con el servidor Node. Obligatorio fuera de desarrollo.
    token_entre_servicios: str | None = None

    # Proveedor de IA para los agentes (Mes 3). "groq" es el unico soportado
    # por ahora; el codigo que lo usa (proveedor_ia.py) esta escrito para que
    # agregar otro proveedor (u Ollama en local) no toque el resto del programa.
    proveedor_ia: str = "groq"
    clave_ia: str | None = None

    # Busqueda de mercado en internet para el chatbot (Semana 17 del
    # rediseno). Tavily es el unico proveedor soportado. Sin esta clave, la
    # herramienta de busqueda simplemente no se registra (mismo criterio
    # defensivo que clave_ia) - el chatbot sigue funcionando igual sin ella.
    clave_tavily: str | None = None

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
