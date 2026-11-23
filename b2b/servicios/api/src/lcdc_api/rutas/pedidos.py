from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select

from lcdc_api import esquemas, pedidos
from lcdc_api.auth import LCDC, TIENDA, Db, UsuarioLcdc, UsuarioTienda, con_rol
from lcdc_api.exportar import csv_respuesta
from lcdc_api.modelos import LineaCarrito, Pedido, PedidoLinea, Usuario

router = APIRouter(prefix="/v1", tags=["pedidos"])


class NuevoPedido(BaseModel):
    canal: esquemas.Canal = "app"
    nota: str | None = None
    entrega: Literal["ruta", "retiro"] = "ruta"
    forma_pago: Literal["credito", "contado"] = "credito"
    orden_compra: str | None = Field(default=None, max_length=40)


class LineaAprobada(BaseModel):
    codigo: str
    cantidad: int = Field(ge=0)


class CambioEstado(BaseModel):
    estado: esquemas.EstadoPedido
    motivo: str | None = None
    lineas: list[LineaAprobada] | None = None  # aprobar en parte: lo que sí se aprueba de cada línea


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
    p = await pedidos.crear(db, u, datos.canal, [(x.codigo, x.cantidad) for x in carrito], datos.nota,
                            entrega=datos.entrega, forma_pago=datos.forma_pago, orden_compra=datos.orden_compra)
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
async def bandeja(_: UsuarioLcdc, db: Db, response: Response, canal: esquemas.Canal | None = None,
                  estado: esquemas.EstadoPedido | None = None, fuera_de_horario: bool | None = None,
                  tienda: str | None = None, por_confirmar: bool | None = None,
                  pagina: Annotated[int, Query(ge=1)] = 1, por_pagina: Annotated[int, Query(ge=1, le=200)] = 50,
                  formato: Literal["json", "csv"] = "json"):
    """El total sin paginar va en el encabezado X-Total. Con formato=csv, todo sin paginar, para Excel."""
    stmt = select(Pedido).order_by(Pedido.recibido.desc())
    if tienda:
        stmt = stmt.where(Pedido.tienda_id == tienda)
    if por_confirmar is not None:
        con = select(PedidoLinea.pedido).where(PedidoLinea.por_confirmar).scalar_subquery()
        stmt = stmt.where(Pedido.numero.in_(con) if por_confirmar else Pedido.numero.not_in(con))
    if canal:
        stmt = stmt.where(Pedido.canal == canal)
    if estado:
        stmt = stmt.where(Pedido.estado == estado)
    if fuera_de_horario is not None:
        stmt = stmt.where(Pedido.fuera_de_horario == fuera_de_horario)
    if formato == "csv":
        todos = await pedidos.a_esquemas(db, list(await db.scalars(stmt)))
        return csv_respuesta("pedidos", ["Pedido", "Recibido", "Tienda", "Canal", "Estado", "Fuera de horario",
                                         "Líneas", "Total", "SAP", "Factura"],
                             [[p.id, p.recibido.strftime("%d/%m/%Y %H:%M"), p.tienda, p.canal, p.estado,
                               "sí" if p.fuera_de_horario else "no", len(p.lineas), f"{p.total:.2f}", p.sap_estado,
                               p.factura] for p in todos])
    response.headers["X-Total"] = str(await db.scalar(select(func.count()).select_from(stmt.subquery())))
    pagina_stmt = stmt.offset((pagina - 1) * por_pagina).limit(por_pagina)
    return await pedidos.a_esquemas(db, list(await db.scalars(pagina_stmt)))


@router.post("/bo/pedidos/{id}/estado", response_model=esquemas.Pedido, tags=["backoffice"])
async def cambiar_estado(id: str, datos: CambioEstado, u: UsuarioLcdc, db: Db):
    p = await _uno(db, id)
    cantidades = {x.codigo: x.cantidad for x in datos.lineas} if datos.lineas else None
    await pedidos.cambiar_estado(db, p, datos.estado, u.rol, datos.motivo, cantidades)
    await db.commit()
    if datos.estado == "aprobado":
        await pedidos.procesar_cola(solo=p.numero)
        await db.refresh(p)
    return (await pedidos.a_esquemas(db, [p]))[0]
