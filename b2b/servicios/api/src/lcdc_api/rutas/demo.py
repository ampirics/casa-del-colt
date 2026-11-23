"""Consola de la demo. La usa la cuenta de Ampirics para contar la historia en orden."""

from datetime import datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select

from lcdc_api import adaptadores, estado_de_cuenta, facturacion, pedidos, reloj
from lcdc_api.auth import Db, con_rol
from lcdc_api.modelos import Devolucion, Factura, Pedido, PedidoLinea, Pieza, Tienda, Usuario
from lcdc_api.piezas import con_stock, total_stock
from lcdc_api.semilla import sembrar

router = APIRouter(prefix="/v1/demo", tags=["demo"])
Admin = Annotated[Usuario, Depends(con_rol("ampirics-admin"))]


class Accion(BaseModel):
    accion: Literal["tumbar_sap", "restaurar_sap", "pedido_nocturno", "adelantar_reloj",
                    "generar_factura", "emitir_nota_credito", "reiniciar_datos",
                    "reintentar_cola", "pausar_cola", "reanudar_cola", "enviar_estado_de_cuenta"]
    tienda: str | None = None
    pedido: str | None = None  # generar_factura de ese pedido
    devolucion: str | None = None  # emitir_nota_credito de esa devolución
    minutos: int = Field(default=24 * 60, ge=1, le=120 * 24 * 60)  # adelantar_reloj


class Resultado(BaseModel):
    ok: bool
    mensaje: str


async def _pedido_nocturno(db: Db, tienda: str) -> str:
    """Un pedido por WhatsApp a las 11:42 de anoche, con tres piezas que hay en existencia."""
    u = await db.scalar(select(Usuario).where(Usuario.tienda_id == tienda, Usuario.rol == "tienda-dueno"))
    if u is None:
        return ""
    piezas = (await db.execute(con_stock().where(total_stock > 10).order_by(Pieza.codigo).limit(3))).all()
    anoche = datetime.combine(pedidos.ahora().date() - timedelta(days=1), time(23, 42), pedidos.TZ)
    p = await pedidos.crear(db, u, "whatsapp", [(x.codigo, 2) for x, _ in piezas],
                            "Pedido de anoche por WhatsApp", anoche)
    await db.commit()
    await pedidos.procesar_cola(solo=p.numero)
    return p.id


async def _generar_factura(db: Db, tienda: str, id_pedido: str | None) -> Resultado:
    """SAP factura ese pedido, o el más viejo de la tienda que ya entró y no se ha facturado."""
    filtro = [Pedido.orden_sap.is_not(None), Pedido.factura.is_(None), Pedido.estado != "rechazado"]
    if id_pedido:
        numero = pedidos.numero_de(id_pedido)
        filtro.append(Pedido.numero == (numero or 0))
    else:
        filtro.append(Pedido.tienda_id == tienda)
    p = await db.scalar(select(Pedido).where(*filtro).order_by(Pedido.recibido).limit(1))
    if p is None:
        return Resultado(ok=False, mensaje="Esa tienda no tiene pedidos en SAP por facturar")
    f = await facturacion.facturar_pedido(db, p)
    await db.commit()
    await facturacion.avisar(db, f)
    return Resultado(ok=True, mensaje=f"Factura {f.numero} por RD$ {f.monto:,.2f} del pedido {p.id}")


async def _nota_de_credito(db: Db, tienda: str, id_devolucion: str | None) -> Resultado:
    """Por una devolución abierta (esa o la más vieja de la tienda); si no hay, devuelve una unidad de la
    primera línea de la última factura de un pedido que tenga saldo."""
    filtro = [Devolucion.estado.in_(("recibida", "en_revision"))]
    if id_devolucion:
        numero = int(id_devolucion.removeprefix("D-")) if id_devolucion[2:].isdigit() else 0
        filtro.append(Devolucion.numero == numero)
    else:
        filtro.append(Devolucion.tienda_id == tienda)
    d = await db.scalar(select(Devolucion).where(*filtro).order_by(Devolucion.creada).limit(1))
    if d is not None:
        nc = await facturacion.nota_por_devolucion(db, d)
        await db.commit()
        await facturacion.avisar(db, nc)
        return Resultado(ok=True, mensaje=f"Nota de crédito {nc.numero} por RD$ {nc.monto:,.2f} "
                                          f"por la devolución {d.id} ({d.cantidad} x {d.codigo})")
    if id_devolucion:
        return Resultado(ok=False, mensaje="Esa devolución no existe o ya se resolvió")
    f = await db.scalar(select(Factura).where(
        Factura.tienda_id == tienda, Factura.tipo == "factura", Factura.pedido.is_not(None), Factura.saldo > 0,
    ).order_by(Factura.fecha.desc(), Factura.numero.desc()).limit(1))
    if f is None:
        return Resultado(ok=False, mensaje="Primero genera una factura de un pedido de esa tienda")
    linea = await db.scalar(select(PedidoLinea).where(PedidoLinea.pedido == f.pedido)
                            .order_by(PedidoLinea.codigo).limit(1))
    _, monto = pedidos.impuestos(linea.precio)
    nc = await facturacion.nota_de_credito(db, f, min(monto, f.saldo))
    await db.commit()
    await facturacion.avisar(db, nc)
    return Resultado(ok=True, mensaje=f"Nota de crédito {nc.numero} por RD$ {nc.monto:,.2f} "
                                      f"(1 x {linea.codigo}) aplicada a {f.numero}")


@router.post("/acciones", response_model=Resultado)
async def accion(datos: Accion, _: Admin, db: Db):
    match datos.accion:
        case "tumbar_sap":
            await adaptadores.poner_sap_en_linea(False)
            return Resultado(ok=True, mensaje="SAP simulado fuera de línea")
        case "restaurar_sap":
            await adaptadores.poner_sap_en_linea(True)
            enviados = await pedidos.reintentar_ya()
            mensaje = f"SAP simulado en línea; entraron {enviados} pedidos de la cola"
            return Resultado(ok=True, mensaje=mensaje)
        case "pedido_nocturno":
            try:
                id_ = await _pedido_nocturno(db, datos.tienda or "rap")
            except pedidos.ErrorPedido as e:
                return Resultado(ok=False, mensaje=e.mensaje)
            if not id_:
                return Resultado(ok=False, mensaje="Esa tienda no tiene dueño en las cuentas de demo")
            return Resultado(ok=True, mensaje=f"Pedido {id_} recibido anoche por WhatsApp")
        case "generar_factura":
            return await _generar_factura(db, datos.tienda or "rap", datos.pedido)
        case "emitir_nota_credito":
            return await _nota_de_credito(db, datos.tienda or "rap", datos.devolucion)
        case "adelantar_reloj":
            await reloj.adelantar(db, datos.minutos)
            await db.commit()
            return Resultado(ok=True, mensaje=f"Reloj de la demo: {reloj.ahora():%d/%m/%Y %I:%M %p}")
        case "reintentar_cola":
            enviados = await pedidos.reintentar_ya()
            return Resultado(ok=True, mensaje=f"Entraron {enviados} pedidos de la cola")
        case "pausar_cola" | "reanudar_cola":
            (await reloj.estado(db)).cola_pausada = datos.accion == "pausar_cola"
            await db.commit()
            enviados = 0 if datos.accion == "pausar_cola" else await pedidos.reintentar_ya()
            return Resultado(ok=True, mensaje="Cola de SAP en pausa" if datos.accion == "pausar_cola"
                             else f"Cola de SAP reanudada; entraron {enviados} pedidos")
        case "enviar_estado_de_cuenta":
            t = await db.get(Tienda, datos.tienda or "rap")
            if t is None or not await estado_de_cuenta.enviar(db, t):
                return Resultado(ok=False, mensaje="Esa tienda no tiene dueño a quien mandarle el correo")
            return Resultado(ok=True, mensaje=f"Estado de cuenta del mes enviado a {t.nombre}")
        case "reiniciar_datos":
            await sembrar(db, reiniciar=True)
            return Resultado(ok=True, mensaje="Datos de la demo reiniciados")
