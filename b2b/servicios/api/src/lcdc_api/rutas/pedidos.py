from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import delete, select

from lcdc_api import esquemas, pedidos
from lcdc_api.auth import LCDC, TIENDA, Db, UsuarioLcdc, UsuarioTienda, con_rol
from lcdc_api.modelos import LineaCarrito, Pedido, Usuario

router = APIRouter(prefix="/v1", tags=["pedidos"])


class NuevoPedido(BaseModel):
    canal: esquemas.Canal = "app"
    nota: str | None = None


class CambioEstado(BaseModel):
    estado: esquemas.EstadoPedido
    motivo: str | None = None


async def _uno(db: Db, id: str) -> Pedido:
    numero = pedidos.numero_de(id)
    p = await db.get(Pedido, numero) if numero else None
    if p is None or p.id != id:
        raise HTTPException(404, "No existe ese pedido")
    return p


@router.get("/pedidos", response_model=list[esquemas.Pedido])
async def de_mi_tienda(u: UsuarioTienda, db: Db, estado: esquemas.EstadoPedido | None = None):
    stmt = select(Pedido).where(Pedido.tienda_id == u.tienda_id).order_by(Pedido.recibido.desc())
    if estado:
        stmt = stmt.where(Pedido.estado == estado)
    return await pedidos.a_esquemas(db, list(await db.scalars(stmt)))


@router.post("/pedidos", response_model=esquemas.Pedido, status_code=201)
async def enviar_carrito(u: UsuarioTienda, db: Db, datos: NuevoPedido | None = None):
    datos = datos or NuevoPedido()
    carrito = (await db.scalars(select(LineaCarrito).where(LineaCarrito.usuario == u.usuario))).all()
    p = await pedidos.crear(db, u, datos.canal, [(x.codigo, x.cantidad) for x in carrito], datos.nota)
    await db.execute(delete(LineaCarrito).where(LineaCarrito.usuario == u.usuario))
    await db.commit()
    # Primer intento ya; si SAP no responde, queda en la cola y el cliente lo ve "recibido".
    await pedidos.procesar_cola(solo=p.numero)
    await db.refresh(p)
    return (await pedidos.a_esquemas(db, [p]))[0]


@router.get("/pedidos/{id}", response_model=esquemas.Pedido)
async def detalle(id: str, db: Db, u: Annotated[Usuario, Depends(con_rol(*TIENDA, *LCDC))]):
    p = await _uno(db, id)
    if u.tienda_id and p.tienda_id != u.tienda_id:
        raise HTTPException(404, "No existe ese pedido")
    return (await pedidos.a_esquemas(db, [p]))[0]


@router.get("/bo/pedidos", response_model=list[esquemas.Pedido], tags=["backoffice"])
async def bandeja(_: UsuarioLcdc, db: Db, canal: esquemas.Canal | None = None,
                  estado: esquemas.EstadoPedido | None = None, fuera_de_horario: bool | None = None):
    stmt = select(Pedido).order_by(Pedido.recibido.desc())
    if canal:
        stmt = stmt.where(Pedido.canal == canal)
    if estado:
        stmt = stmt.where(Pedido.estado == estado)
    if fuera_de_horario is not None:
        stmt = stmt.where(Pedido.fuera_de_horario == fuera_de_horario)
    return await pedidos.a_esquemas(db, list(await db.scalars(stmt)))


@router.post("/bo/pedidos/{id}/estado", response_model=esquemas.Pedido, tags=["backoffice"])
async def cambiar_estado(id: str, datos: CambioEstado, u: UsuarioLcdc, db: Db):
    p = await _uno(db, id)
    await pedidos.cambiar_estado(db, p, datos.estado, u.rol, datos.motivo)
    await db.commit()
    if datos.estado == "aprobado":
        await pedidos.procesar_cola(solo=p.numero)
        await db.refresh(p)
    return (await pedidos.a_esquemas(db, [p]))[0]
