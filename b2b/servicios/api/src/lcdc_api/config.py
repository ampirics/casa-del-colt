"""Configuración leída del entorno. Los valores por defecto sirven para correr fuera de Docker."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Carpeta b2b/ al correr desde el repo. En Docker no existe y las rutas llegan por variables.
_B2B = next((p for p in Path(__file__).resolve().parents if (p / "datos").is_dir()), Path("/"))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "postgresql+asyncpg://lcdc:lcdc_demo@localhost:4170/lcdc_b2b"
    CATALOGO_PATH: Path = _B2B.parent / "frontend/assets/colt/productos.json"
    DATOS_DIR: Path = _B2B / "datos"
    FOTOS_URL: str = "http://localhost:4180"
    ADAPTADOR_SAP: str = "simulado"
    SAP_URL: str = "http://localhost:4140"
    # La API reintenta la cola de SAP en segundo plano. Las pruebas la apagan y la corren a mano.
    COLA_ACTIVA: bool = True
    # Servidor falso del contrato: responde las rutas que la API real aún no tiene.
    MOCK_URL: str | None = None
    # Solo para firmar tokens de la demo; no protege nada real.
    SECRETO_SESION: str = "demo-no-es-secreto"


@lru_cache
def get_settings() -> Settings:
    return Settings()
