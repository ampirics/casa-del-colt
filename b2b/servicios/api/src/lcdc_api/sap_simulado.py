"""SAP B1 simulado (puerto 4140). Recibe órdenes de venta con nombres de campo de la Service Layer de SAP,
para que el adaptador real cambie lo menos posible. Se puede apagar para probar la cola.

Correr: uvicorn lcdc_api.sap_simulado:app --port 4140
"""

from datetime import datetime
from decimal import Decimal

from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import select

from lcdc_api.auth import Db
from lcdc_api.modelos import SapEstado, SapOrden, SapPago

app = FastAPI(title="SAP B1 simulado")


class Estado(BaseModel):
    en_linea: bool


class LineaOrden(BaseModel):
    ItemCode: str
    Quantity: int
    UnitPrice: float
    WarehouseCode: str


class Orden(BaseModel):
    CardCode: str
    SalesPersonCode: str | None = None
    NumAtCard: str  # referencia del cliente: el id del pedido. Evita duplicar si se reintenta.
    DocDate: datetime
    Comments: str | None = None
    DocumentLines: list[LineaOrden]


async def _estado(db) -> SapEstado:
    e = await db.get(SapEstado, 1)
    if e is None:
        e = SapEstado(id=1, en_linea=True)
        db.add(e)
        await db.flush()
    return e


def _salida(o: SapOrden) -> dict:
    return {"DocEntry": o.doc_num, "DocNum": o.doc_num, "NumAtCard": o.num_at_card, "CardCode": o.card_code,
            "SalesPersonCode": o.vendedor,
            "DocDate": o.fecha.isoformat(), "Comments": o.comentarios, "DocTotal": float(o.total),
            "DocumentLines": o.lineas}


@app.get("/estado", response_model=Estado)
async def ver_estado(db: Db):
    return Estado(en_linea=(await _estado(db)).en_linea)


@app.put("/estado", response_model=Estado)
async def cambiar_estado(datos: Estado, db: Db):
    (await _estado(db)).en_linea = datos.en_linea
    await db.commit()
    return datos


@app.post("/b1s/v1/Orders", status_code=201)
async def crear_orden(orden: Orden, db: Db, response: Response):
    if not (await _estado(db)).en_linea:
        raise HTTPException(503, "SAP fuera de línea")
    existente = await db.scalar(select(SapOrden).where(SapOrden.num_at_card == orden.NumAtCard))
    if existente:
        response.status_code = 200
        return _salida(existente)
    lineas = [linea.model_dump() for linea in orden.DocumentLines]
    o = SapOrden(num_at_card=orden.NumAtCard, card_code=orden.CardCode, vendedor=orden.SalesPersonCode,
                 fecha=orden.DocDate,
                 comentarios=orden.Comments, lineas=lineas,
                 total=sum(Decimal(str(x.UnitPrice)) * x.Quantity for x in orden.DocumentLines))
    db.add(o)
    await db.commit()
    return _salida(o)


class FacturaPagada(BaseModel):
    InvoiceNumber: str


class PagoRecibido(BaseModel):
    CardCode: str
    Reference: str  # el id del pago de la plataforma: evita duplicar si se reintenta
    DocDate: datetime
    PaymentMethod: str
    DocTotal: float
    PaymentInvoices: list[FacturaPagada]


@app.post("/b1s/v1/IncomingPayments", status_code=201)
async def pago_recibido(pago: PagoRecibido, db: Db, response: Response):
    if not (await _estado(db)).en_linea:
        raise HTTPException(503, "SAP fuera de línea")
    existente = await db.scalar(select(SapPago).where(SapPago.referencia == pago.Reference))
    if existente is None:
        existente = SapPago(referencia=pago.Reference, card_code=pago.CardCode, fecha=pago.DocDate,
                            metodo=pago.PaymentMethod, total=Decimal(str(pago.DocTotal)),
                            facturas=[f.model_dump() for f in pago.PaymentInvoices])
        db.add(existente)
        await db.commit()
    else:
        response.status_code = 200
    return {"DocNum": existente.doc_num, "Reference": existente.referencia}


@app.get("/b1s/v1/Orders")
async def ordenes(db: Db):
    if not (await _estado(db)).en_linea:
        raise HTTPException(503, "SAP fuera de línea")
    return [_salida(o) for o in await db.scalars(select(SapOrden).order_by(SapOrden.doc_num.desc()))]


@app.get("/salud", include_in_schema=False)
async def salud():
    return {"ok": True}


# Las pantallas (SIM-SAP-01 a 08) van al final: usan rutas que no chocan con la Service Layer.
from lcdc_api.sap_pantallas import router as pantallas  # noqa: E402

app.include_router(pantallas)
