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
    # Para revisar desde adentro de Docker que el servicio de fotos responde (mapa del entorno).
    FOTOS_URL_INTERNA: str | None = None
    ADAPTADOR_SAP: str = "simulado"
    SAP_URL: str = "http://localhost:4140"
    # Dirección pública de la API, para los enlaces de los PDF.
    API_URL: str = "http://localhost:4100"
    # Azul simulado: la API le habla por AZUL_URL; el navegador abre AZUL_URL_PUBLICA.
    AZUL_URL: str = "http://localhost:4150"
    AZUL_URL_PUBLICA: str = "http://localhost:4150"
    # El simulador avisa a la API del resultado en AVISO_URL, firmado con AZUL_SECRETO.
    AVISO_URL: str = "http://localhost:4100/v1/azul/aviso"
    AZUL_SECRETO: str = "azul-demo-no-es-secreto"
    # Consola de la demo: selector de cuenta sin clave. Solo para la demo local; apagar fuera de ella.
    CONSOLA_DEMO: bool = True
    MAILPIT_URL: str = "http://localhost:4160"
    PORTAL_URL: str = "http://localhost:4110"
    BACKOFFICE_URL: str = "http://localhost:4120"
    CONSOLA_URL: str = "http://localhost:4130"
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 4161
    CORREO_REMITENTE: str = "La Casa del Colt <facturacion@lcdc.demo>"
    # La API reintenta la cola de SAP en segundo plano. Las pruebas la apagan y la corren a mano.
    COLA_ACTIVA: bool = True
    # Servidor falso del contrato: responde las rutas que la API real aún no tiene.
    MOCK_URL: str | None = None
    # Para la demo: el catálogo solo lista las piezas que tienen foto.
    SOLO_CON_FOTO: bool = False
    # Solo para firmar tokens de la demo; no protege nada real.
    SECRETO_SESION: str = "demo-no-es-secreto"


@lru_cache
def get_settings() -> Settings:
    return Settings()
