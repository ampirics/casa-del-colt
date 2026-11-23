"""Backoffice de pedidos y SAP: contadores, detalle con crédito, aprobaciones y bitácora (BO-01 a BO-04, BO-14)."""

from datetime import timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from lcdc_api import adaptadores, esquemas, pedidos, reloj
from lcdc_api.auth import Db, UsuarioLcdc
from lcdc_api.credito import usado
from lcdc_api.exportar import csv_respuesta
from lcdc_api.modelos import (
    TZ,
    ColaSap,
    Devolucion,
    Existencia,
    Factura,
    IntegracionEvento,
    Pago,
    Pedido,
    Regla,
    Solicitud,
    Tienda,
    Vendedor,
)

router = APIRouter(prefix="/v1/bo", tags=["backoffice"])


async def _vencidas(db, t: Tienda) -> tuple[int, Decimal]:
    filas = list(await db.scalars(select(Factura.saldo).where(
        Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0, Factura.vence < reloj.hoy())))
    return len(filas), sum(filas, Decimal(0))


async def _alerta(db, t: Tienda) -> str | None:
    """La próxima factura que llega a los días de bloqueo en la semana."""
    dias = (await db.get(Regla, "bloqueo_por_atraso")).dias or 60
    hoy = reloj.hoy()
    f = await db.scalar(select(Factura).where(
        Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0,
        Factura.fecha >= hoy - timedelta(days=dias), Factura.fecha <= hoy - timedelta(days=dias - 7),
    ).order_by(Factura.fecha).limit(1))
    if f is None:
        return None
    return f"{f.numero} cumple {dias} días el {f.fecha + timedelta(days=dias):%d/%m}"


@router.get("/contadores", response_model=esquemas.Contadores)
async def contadores(_: UsuarioLcdc, db: Db):
    inicio = reloj.ahora().replace(hour=0, minute=0, second=0, microsecond=0)
    return esquemas.Contadores(
        pedidos_hoy=await db.scalar(select(func.count()).where(Pedido.recibido >= inicio)),
        por_aprobar=await db.scalar(select(func.count()).where(Pedido.estado == "en_espera_de_credito")),
        solicitudes=await db.scalar(select(func.count()).where(Solicitud.estado == "en_revision")),
        devoluciones=await db.scalar(select(func.count()).where(Devolucion.estado.in_(("recibida", "en_revision")))),
        pagos_por_validar=await db.scalar(select(func.count()).where(Pago.estado == "por_validar")),
    )


@router.get("/sap/estado", response_model=esquemas.SapBo)
async def sap_estado(_: UsuarioLcdc, db: Db):
    ultima = await db.scalar(select(func.max(IntegracionEvento.fecha)).where(IntegracionEvento.resultado == "ok"))
    return esquemas.SapBo(**await adaptadores.estado_de_sap(),
                          en_cola=await db.scalar(select(func.count()).select_from(ColaSap)),
                          ultima_respuesta=ultima.astimezone(TZ) if ultima else None)


@router.get("/pedidos/{id}", response_model=esquemas.PedidoBo)
async def detalle(id: str, _: UsuarioLcdc, db: Db):
    numero = pedidos.numero_de(id)
    p = await db.get(Pedido, numero) if numero else None
    if p is None or p.id != id:
        raise HTTPException(404, "No existe ese pedido")
    [base] = await pedidos.a_esquemas(db, [p])
    t = await db.get(Tienda, p.tienda_id)
    v = await db.get(Vendedor, t.vendedor)
    en_uso = await usado(db, t)
    vencidas, vencido = await _vencidas(db, t)
    este = p.total if p.estado == "en_espera_de_credito" else Decimal(0)
    duarte = dict((await db.execute(select(Existencia.codigo, Existencia.cantidad).where(
        Existencia.almacen == "Duarte",
        Existencia.codigo.in_([x.pieza.codigo for x in base.lineas])))).all())
    return esquemas.PedidoBo(
        **base.model_dump(),
        cliente=esquemas.ClienteCorto(id=t.id, nombre=t.nombre, codigo_sap=t.codigo_sap, tipo=t.tipo,
                                      lista_precios=t.lista_precios, vendedor=v.nombre),
        credito=esquemas.CreditoPedido(limite=t.limite, saldo=en_uso, este_pedido=este,
                                       exceso=max(Decimal(0), en_uso + este - t.limite) if t.plazo_dias else 0,
                                       vencido=vencido, facturas_vencidas=vencidas),
        existencia_duarte={c: duarte.get(c, 0) for c in (x.pieza.codigo for x in base.lineas)},
        nota=p.nota, motivo=p.motivo,
    )


@router.get("/aprobaciones", response_model=list[esquemas.Aprobacion])
async def aprobaciones(_: UsuarioLcdc, db: Db):
    salida = []
    for p in await db.scalars(select(Pedido).where(Pedido.estado == "en_espera_de_credito").order_by(Pedido.recibido)):
        t = await db.get(Tienda, p.tienda_id)
        v = await db.get(Vendedor, t.vendedor)
        en_uso = await usado(db, t)
        vencidas, vencido = await _vencidas(db, t)
        salida.append(esquemas.Aprobacion(
            pedido=p.id, tienda=t.nombre, ciudad=t.ciudad, vendedor=v.nombre, canal=p.canal,
            recibido=p.recibido.astimezone(TZ), total=p.total, limite=t.limite, saldo=en_uso,
            uso_pct=round(float((en_uso + p.total) / t.limite * 100), 1) if t.limite else 0,
            vencidas=vencidas, vencido_monto=vencido, alerta=await _alerta(db, t)))
    return salida


@router.get("/sap/bitacora", response_model=esquemas.Bitacora)
async def bitacora(_: UsuarioLcdc, db: Db, pedido: str | None = None, formato: Literal["json", "csv"] = "json"):
    inicio = reloj.ahora().replace(hour=0, minute=0, second=0, microsecond=0)
    stmt = select(IntegracionEvento, Pedido).join(Pedido, Pedido.numero == IntegracionEvento.pedido)
    if pedido:
        stmt = stmt.where(IntegracionEvento.pedido == (pedidos.numero_de(pedido) or 0))
    filas = (await db.execute(stmt.order_by(IntegracionEvento.id.desc()).limit(100))).all()
    hoy = [(e, p) for e, p in filas if e.fecha >= inicio]
    tiempos = [(e.fecha - p.recibido).total_seconds() for e, p in hoy if e.resultado == "ok"]
    intentos = dict((await db.execute(select(IntegracionEvento.pedido, func.count())
                                      .group_by(IntegracionEvento.pedido))).all())
    if formato == "csv":
        return csv_respuesta("bitacora-sap", ["Hora", "Pedido", "Resultado", "Documento", "Detalle"],
                             [[e.fecha.astimezone(TZ).strftime("%d/%m/%Y %H:%M:%S"), p.id, e.resultado,
                               p.orden_sap if e.resultado == "ok" else "", e.detalle] for e, p in filas])
    return esquemas.Bitacora(
        enviados_hoy=sum(e.resultado == "ok" for e, _ in hoy), errores_hoy=sum(e.resultado == "error" for e, _ in hoy),
        en_cola=await db.scalar(select(func.count()).select_from(ColaSap)),
        tiempo_medio_s=round(sum(tiempos) / len(tiempos)) if tiempos else None,
        items=[esquemas.FilaBitacora(id=e.id, hora=e.fecha.astimezone(TZ), pedido=p.id, operacion="Orden de venta",
                                     documento=p.orden_sap if e.resultado == "ok" else None,
                                     intentos=intentos.get(p.numero, 1), resultado=e.resultado, mensaje=e.detalle)
               for e, p in filas])


@router.post("/sap/cola/reintentar", response_model=esquemas.Hecho)
async def reintentar_cola(_: UsuarioLcdc):
    enviados = await pedidos.reintentar_ya()
    return esquemas.Hecho(ok=True, mensaje=f"Entraron {enviados} pedidos de la cola")


@router.post("/pedidos/{id}/reintentar-sap", response_model=esquemas.Hecho)
async def reintentar_pedido(id: str, _: UsuarioLcdc, db: Db):
    numero = pedidos.numero_de(id)
    if not numero or await db.get(ColaSap, numero) is None:
        raise HTTPException(409, "Ese pedido no está en la cola")
    entro = await pedidos.procesar_cola(solo=numero)
    return esquemas.Hecho(ok=bool(entro), mensaje="Entró a SAP" if entro else "SAP sigue sin responder")

