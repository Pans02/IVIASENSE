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

    # Proveedor de IA para los agentes (Mes 3): "groq", "xai", "openrouter" u
    # "openai" (ver proveedor_ia.py). Cualquier otro servicio compatible con
    # la API de OpenAI (u Ollama en local) se usa con URL_IA + MODELO_IA.
    proveedor_ia: str = "groq"
    clave_ia: str | None = None
    # Opcionales: si quedan vacios se usa la direccion y el modelo por defecto
    # del proveedor elegido.
    url_ia: str | None = None
    modelo_ia: str | None = None

    # Busqueda de mercado en internet para el chatbot (Semana 17 del
    # rediseno). Tavily es el unico proveedor soportado. Sin esta clave, la
    # herramienta de busqueda simplemente no se registra (mismo criterio
    # defensivo que clave_ia) - el chatbot sigue funcionando igual sin ella.
    clave_tavily: str | None = None

    # Carpeta donde el servidor Node deja los archivos subidos. Si es relativa,
    # se resuelve desde la raiz del repositorio (los dos servicios coinciden).
    carpeta_almacenamiento: str = "./almacenamiento"

    # Supabase Storage (despliegue en Vercel): si SUPABASE_URL esta vacia se
    # usa la carpeta local de arriba. Mismas variables que el servidor Node.
    supabase_url: str | None = None
    supabase_clave_servicio: str | None = None
    supabase_bucket: str = "archivos"

    @property
    def carpeta_almacenamiento_abs(self) -> Path:
        p = Path(self.carpeta_almacenamiento)
        return p if p.is_absolute() else (RAIZ / p).resolve()

    @property
    def url_sqlalchemy(self) -> str:
        """DATABASE_URL adaptada al driver psycopg 3.

        Se quitan los parametros que son solo de Prisma ("pgbouncer",
        "connection_limit", que se usan con el pooler de Supabase): psycopg
        no los conoce y rechazaria la conexion."""
        url = self.database_url or ""
        if "?" in url:
            base, consulta = url.split("?", 1)
            parametros = [
                p
                for p in consulta.split("&")
                if p and p.split("=", 1)[0] not in ("pgbouncer", "connection_limit")
            ]
            url = base + ("?" + "&".join(parametros) if parametros else "")
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def usa_pooler(self) -> bool:
        """True si la base de datos pasa por un pooler en modo transaccion
        (Supabase, puerto 6543): ahi no se pueden usar sentencias preparadas."""
        url = self.database_url or ""
        return "pgbouncer=true" in url or ":6543/" in url


configuracion = Configuracion()
