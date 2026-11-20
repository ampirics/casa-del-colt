"""Pedidos: creación con reglas de crédito, estados, y la cola que los pasa a SAP como orden de venta."""

import asyncio
import logging
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import adaptadores, demanda, esquemas, facturacion, modelos, reloj
from lcdc_api.credito import bloqueada, disponible
from lcdc_api.db import sesiones
from lcdc_api.modelos import (
    ColaSap,
    Existencia,
    Factura,
    IntegracionEvento,
    Pedido,
    PedidoEvento,
    PedidoLinea,
    Regla,
    Tienda,
    Usuario,
)
from lcdc_api.piezas import por_codigo, resumen

log = logging.getLogger(__name__)
TZ = modelos.TZ
ITBIS = Decimal("0.18")
CENTAVO = Decimal("0.01")
# shortcut: horario fijo de lunes a sábado; pasa a Configuración cuando exista la pantalla de horarios.
ABRE, CIERRA = 8, 18
ALMACEN_DESPACHO = "Duarte"  # regla "despacho": consolidado en la Duarte


class ErrorPedido(Exception):
    def __init__(self, status: int, mensaje: str):
        super().__init__(mensaje)
        self.status, self.mensaje = status, mensaje


def ahora() -> datetime:
    return reloj.ahora()


def es_fuera_de_horario(momento: datetime) -> bool:
    local = momento.astimezone(TZ)
    return local.weekday() == 6 or not ABRE <= local.hour < CIERRA


def impuestos(subtotal: Decimal) -> tuple[Decimal, Decimal]:
    itbis = (subtotal * ITBIS).quantize(CENTAVO)
    return itbis, subtotal + itbis


async def _regla(db: AsyncSession, clave: str) -> str:
    return (await db.get(Regla, clave)).valor


async def _mover_existencia(db: AsyncSession, codigo: str, cantidad: int) -> None:
    """Resta (cantidad > 0) primero de la Duarte; devuelve (cantidad < 0) a la Duarte."""
    filas = (await db.scalars(select(Existencia).where(Existencia.codigo == codigo)
                              .order_by(Existencia.almacen != ALMACEN_DESPACHO, Existencia.almacen))).all()
    if cantidad < 0:
        filas[0].cantidad -= cantidad
        return
    for f in filas:
        tomado = min(f.cantidad, cantidad)
        f.cantidad -= tomado
        cantidad -= tomado


def _evento(db: AsyncSession, p: Pedido, estado: str, fecha: datetime) -> None:
    p.estado = estado
    db.add(PedidoEvento(pedido=p.numero, estado=estado, fecha=fecha))


async def crear(db: AsyncSession, u: Usuario, canal: str, items: list[tuple[str, int]],
                nota: str | None = None, recibido: datetime | None = None) -> Pedido:
    """Crea el pedido sin hacer commit. items: (código, cantidad)."""
    if await _regla(db, f"canal_{canal}") != "on":
        raise ErrorPedido(409, f"El canal {canal} está apagado")
    if not items:
        raise ErrorPedido(409, "El carrito está vacío")
    piezas = await por_codigo(db, [c for c, _ in items])
    if faltan := [c for c, _ in items if c not in piezas]:
        raise ErrorPedido(404, f"No existen: {', '.join(faltan)}")

    t = await db.get(Tienda, u.tienda_id)
    subtotal = sum((piezas[c][0].precio * n for c, n in items), Decimal(0))
    itbis, total = impuestos(subtotal)
    estado = "recibido"
    if t.plazo_dias:  # sin plazo paga antes del despacho: no hay crédito que revisar
        if await bloqueada(db, t):
            raise ErrorPedido(423, "Tienda bloqueada por facturas vencidas; paga para desbloquearla")
        if total > await disponible(db, t):
            if await _regla(db, "pedido_sobre_limite") == "bloquear":
                raise ErrorPedido(409, "El pedido pasa del crédito disponible")
            estado = "en_espera_de_credito"

    recibido = recibido or ahora()
    p = Pedido(tienda_id=t.id, usuario=u.usuario, canal=canal, estado=estado, recibido=recibido,
               fuera_de_horario=es_fuera_de_horario(recibido), almacen=ALMACEN_DESPACHO, nota=nota,
               subtotal=subtotal, itbis=itbis, total=total)
    db.add(p)
    await db.flush()
    for codigo, cantidad in items:
        pieza, stock = piezas[codigo]
        db.add(PedidoLinea(pedido=p.numero, codigo=codigo, cantidad=cantidad, precio=pieza.precio,
                           por_confirmar=cantidad > stock))
        if cantidad > stock:
            demanda.registrar(db, t.id, pieza.nombre, codigo, en_catalogo=True)
        await _mover_existencia(db, codigo, cantidad)
    _evento(db, p, estado, recibido)
    if estado == "recibido":
        db.add(ColaSap(pedido=p.numero, siguiente=recibido))
    return p


# Cambios que se hacen desde el backoffice: estado actual -> {nuevo: roles que pueden}.
CREDITO = {"lcdc-credito", "lcdc-gerencia", "ampirics-admin"}
ALMACEN = {"lcdc-almacen", "lcdc-gerencia", "ampirics-admin"}
TRANSICIONES = {
    "en_espera_de_credito": {"aprobado": CREDITO, "rechazado": CREDITO},
    "recibido": {"rechazado": CREDITO | {"lcdc-ventas"}},
    "aprobado": {"en_preparacion": ALMACEN},
    "en_preparacion": {"despachado": ALMACEN},
    "despachado": {"entregado": ALMACEN},
}


async def cambiar_estado(db: AsyncSession, p: Pedido, nuevo: str, rol: str, motivo: str | None) -> None:
    permitidos = TRANSICIONES.get(p.estado, {})
    if nuevo not in permitidos:
        raise ErrorPedido(409, f"Un pedido {p.estado} no puede pasar a {nuevo}")
    if rol not in permitidos[nuevo]:
        raise ErrorPedido(403, "Tu rol no puede hacer este cambio")
    if nuevo == "en_preparacion" and p.orden_sap is None:
        raise ErrorPedido(409, "El pedido todavía no entró a SAP")
    if nuevo == "despachado" and not (await db.get(Tienda, p.tienda_id)).plazo_dias:
        factura = await db.get(Factura, p.factura) if p.factura else None
        if factura is None or factura.saldo > 0:
            raise ErrorPedido(409, "Falta el pago: esta tienda paga antes del despacho")
    momento = ahora()
    if nuevo == "rechazado":
        p.motivo = motivo
        for linea in await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero)):
            await _mover_existencia(db, linea.codigo, -linea.cantidad)
        await db.execute(delete(ColaSap).where(ColaSap.pedido == p.numero))
    if p.estado == "en_espera_de_credito" and nuevo == "aprobado":
        db.add(ColaSap(pedido=p.numero, siguiente=momento))
    _evento(db, p, nuevo, momento)


def numero_de(id_pedido: str) -> int | None:
    try:
        return int(id_pedido.rsplit("-", 1)[-1])
    except ValueError:
        return None


async def a_esquemas(db: AsyncSession, pedidos: list[Pedido]) -> list[esquemas.Pedido]:
    numeros = [p.numero for p in pedidos]
    if not numeros:
        return []
    lineas = (await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido.in_(numeros))
                               .order_by(PedidoLinea.codigo))).all()
    piezas = await por_codigo(db, list({linea.codigo for linea in lineas}))
    eventos = (await db.scalars(select(PedidoEvento).where(PedidoEvento.pedido.in_(numeros))
                                .order_by(PedidoEvento.fecha, PedidoEvento.id))).all()
    en_cola = set((await db.scalars(select(ColaSap.pedido).where(ColaSap.pedido.in_(numeros)))).all())
    tiendas = dict((await db.execute(select(Tienda.id, Tienda.nombre))).all())

    salida = []
    for p in pedidos:
        mis_lineas = []
        for linea in (x for x in lineas if x.pedido == p.numero):
            pieza, stock = piezas[linea.codigo]
            mis_lineas.append(esquemas.LineaCarrito(
                pieza=resumen(pieza, stock).model_copy(update={"precio": float(linea.precio)}),
                cantidad=linea.cantidad, subtotal=linea.precio * linea.cantidad,
                por_confirmar=linea.por_confirmar,
            ))
        salida.append(esquemas.Pedido(
            id=p.id, tienda=tiendas[p.tienda_id], canal=p.canal, estado=p.estado,
            recibido=p.recibido.astimezone(TZ),
            fuera_de_horario=p.fuera_de_horario, almacen=p.almacen, lineas=mis_lineas, total=p.total,
            orden_sap=p.orden_sap, en_cola=p.numero in en_cola, factura=p.factura,
            historial=[esquemas.EventoPedido(estado=e.estado, fecha=e.fecha.astimezone(TZ))
                       for e in eventos if e.pedido == p.numero],
        ))
    return salida


# --- Cola de SAP -------------------------------------------------------------------------------

async def _enviar(db: AsyncSession, fila: ColaSap) -> bool:
    p = await db.get(Pedido, fila.pedido)
    lineas = await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero))
    orden = {
        "CardCode": p.tienda_id, "NumAtCard": p.id, "DocDate": p.recibido.isoformat(), "Comments": p.nota,
        "DocumentLines": [{"ItemCode": x.codigo, "Quantity": x.cantidad, "UnitPrice": float(x.precio),
                           "WarehouseCode": p.almacen} for x in lineas],
    }
    momento = ahora()
    try:
        numero = await adaptadores.crear_orden_de_venta(orden)
    except adaptadores.SapNoDisponible as e:
        fila.intentos += 1
        fila.ultimo_error = str(e)
        fila.siguiente = momento + timedelta(seconds=min(60, 2**fila.intentos))
        db.add(IntegracionEvento(pedido=p.numero, fecha=momento, resultado="error", detalle=str(e)))
        await db.commit()
        return False
    p.orden_sap = numero
    if p.estado == "recibido":
        _evento(db, p, "aprobado", momento)
    await db.delete(fila)
    db.add(IntegracionEvento(pedido=p.numero, fecha=momento, resultado="ok",
                             detalle=f"Orden de venta {numero}"))
    # Tienda sin crédito: SAP factura de contado al recibir la orden, y paga antes del despacho.
    factura = None
    if not (await db.get(Tienda, p.tienda_id)).plazo_dias and p.factura is None:
        factura = await facturacion.facturar_pedido(db, p)
    await db.commit()
    if factura:
        await facturacion.avisar(db, factura)
    return True


async def procesar_cola(solo: int | None = None, limite: int = 20) -> int:
    """Envía lo que toca de la cola, un pedido por transacción. Devuelve cuántos entraron a SAP."""
    async with sesiones()() as db:
        if (await reloj.estado(db)).cola_pausada:
            await db.commit()
            return 0
    enviados = 0
    for _ in range(1 if solo else limite):
        async with sesiones()() as db:
            stmt = select(ColaSap).with_for_update(skip_locked=True).limit(1)
            stmt = stmt.where(ColaSap.pedido == solo) if solo else \
                stmt.where(ColaSap.siguiente <= ahora()).order_by(ColaSap.siguiente)
            fila = await db.scalar(stmt)
            if fila is None:
                break
            enviados += await _enviar(db, fila)
    return enviados


async def reintentar_ya() -> int:
    async with sesiones()() as db:
        await db.execute(update(ColaSap).values(siguiente=ahora()))
        await db.commit()
    return await procesar_cola()


async def trabajar() -> None:
    while True:
        try:
            await procesar_cola()
        except Exception:
            log.exception("Falló una vuelta de la cola de SAP")
        await asyncio.sleep(2)
