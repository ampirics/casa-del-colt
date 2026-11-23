"""Pedidos: creación con reglas de crédito, estados, y la cola que los pasa a SAP como orden de venta."""

import asyncio
import logging
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import adaptadores, demanda, esquemas, eventos, facturacion, modelos, notificaciones, reloj
from lcdc_api import piezas as piezas_mod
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
HORARIO_INICIAL = {"dias": [0, 1, 2, 3, 4, 5], "abre": 8, "cierra": 18}  # lunes a sábado, 8:00 a 18:00
# El horario vigente. Lo cambia gerencia en Configuración (PUT /v1/bo/config/horario); la API lo carga al arrancar.
_horario = dict(HORARIO_INICIAL)
ALMACEN_DESPACHO = "Duarte"  # regla "despacho": consolidado en la Duarte
VENDEDOR_DE_PLANTA = "1"


def fijar_horario(horario: dict) -> None:
    _horario.clear()
    _horario.update(horario)


def horario() -> dict:
    return dict(_horario)


class ErrorPedido(Exception):
    def __init__(self, status: int, mensaje: str):
        super().__init__(mensaje)
        self.status, self.mensaje = status, mensaje


def ahora() -> datetime:
    return reloj.ahora()


def es_fuera_de_horario(momento: datetime) -> bool:
    local = momento.astimezone(TZ)
    return local.weekday() not in _horario["dias"] or not _horario["abre"] <= local.hour < _horario["cierra"]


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
                nota: str | None = None, recibido: datetime | None = None, entrega: str = "ruta",
                forma_pago: str = "credito", orden_compra: str | None = None) -> Pedido:
    """Crea el pedido sin hacer commit. items: (código, cantidad). Con forma_pago contado, o en una tienda sin
    crédito, no se revisa crédito: SAP lo factura al recibirlo y se paga antes del despacho."""
    if await _regla(db, f"canal_{canal}") != "on":
        raise ErrorPedido(409, f"El canal {canal} está apagado")
    if not items:
        raise ErrorPedido(409, "El carrito está vacío")
    piezas = await por_codigo(db, [c for c, _ in items])
    if faltan := [c for c, _ in items if c not in piezas]:
        raise ErrorPedido(404, f"No existen: {', '.join(faltan)}")

    t = await db.get(Tienda, u.tienda_id)
    piezas_mod.fijar_lista(await piezas_mod.factor_de(db, t))
    subtotal = sum((piezas_mod.precio(piezas[c][0]) * n for c, n in items), Decimal(0))
    itbis, total = impuestos(subtotal)
    estado = "recibido"
    contado = forma_pago == "contado" or not t.plazo_dias
    if not contado:
        if await bloqueada(db, t):
            raise ErrorPedido(423, "Tienda bloqueada por facturas vencidas; paga para desbloquearla")
        if total > await disponible(db, t):
            if await _regla(db, "pedido_sobre_limite") == "bloquear":
                raise ErrorPedido(409, "El pedido pasa del crédito disponible")
            estado = "en_espera_de_credito"

    recibido = recibido or ahora()
    # Regla "pedido que se lleva todo el stock": queda como borrador hasta que gerencia lo apruebe.
    todo = [c for c, n in items if 0 < piezas[c][1] <= n]
    requiere_gerente = bool(todo) and await _regla(db, "pedido_todo_el_stock") == "requiere_aprobacion"
    p = Pedido(tienda_id=t.id, usuario=u.usuario, canal=canal, estado=estado, recibido=recibido,
               fuera_de_horario=es_fuera_de_horario(recibido), almacen=ALMACEN_DESPACHO, nota=nota,
               subtotal=subtotal, itbis=itbis, total=total, entrega=entrega,
               forma_pago="contado" if contado else "credito", orden_compra=orden_compra,
               requiere_gerente=requiere_gerente)
    db.add(p)
    await db.flush()
    for codigo, cantidad in items:
        pieza, stock = piezas[codigo]
        db.add(PedidoLinea(pedido=p.numero, codigo=codigo, cantidad=cantidad, precio=piezas_mod.precio(pieza),
                           por_confirmar=cantidad > stock))
        if cantidad > stock:
            demanda.registrar(db, t.id, pieza.nombre, codigo, en_catalogo=True)
        await _mover_existencia(db, codigo, cantidad)
    _evento(db, p, estado, recibido)
    if estado == "recibido" and not requiere_gerente:
        db.add(ColaSap(pedido=p.numero, siguiente=recibido))
    if requiere_gerente:
        notificaciones.avisar(db, t.id, "espera_aprobacion", f"{p.id} espera aprobación",
                              "Se lleva toda la existencia de una pieza; gerencia lo revisa.", ("pedido", p.id))
        eventos.registrar(db, "credito", f"{p.id} se lleva todo el stock de {', '.join(todo)}: espera a gerencia",
                          destacado=True)
    hora = " fuera de horario" if p.fuera_de_horario else ""
    eventos.registrar(db, "pedido", f"{t.nombre} envió {p.id} por {canal}{hora} · RD$ {total:,.2f}",
                      destacado=p.fuera_de_horario)
    if estado == "en_espera_de_credito":
        notificaciones.avisar(db, t.id, "espera_credito", f"{p.id} espera aprobación de crédito",
                              f"El pedido pasa de tu disponible por {total - await disponible(db, t):,.2f}. "
                              "Crédito lo revisa y te avisamos.", ("pedido", p.id))
        eventos.registrar(db, "credito", f"{p.id} pasa del disponible de {t.nombre}: espera aprobación de crédito",
                          destacado=True)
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


async def _aprobar_en_parte(db: AsyncSession, p: Pedido, cantidades: dict[str, int]) -> None:
    """Crédito aprueba solo una parte: baja cantidades (0 quita la línea), devuelve la existencia y recalcula."""
    lineas = list(await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero)))
    if desconocidas := set(cantidades) - {x.codigo for x in lineas}:
        raise ErrorPedido(422, f"Esas piezas no están en el pedido: {', '.join(sorted(desconocidas))}")
    subtotal = Decimal(0)
    for linea in lineas:
        nueva = cantidades.get(linea.codigo, linea.cantidad)
        if not 0 <= nueva <= linea.cantidad:
            raise ErrorPedido(422, f"{linea.codigo}: solo se puede aprobar entre 0 y {linea.cantidad}")
        if nueva < linea.cantidad:
            await _mover_existencia(db, linea.codigo, nueva - linea.cantidad)
        if nueva == 0:
            await db.delete(linea)
        else:
            linea.cantidad = nueva
            subtotal += linea.precio * nueva
    if subtotal == 0:
        raise ErrorPedido(422, "Para no aprobar nada, recházalo")
    p.subtotal = subtotal
    p.itbis, p.total = impuestos(subtotal)


async def cambiar_estado(db: AsyncSession, p: Pedido, nuevo: str, rol: str, motivo: str | None,
                         cantidades: dict[str, int] | None = None) -> None:
    permitidos = dict(TRANSICIONES.get(p.estado, {}))
    if p.requiere_gerente and p.estado == "recibido":
        permitidos["aprobado"] = {"lcdc-gerencia", "ampirics-admin"}
    if nuevo not in permitidos:
        raise ErrorPedido(409, f"Un pedido {p.estado} no puede pasar a {nuevo}")
    if rol not in permitidos[nuevo]:
        raise ErrorPedido(403, "Tu rol no puede hacer este cambio")
    if nuevo == "en_preparacion" and p.orden_sap is None:
        raise ErrorPedido(409, "El pedido todavía no entró a SAP")
    if nuevo == "despachado" and p.forma_pago == "contado":
        factura = await db.get(Factura, p.factura) if p.factura else None
        if factura is None or factura.saldo > 0:
            raise ErrorPedido(409, "Falta el pago: esta tienda paga antes del despacho")
    momento = ahora()
    if nuevo == "rechazado":
        p.motivo = motivo
        for linea in await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero)):
            await _mover_existencia(db, linea.codigo, -linea.cantidad)
        await db.execute(delete(ColaSap).where(ColaSap.pedido == p.numero))
    if cantidades and not (nuevo == "aprobado" and (p.estado == "en_espera_de_credito" or p.requiere_gerente)):
        raise ErrorPedido(409, "Solo se aprueba en parte un pedido que espera aprobación")
    if (p.estado == "en_espera_de_credito" or p.requiere_gerente) and nuevo == "aprobado":
        if cantidades:
            await _aprobar_en_parte(db, p, cantidades)
            motivo = motivo or f"Aprobado en parte · RD$ {p.total:,.2f}"
        p.requiere_gerente = False
        db.add(ColaSap(pedido=p.numero, siguiente=momento))
    tipo = "credito" if nuevo in ("aprobado", "rechazado") else "almacen"
    avisos = {"aprobado": ("credito_aprobado", f"{p.id} aprobado", "Crédito aprobó tu pedido; ya va a SAP."),
              "rechazado": ("pedido_rechazado", f"{p.id} rechazado", motivo or "El Colt rechazó el pedido."),
              "despachado": ("pedido_despachado", f"{p.id} salió de la {p.almacen}", "Va en camino a tu tienda."),
              "entregado": ("pedido_entregado", f"{p.id} entregado", "Recibiste tu pedido.")}
    if nuevo in avisos and not (nuevo == "aprobado" and p.estado != "en_espera_de_credito"):
        notificaciones.avisar(db, p.tienda_id, *avisos[nuevo], ("pedido", p.id))
    eventos.registrar(db, tipo, f"{p.id} pasó a {nuevo.replace('_', ' ')}" + (f": {motivo}" if motivo else ""))
    _evento(db, p, nuevo, momento)


def numero_de(id_pedido: str) -> int | None:
    try:
        return int(id_pedido.rsplit("-", 1)[-1])
    except ValueError:
        return None


def _texto_sap(p: Pedido, intentos: int | None) -> str:
    if intentos is not None:
        return f"En cola · reintento {intentos}" if intentos else "En cola"
    if p.orden_sap:
        return f"OV {p.orden_sap}" + (" · anulada" if p.estado == "rechazado" else "")
    if p.requiere_gerente:
        return "Borrador · se lleva todo el stock"
    return "Borrador · aprobación de crédito" if p.estado == "en_espera_de_credito" else "Sin enviar"


async def a_esquemas(db: AsyncSession, pedidos: list[Pedido]) -> list[esquemas.Pedido]:
    numeros = [p.numero for p in pedidos]
    if not numeros:
        return []
    lineas = (await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido.in_(numeros))
                               .order_by(PedidoLinea.codigo))).all()
    piezas = await por_codigo(db, list({linea.codigo for linea in lineas}))
    eventos = (await db.scalars(select(PedidoEvento).where(PedidoEvento.pedido.in_(numeros))
                                .order_by(PedidoEvento.fecha, PedidoEvento.id))).all()
    en_cola = dict((await db.execute(select(ColaSap.pedido, ColaSap.intentos)
                                     .where(ColaSap.pedido.in_(numeros)))).all())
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
            subtotal=p.subtotal, itbis=p.itbis, por_confirmar=sum(x.por_confirmar for x in mis_lineas),
            sap_estado=_texto_sap(p, en_cola.get(p.numero)), entrega=p.entrega, forma_pago=p.forma_pago,
            orden_compra=p.orden_compra,
            historial=[esquemas.EventoPedido(estado=e.estado, fecha=e.fecha.astimezone(TZ))
                       for e in eventos if e.pedido == p.numero],
        ))
    return salida


# --- Cola de SAP -------------------------------------------------------------------------------

async def _enviar(db: AsyncSession, fila: ColaSap) -> bool:
    p = await db.get(Pedido, fila.pedido)
    lineas = await db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero))
    t = await db.get(Tienda, p.tienda_id)
    # Regla "comisión": al vendedor asignado a la tienda o al vendedor de planta (código 1).
    vendedor = t.vendedor if await _regla(db, "comision") == "vendedor_asignado" else VENDEDOR_DE_PLANTA
    orden = {
        "CardCode": p.tienda_id, "SalesPersonCode": vendedor, "NumAtCard": p.id,
        "DocDate": p.recibido.isoformat(), "Comments": p.nota,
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
        eventos.registrar(db, "sap", f"{p.id} no entró a SAP ({e}); reintento {fila.intentos + 1} en "
                          f"{min(60, 2**fila.intentos)} s", destacado=fila.intentos == 1)
        await db.commit()
        return False
    p.orden_sap = numero
    if p.estado == "recibido":
        _evento(db, p, "aprobado", momento)
    await db.delete(fila)
    db.add(IntegracionEvento(pedido=p.numero, fecha=momento, resultado="ok",
                             detalle=f"Orden de venta {numero}"))
    eventos.registrar(db, "sap", f"{p.id} entró a SAP como orden de venta {numero}"
                      + (f" después de {fila.intentos + 1} intentos" if fila.intentos else ""))
    # Tienda sin crédito: SAP factura de contado al recibir la orden, y paga antes del despacho.
    factura = None
    if p.forma_pago == "contado" and p.factura is None:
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
    from lcdc_api.pagos import enviar_pendientes

    while True:
        try:
            await procesar_cola()
            await enviar_pendientes()
        except Exception:
            log.exception("Falló una vuelta de la cola de SAP")
        await asyncio.sleep(2)
