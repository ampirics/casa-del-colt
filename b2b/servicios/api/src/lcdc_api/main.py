import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from lcdc_api.config import get_settings
from lcdc_api.rutas import bo, carrito, catalogo, cuenta, sesion

app = FastAPI(title="LCDC Autopartes B2B", version="0.1.0")
# Demo local: web, backoffice, consola y la app de Expo llaman desde otros puertos.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

for r in (sesion, catalogo, carrito, cuenta, bo):
    app.include_router(r.router)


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
