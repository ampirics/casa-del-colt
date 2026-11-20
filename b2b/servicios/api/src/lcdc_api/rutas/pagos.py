import hashlib
import hmac
import json
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Header, HTTPException, Request, Response
from pydantic import BaseModel, Field

from lcdc_api import esquemas, facturacion, pagos
from lcdc_api.auth import Db, DuenoTienda
from lcdc_api.config import get_settings
from lcdc_api.modelos import Factura, Pago

router = APIRouter(prefix="/v1", tags=["pagos"])


class NuevoPago(BaseModel):
    metodo: Literal["tarjeta", "transferencia"]
    monto: Decimal = Field(decimal_places=2)
    facturas: list[str]
    comprobante_url: str | None = None


@router.post("/pagos", response_model=esquemas.Pago, status_code=201)
async def pagar(datos: NuevoPago, u: DuenoTienda, db: Db):
    p = await pagos.crear(db, u, datos.metodo, datos.monto, datos.facturas, datos.comprobante_url)
    await db.commit()
    return pagos.a_esquema(p)


@router.get("/pagos/{id}", response_model=esquemas.Pago)
async def ver(id: str, u: DuenoTienda, db: Db):
    numero = int(id.removeprefix("PG-")) if id.startswith("PG-") and id[3:].isdigit() else None
    p = await db.get(Pago, numero) if numero else None
    if p is None or p.tienda_id != u.tienda_id:
        raise HTTPException(404, "No existe ese pago")
    return pagos.a_esquema(p)


@router.post("/azul/aviso", include_in_schema=False)
async def aviso_de_azul(request: Request, db: Db, x_firma: Annotated[str, Header()] = ""):
    """La pasarela avisa el resultado de un pago. Solo vale si viene firmado con el secreto compartido."""
    cuerpo = await request.body()
    esperada = hmac.new(get_settings().AZUL_SECRETO.encode(), cuerpo, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(x_firma, esperada):
        raise HTTPException(401, "Firma no válida")
    d = json.loads(cuerpo)
    if d.get("resultado") not in ("aprobado", "rechazado"):
        raise HTTPException(422, "Resultado no válido")
    p = await pagos.resultado_de_azul(db, d.get("pago", ""), d["resultado"], d.get("autorizacion"),
                                      d.get("mensaje"))
    if p is None:
        raise HTTPException(404, "No existe ese pago")
    await db.commit()
    return {"ok": True}


@router.get("/facturas/{numero}.pdf", include_in_schema=False)
async def factura_pdf(numero: str, db: Db, firma: str = ""):
    f = await db.get(Factura, numero)
    if f is None or not facturacion.firma_valida(numero, firma):
        raise HTTPException(404, "No existe")
    return Response(await facturacion.pdf(db, f), media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="{numero}.pdf"'})
