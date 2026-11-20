"""Pruebas contra un PostgreSQL de verdad (el del docker compose, puerto 4170) en una base aparte.
Cada respuesta 2xx se valida contra paquetes/contrato/openapi.yaml."""

import os
from pathlib import Path

import asyncpg
import httpx
import pytest
from openapi_core import OpenAPI
from openapi_core.testing import MockRequest, MockResponse

BASE = "lcdc_b2b_prueba"
os.environ["DATABASE_URL"] = f"postgresql+asyncpg://lcdc:lcdc_demo@localhost:4170/{BASE}"
os.environ.pop("MOCK_URL", None)
os.environ["COLA_ACTIVA"] = "false"  # las pruebas corren la cola a mano

from lcdc_api import adaptadores, sap_simulado  # noqa: E402
from lcdc_api.db import sesiones  # noqa: E402
from lcdc_api.main import app  # noqa: E402
from lcdc_api.modelos import Base  # noqa: E402
from lcdc_api.semilla import sembrar  # noqa: E402

CONTRATO = OpenAPI.from_file_path(
    str(Path(__file__).resolve().parents[3] / "paquetes/contrato/openapi.yaml")
)
SERVIDOR = "http://localhost:4100"


@pytest.fixture(scope="session", autouse=True)
async def base():
    con = await asyncpg.connect("postgresql://lcdc:lcdc_demo@localhost:4170/lcdc_b2b")
    if not await con.fetchval("select 1 from pg_database where datname = $1", BASE):
        await con.execute(f"create database {BASE}")
    await con.close()
    engine = sesiones().kw["bind"]
    async with engine.begin() as c:
        await c.run_sync(Base.metadata.drop_all)
        await c.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest.fixture(autouse=True)
def sap(monkeypatch):
    """El adaptador habla con el SAP simulado en proceso, sin red."""
    monkeypatch.setattr(adaptadores, "cliente_sap", lambda: httpx.AsyncClient(
        transport=httpx.ASGITransport(app=sap_simulado.app), base_url="http://sap"))


@pytest.fixture(autouse=True)
async def datos():
    async with sesiones()() as db:
        await sembrar(db, reiniciar=True)


class Cliente:
    def __init__(self, http: httpx.AsyncClient):
        self.http = http
        self.token: str | None = None

    async def pedir(self, metodo: str, ruta: str, **kw) -> httpx.Response:
        headers = {"Authorization": f"Bearer {self.token}"} if self.token else {}
        r = await self.http.request(metodo, ruta, headers=headers, **kw)
        if r.is_success:
            url = httpx.URL(ruta)
            pedido = MockRequest(SERVIDOR, metodo.lower(), url.path,
                                 args=dict(httpx.QueryParams(kw.get("params") or {})),
                                 data=httpx.Request(metodo, SERVIDOR, json=kw.get("json")).content or None)
            CONTRATO.validate_response(pedido, MockResponse(r.content, status_code=r.status_code))
        return r

    async def entrar(self, usuario: str) -> None:
        r = await self.pedir("POST", "/v1/sesion", json={"usuario": usuario, "clave": "Pista2026"})
        assert r.status_code == 200, r.text
        self.token = r.json()["token"]


@pytest.fixture
async def cliente():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=SERVIDOR) as http:
        yield Cliente(http)
