import asyncio
import contextlib
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from lcdc_api import reloj
from lcdc_api.config import get_settings
from lcdc_api.db import sesiones
from lcdc_api.pedidos import HORARIO_INICIAL, ErrorPedido, fijar_horario, trabajar
from lcdc_api.rutas import (
    asistente,
    bo,
    carrito,
    catalogo,
    clientes,
    consola,
    cuenta,
    demo,
    devoluciones,
    gestion,
    operacion,
    pagos,
    pedidos,
    registro,
    sesion,
    tienda,
    whatsapp,
)


@asynccontextmanager
async def vida(_: FastAPI):
    async with sesiones()() as db:
        await reloj.cargar(db)
        fijar_horario((await reloj.estado(db)).horario or HORARIO_INICIAL)
        await db.commit()
    tarea = asyncio.create_task(trabajar()) if get_settings().COLA_ACTIVA else None
    yield
    if tarea:
        tarea.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await tarea


app = FastAPI(title="LCDC Autopartes B2B", version="0.1.0", lifespan=vida)
# Demo local: web, backoffice, consola y la app de Expo llaman desde otros puertos.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

RUTAS = (tienda, sesion, catalogo, carrito, pedidos, cuenta, pagos,
         devoluciones, asistente, bo, operacion, gestion, clientes, registro, demo, consola, whatsapp)
for r in RUTAS:
    app.include_router(r.router)


@app.exception_handler(ErrorPedido)
async def error_de_pedido(_: Request, e: ErrorPedido):
    return JSONResponse({"detail": e.mensaje}, status_code=e.status)


@app.get("/salud", include_in_schema=False)
async def salud():
    return {"ok": True}


_SIN_REENVIO = {"host", "content-length", "connection", "transfer-encoding", "content-encoding"}


@app.api_route("/v1/{resto:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
               include_in_schema=False)
async def al_servidor_falso(resto: str, request: Request):
    """Lo que la API aún no tiene lo responde el servidor falso del contrato, para no frenar a nadie."""
    mock = get_settings().MOCK_URL
    if not mock:
        return Response(status_code=404)
    async with httpx.AsyncClient(base_url=mock, timeout=10) as cliente:
        r = await cliente.request(
            request.method, f"/v1/{resto}", params=request.query_params,
            content=await request.body(),
            headers={k: v for k, v in request.headers.items() if k.lower() not in _SIN_REENVIO},
        )
    return Response(r.content, r.status_code, media_type=r.headers.get("content-type"),
                    headers={"x-respuesta-falsa": "1"})
