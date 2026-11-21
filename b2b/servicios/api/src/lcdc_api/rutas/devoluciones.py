from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from lcdc_api import esquemas, eventos, reloj
from lcdc_api.auth import Db, UsuarioTienda
from lcdc_api.modelos import TZ, Devolucion, Factura, PedidoLinea

router = APIRouter(prefix="/v1", tags=["devoluciones"])
ABIERTAS = ("recibida", "en_revision")


class NuevaDevolucion(BaseModel):
    factura: str
    codigo: str
    cantidad: int = Field(ge=1)
    motivo: str = Field(min_length=3)
    foto_url: str | None = None


def a_esquema(d: Devolucion) -> esquemas.Devolucion:
    return esquemas.Devolucion(id=d.id, factura=d.factura, codigo=d.codigo, cantidad=d.cantidad, motivo=d.motivo,
                               estado=d.estado, nota_credito=d.nota_credito, fecha=d.creada.astimezone(TZ),
                               foto_url=d.foto_url)


@router.get("/devoluciones", response_model=list[esquemas.Devolucion])
async def mias(u: UsuarioTienda, db: Db):
    filas = await db.scalars(select(Devolucion).where(Devolucion.tienda_id == u.tienda_id)
                             .order_by(Devolucion.creada.desc()))
    return [a_esquema(d) for d in filas]


@router.post("/devoluciones", response_model=esquemas.Devolucion, status_code=201)
async def solicitar(datos: NuevaDevolucion, u: UsuarioTienda, db: Db):
    """Desde una factura de un pedido: la pieza tiene que estar en la factura y no se devuelve más de lo comprado."""
    f = await db.get(Factura, datos.factura)
    if f is None or f.tienda_id != u.tienda_id or f.tipo != "factura":
        raise HTTPException(404, "No existe esa factura")
    comprado = await db.scalar(select(PedidoLinea.cantidad).where(
        PedidoLinea.pedido == f.pedido, PedidoLinea.codigo == datos.codigo)) if f.pedido else None
    if comprado is None:
        raise HTTPException(422, "Esa pieza no está en la factura")
    ya = await db.scalar(select(func.coalesce(func.sum(Devolucion.cantidad), 0)).where(
        Devolucion.factura == f.numero, Devolucion.codigo == datos.codigo, Devolucion.estado != "rechazada"))
    if datos.cantidad > comprado - ya:
        raise HTTPException(422, f"Puedes devolver hasta {comprado - ya} de esa pieza")
    d = Devolucion(tienda_id=u.tienda_id, usuario=u.usuario, factura=f.numero, codigo=datos.codigo,
                   cantidad=datos.cantidad, motivo=datos.motivo.strip(), foto_url=datos.foto_url,
                   estado="recibida", creada=reloj.ahora())
    db.add(d)
    await db.flush()
    eventos.registrar(db, "devolucion", f"Solicitud de devolución {d.id}: {d.cantidad} x {d.codigo} de {f.numero}")
    await db.commit()
    return a_esquema(d)
