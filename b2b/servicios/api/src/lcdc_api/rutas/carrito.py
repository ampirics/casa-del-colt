from decimal import Decimal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import demanda, esquemas
from lcdc_api.auth import Db, UsuarioTienda
from lcdc_api.credito import disponible
from lcdc_api.modelos import LineaCarrito, Regla, Tienda, Usuario
from lcdc_api.pedidos import impuestos
from lcdc_api.piezas import por_codigo, precio, resumen

router = APIRouter(prefix="/v1", tags=["carrito"])


class Cantidad(BaseModel):
    cantidad: int = Field(ge=1)


class LineaRapida(BaseModel):
    codigo: str
    cantidad: int = Field(ge=1)


class PedidoRapido(BaseModel):
    lineas: list[LineaRapida] = []


async def armar(db: AsyncSession, u: Usuario) -> esquemas.Carrito:
    filas = (await db.scalars(select(LineaCarrito).where(LineaCarrito.usuario == u.usuario)
                              .order_by(LineaCarrito.codigo))).all()
    piezas = await por_codigo(db, [f.codigo for f in filas])
    lineas, subtotal = [], Decimal(0)
    for f in filas:
        p, stock = piezas[f.codigo]
        monto = precio(p) * f.cantidad
        subtotal += monto
        lineas.append(esquemas.LineaCarrito(pieza=resumen(p, stock), cantidad=f.cantidad,
                                            subtotal=monto, por_confirmar=f.cantidad > stock))
    itbis, total = impuestos(subtotal)
    t = await db.get(Tienda, u.tienda_id)
    # Una tienda sin plazo paga antes del despacho: no tiene crédito que pasar.
    pasa = max(Decimal(0), total - await disponible(db, t)) if t.plazo_dias else Decimal(0)
    return esquemas.Carrito(lineas=lineas, subtotal=subtotal, itbis=itbis, total=total,
                            pasa_del_disponible_por=pasa)


@router.get("/carrito", response_model=esquemas.Carrito)
async def ver(u: UsuarioTienda, db: Db):
    return await armar(db, u)


@router.put("/carrito/lineas/{codigo}", response_model=esquemas.Carrito)
async def poner(codigo: str, datos: Cantidad, u: UsuarioTienda, db: Db):
    encontrada = (await por_codigo(db, [codigo])).get(codigo)
    if encontrada is None:
        raise HTTPException(404, "No existe")
    regla = await db.get(Regla, "piezas_sin_existencia")
    if regla.valor == "no_permitir" and datos.cantidad > encontrada[1]:
        raise HTTPException(409, f"Solo hay {encontrada[1]} en existencia")
    linea = await db.get(LineaCarrito, (u.usuario, codigo))
    if linea:
        linea.cantidad = datos.cantidad
    else:
        db.add(LineaCarrito(usuario=u.usuario, codigo=codigo, cantidad=datos.cantidad))
    await db.commit()
    return await armar(db, u)


@router.delete("/carrito/lineas/{codigo}", response_model=esquemas.Carrito)
async def quitar(codigo: str, u: UsuarioTienda, db: Db):
    await db.execute(delete(LineaCarrito).where(LineaCarrito.usuario == u.usuario,
                                                LineaCarrito.codigo == codigo))
    await db.commit()
    return await armar(db, u)


@router.post("/pedidos/rapido/validar", response_model=list[esquemas.LineaValidada],
             response_model_exclude_unset=True, tags=["pedidos"])
async def validar(datos: PedidoRapido, u: UsuarioTienda, db: Db):
    piezas = await por_codigo(db, [linea.codigo.strip().upper() for linea in datos.lineas])
    salida = []
    for linea in datos.lineas:
        encontrada = piezas.get(linea.codigo.strip().upper())
        if encontrada is None:
            salida.append(esquemas.LineaValidada(codigo=linea.codigo, cantidad=linea.cantidad,
                                                 resultado="no_existe"))
            demanda.registrar(db, u.tienda_id, f"Código {linea.codigo.strip()}")
            continue
        p, stock = encontrada
        salida.append(esquemas.LineaValidada(
            codigo=p.codigo, cantidad=linea.cantidad, pieza=resumen(p, stock),
            resultado="encontrado" if stock >= linea.cantidad else "sin_existencia",
        ))
    await db.commit()
    return salida
