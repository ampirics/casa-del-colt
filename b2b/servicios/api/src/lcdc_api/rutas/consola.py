"""Lecturas de la consola de la demo (DEMO-00 a DEMO-07): cuentas, estado, entorno, base, cola, correo y eventos."""

import json
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select, text

from lcdc_api import adaptadores, esquemas, reloj
from lcdc_api.auth import Db, con_rol, crear_token
from lcdc_api.config import get_settings
from lcdc_api.modelos import TZ, ColaSap, Evento, IntegracionEvento, Pedido, Tienda, Usuario

router = APIRouter(prefix="/v1/demo", tags=["demo"])
Admin = Annotated[Usuario, Depends(con_rol("ampirics-admin"))]
# Tablas que el visor de la base puede mostrar. Nada de claves ni sesiones.
TABLAS = {
    "pedidos": "SELECT numero, tienda_id, canal, estado, recibido, total, orden_sap, factura FROM pedidos "
               "ORDER BY numero DESC",
    "pedido_lineas": "SELECT pedido, codigo, cantidad, precio, por_confirmar FROM pedido_lineas "
                     "ORDER BY pedido DESC",
    "cola_sap": "SELECT pedido, intentos, siguiente, ultimo_error FROM cola_sap ORDER BY siguiente",
    "facturas": "SELECT numero, tienda_id, tipo, fecha, vence, monto, saldo FROM facturas ORDER BY numero DESC",
    "pagos": "SELECT numero, tienda_id, metodo, monto, estado, creado FROM pagos ORDER BY numero DESC",
    "devoluciones": "SELECT numero, tienda_id, factura, codigo, cantidad, estado FROM devoluciones "
                    "ORDER BY numero DESC",
    "tiendas": "SELECT id, nombre, ciudad, limite, plazo_dias, bloqueada, piloto FROM tiendas ORDER BY id",
    "reglas": "SELECT clave, valor, dias FROM reglas ORDER BY clave",
    "existencias": "SELECT codigo, almacen, cantidad FROM existencias ORDER BY codigo, almacen",
    "sap_ordenes": "SELECT doc_num, num_at_card, card_code, fecha, total FROM sap_ordenes ORDER BY doc_num DESC",
    "integracion_eventos": "SELECT id, pedido, fecha, resultado, detalle FROM integracion_eventos ORDER BY id DESC",
}


def _consola_encendida() -> None:
    if not get_settings().CONSOLA_DEMO:
        raise HTTPException(404, "No existe")


def _cuentas() -> list[dict]:
    datos = json.loads((get_settings().DATOS_DIR / "cuentas.json").read_text(encoding="utf-8"))
    return datos["cuentas"]


@router.get("/cuentas", response_model=list[esquemas.CuentaDemo], dependencies=[Depends(_consola_encendida)])
async def cuentas(db: Db):
    nombres = dict((await db.execute(select(Tienda.id, Tienda.nombre))).all())
    return [esquemas.CuentaDemo(usuario=c["usuario"], rol=c["rol"], tienda=nombres.get(c.get("tienda")),
                                descripcion=c["ve"]) for c in _cuentas()]


class EntrarSinClave(BaseModel):
    usuario: str


@router.post("/sesion", response_model=esquemas.Sesion, dependencies=[Depends(_consola_encendida)])
async def entrar(datos: EntrarSinClave, db: Db):
    """Solo para la demo: entrar con una cuenta de prueba sin escribir la clave."""
    u = await db.get(Usuario, datos.usuario)
    if u is None or datos.usuario not in {c["usuario"] for c in _cuentas()}:
        raise HTTPException(404, "No es una cuenta de prueba")
    t = await db.get(Tienda, u.tienda_id) if u.tienda_id else None
    return esquemas.Sesion(token=crear_token(u.usuario), usuario=u.usuario, rol=u.rol,
                           tienda=esquemas.TiendaCorta(id=t.id, nombre=t.nombre) if t else None)


@router.get("/estado", response_model=esquemas.EstadoDemo)
async def estado(_: Admin, db: Db):
    e = await reloj.estado(db)
    cola = await db.scalar(select(func.count()).select_from(ColaSap))
    ultimo = await db.scalar(select(Evento).order_by(Evento.id.desc()).limit(1))
    caido_desde = await db.scalar(select(func.min(ColaSap.siguiente))) if cola else None
    await db.commit()
    return esquemas.EstadoDemo(
        reloj=reloj.ahora(), adelanto_minutos=e.minutos, sap=esquemas.EstadoSap(**await adaptadores.estado_de_sap()),
        cola=cola, cola_pausada=e.cola_pausada, cola_desde=caido_desde.astimezone(TZ) if caido_desde else None,
        ultimo_evento=ultimo.texto if ultimo else None,
    )


@router.get("/entorno", response_model=esquemas.Entorno)
async def entorno(_: Admin, db: Db):
    s = get_settings()
    sap = await adaptadores.estado_de_sap()
    sap_estado = {"en_linea": "ok", "lento": "lento", "caido": "caido"}[sap["estado"]]

    async def servicio(clave, nombre, detalle, url):
        estado_, ms = await adaptadores.responde(url)
        return esquemas.Servicio(clave=clave, nombre=nombre, detalle=detalle, estado=estado_, latencia_ms=ms)

    cola = await db.scalar(select(func.count()).select_from(ColaSap))
    colt = [
        esquemas.Servicio(clave="sap", nombre="SAP Business One 9.3", detalle="Simulado · puerto 4140",
                          estado=sap_estado, latencia_ms=sap["latencia_ms"]),
        esquemas.Servicio(clave="sql", nombre="Base de SAP (SQL Server)", detalle="Simulada dentro de SAP",
                          estado=sap_estado, latencia_ms=None),
        esquemas.Servicio(clave="puente", nombre="Puente (DI API)", detalle="Escribe las órdenes de venta",
                          estado=sap_estado, latencia_ms=None),
    ]
    ampirics = [
        esquemas.Servicio(clave="api", nombre="API", detalle="Puerto 4100", estado="ok", latencia_ms=0),
        esquemas.Servicio(clave="bd", nombre="Base de datos", detalle="PostgreSQL 16 · puerto 4170", estado="ok",
                          latencia_ms=None),
        esquemas.Servicio(clave="cola", nombre="Cola de pedidos", detalle=f"{cola} en espera",
                          estado="lento" if cola else "ok", latencia_ms=None),
        await servicio("portal", "Portal web", "Puerto 4110", s.PORTAL_URL),
        await servicio("backoffice", "Backoffice", "Puerto 4120", s.BACKOFFICE_URL),
        await servicio("consola", "Consola y WhatsApp simulado", "Puerto 4130", s.CONSOLA_URL),
        await servicio("azul", "Azul simulado", "Puerto 4150", f"{s.AZUL_URL}/salud"),
        await servicio("correo", "Correo simulado", "Puerto 4160", s.MAILPIT_URL),
        await servicio("fotos", "Fotos del catálogo", "Puerto 4180", s.FOTOS_URL_INTERNA or s.FOTOS_URL),
    ]
    return esquemas.Entorno(colt=colt, ampirics=ampirics)


@router.get("/bd/tablas", response_model=list[esquemas.TablaDemo])
async def tablas(_: Admin, db: Db):
    return [esquemas.TablaDemo(nombre=n, filas=await db.scalar(text(f"SELECT count(*) FROM {n}")))  # noqa: S608
            for n in TABLAS]


@router.get("/bd/tablas/{nombre}", response_model=esquemas.ConsultaDemo)
async def tabla(nombre: str, _: Admin, db: Db, limite: Annotated[int, Query(ge=1, le=100)] = 20):
    if nombre not in TABLAS:
        raise HTTPException(404, "Esa tabla no está en el visor")
    consulta = f"{TABLAS[nombre]} LIMIT {limite}"  # nombre y límite ya validados; nada viene del usuario sin más
    r = await db.execute(text(consulta))
    filas = [[None if v is None else str(v) for v in fila] for fila in r.all()]
    return esquemas.ConsultaDemo(consulta=consulta, columnas=list(r.keys()), filas=filas)


@router.get("/cola", response_model=esquemas.ColaDemo)
async def cola(_: Admin, db: Db):
    filas = (await db.execute(select(ColaSap, Pedido, Tienda.nombre).join(Pedido, Pedido.numero == ColaSap.pedido)
                              .join(Tienda, Tienda.id == Pedido.tienda_id).order_by(ColaSap.siguiente))).all()
    ahora = reloj.ahora()
    items = [esquemas.FilaCola(pedido=p.id, tienda=t, entro=p.recibido.astimezone(TZ), intentos=c.intentos,
                               proximo_intento=c.siguiente.astimezone(TZ),
                               espera_s=max(0, int((ahora - p.recibido).total_seconds())), ultimo_error=c.ultimo_error)
             for c, p, t in filas]
    desde = ahora - timedelta(hours=24)
    por_hora = (await db.execute(
        select(func.date_trunc("hour", IntegracionEvento.fecha).label("h"), func.count())
        .where(IntegracionEvento.fecha >= desde, IntegracionEvento.resultado == "ok")
        .group_by("h").order_by("h"))).all()
    return esquemas.ColaDemo(items=items, pausada=(await reloj.estado(db)).cola_pausada,
                             enviados_por_hora=[esquemas.Conteo(hora=h.astimezone(TZ).hour, cantidad=n)
                                                for h, n in por_hora])


@router.get("/correos", response_model=list[esquemas.CorreoDemo])
async def correos(_: Admin, db: Db, tienda: str | None = None):
    para = None
    if tienda:
        para = set(await db.scalars(select(Usuario.usuario).where(Usuario.tienda_id == tienda)))
    salida = []
    for m in await adaptadores.correos_enviados():
        destinos = [x["Address"] for x in m.get("To") or []]
        if para is not None and not para & set(destinos):
            continue
        salida.append(esquemas.CorreoDemo(
            id=m["ID"], de=(m.get("From") or {}).get("Address", ""), para=destinos, asunto=m.get("Subject", ""),
            resumen=m.get("Snippet", ""), fecha=m["Created"], adjuntos=m.get("Attachments", 0),
            url=f"{get_settings().MAILPIT_URL}/view/{m['ID']}"))
    return salida


@router.get("/eventos", response_model=list[esquemas.EventoDemo])
async def eventos(_: Admin, db: Db, tipo: str | None = None, desde: int = 0,
                  limite: Annotated[int, Query(ge=1, le=200)] = 50):
    """Para seguir en vivo: pedir otra vez con desde = el id más alto recibido."""
    stmt = select(Evento).where(Evento.id > desde).order_by(Evento.id.desc()).limit(limite)
    if tipo:
        stmt = stmt.where(Evento.tipo == tipo)
    return [esquemas.EventoDemo(id=e.id, hora=e.fecha.astimezone(TZ), tipo=e.tipo, texto=e.texto,
                                destacado=e.destacado) for e in await db.scalars(stmt)]
