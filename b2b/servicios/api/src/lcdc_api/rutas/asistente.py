"""Asistente sin IA: preguntas predefinidas por rol, con respuestas armadas sobre los datos (documento 360, sec. 4)."""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select

from lcdc_api import esquemas, historial, reloj
from lcdc_api.auth import LCDC, TIENDA, Db, con_rol
from lcdc_api.credito import usado
from lcdc_api.modelos import Demanda, Factura, Pedido, PedidoLinea, Pieza, Tienda, Usuario
from lcdc_api.piezas import POCAS, con_stock, por_codigo, precio, resumen, total_stock

router = APIRouter(prefix="/v1/asistente", tags=["asistente"])
Quien = Annotated[Usuario, Depends(con_rol(*TIENDA, *LCDC))]

PARA_TIENDA = {
    "que-me-falta": "¿Qué me falta de lo que pido siempre?",
    "donde-va-mi-pedido": "¿Dónde va mi pedido?",
    "cuanto-debo": "¿Cuánto debo y qué se me vence?",
    "banda-de-freno-lancer-2005": "La banda de freno del Lancer 2005",
}
PARA_COLT = {
    "que-pidieron-anoche": "¿Qué pidieron anoche que no teníamos?",
    "clientes-que-dejaron": "¿Qué clientes dejaron de comprar este mes?",
    "piezas-por-agotarse": "¿Qué piezas se van a agotar?",
}
ESTADOS = {"recibido": "recibido", "en_espera_de_credito": "en espera de aprobación de crédito",
           "aprobado": "aprobado", "en_preparacion": "en preparación", "despachado": "despachado",
           "entregado": "entregado", "rechazado": "rechazado"}
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
         "noviembre", "diciembre"]


def _preguntas(u: Usuario) -> dict[str, str]:
    return PARA_TIENDA if u.tienda_id else PARA_COLT


@router.get("/preguntas", response_model=list[esquemas.Pregunta])
async def preguntas(u: Quien):
    return [esquemas.Pregunta(id=i, texto=t) for i, t in _preguntas(u).items()]


def _rd(monto) -> str:
    return f"RD$ {monto:,.2f}"


@router.post("/preguntas/{id}", response_model=esquemas.Respuesta)
async def responder(id: str, u: Quien, db: Db):
    if id not in _preguntas(u):
        raise HTTPException(404, "No conozco esa pregunta")
    return await RESPUESTAS[id](db, u)


async def _que_me_falta(db: Db, u: Usuario) -> esquemas.Respuesta:
    faltan = await historial.le_falta(db, u.tienda_id)
    if not faltan:
        return esquemas.Respuesta(texto="Vas al día: ya pediste todo lo que sueles pedir.", piezas=[], accion=None)
    piezas = await por_codigo(db, [f.codigo for f in faltan])
    mes = MESES[reloj.hoy().month - 1]
    texto = (f"Sueles pedir {'esta pieza' if len(faltan) == 1 else f'estas {len(faltan)} piezas'} "
             f"y no las has pedido en {mes}.")
    filas = [esquemas.PiezaSugerida(**resumen(*piezas[f.codigo]).model_dump(), cantidad_sugerida=f.cantidad_habitual,
                                    frecuencia=f.frecuencia, ultimo_hace_dias=f.ultimo_hace_dias)
             for f in faltan]
    return esquemas.Respuesta(texto=texto, piezas=filas, accion="agregar_todo_al_carrito")


async def _donde_va(db: Db, u: Usuario) -> esquemas.Respuesta:
    p = await db.scalar(select(Pedido).where(Pedido.tienda_id == u.tienda_id, Pedido.estado.not_in(
        ("entregado", "rechazado"))).order_by(Pedido.recibido.desc()).limit(1))
    if p is None:
        return esquemas.Respuesta(texto="No tienes pedidos en camino.", piezas=[], accion=None)
    texto = f"Tu pedido {p.id} está {ESTADOS[p.estado]}"
    texto += f", con orden de venta {p.orden_sap} en SAP." if p.orden_sap else "; todavía no entra a SAP."
    return esquemas.Respuesta(texto=texto, piezas=[], accion=f"ver_pedido:{p.id}")


async def _cuanto_debo(db: Db, u: Usuario) -> esquemas.Respuesta:
    t = await db.get(Tienda, u.tienda_id)
    hoy = reloj.hoy()
    abiertas = list(await db.scalars(select(Factura).where(Factura.tienda_id == t.id, Factura.tipo == "factura",
                                                           Factura.saldo > 0)))
    vencido = sum(f.saldo for f in abiertas if f.vence < hoy)
    semana = sum(f.saldo for f in abiertas if hoy <= f.vence <= hoy + timedelta(days=7))
    texto = (f"Debes {_rd(await usado(db, t))} entre facturas y pedidos abiertos. "
             f"Vencido: {_rd(vencido)}. Vence en los próximos 7 días: {_rd(semana)}.")
    return esquemas.Respuesta(texto=texto, piezas=[], accion="pagar" if vencido or semana else None)


async def _banda_lancer(db: Db, u: Usuario) -> esquemas.Respuesta:
    stmt = con_stock().where(Pieza.veh_marca == "Mitsubishi", Pieza.veh_modelo == "Lancer",
                             Pieza.anio_desde <= 2005, Pieza.anio_hasta >= 2005, Pieza.categoria == "frenos")
    filas = (await db.execute(stmt.order_by(Pieza.precio))).all()
    if not filas:
        return esquemas.Respuesta(texto="No tenemos bandas de freno para el Lancer 2005 en el catálogo.",
                                  piezas=[], accion=None)
    texto = (f"Para el Mitsubishi Lancer 2005 hay {len(filas)} opciones de bandas de freno, "
             f"desde {_rd(precio(filas[0][0]))}.")
    return esquemas.Respuesta(texto=texto, piezas=[resumen(p, n) for p, n in filas],
                              accion="ver_catalogo:Mitsubishi|Lancer|2005")


async def _anoche(db: Db, u: Usuario) -> esquemas.Respuesta:
    ahora = reloj.ahora()
    desde = ahora.replace(hour=18, minute=0, second=0, microsecond=0) - timedelta(days=1)
    filas = (await db.execute(
        select(Demanda.descripcion, Demanda.codigo, func.count(), func.count(func.distinct(Demanda.tienda_id)))
        .where(Demanda.fecha >= desde).group_by(Demanda.descripcion, Demanda.codigo)
        .order_by(func.count().desc()))).all()
    if not filas:
        return esquemas.Respuesta(texto="Anoche no pidieron nada que no tuviéramos.", piezas=[], accion=None)
    con_codigo = [c for _, c, _, _ in filas if c]
    piezas = await por_codigo(db, con_codigo)
    sin = [d for d, c, _, _ in filas if not c]
    texto = f"Desde ayer a las 6:00 p.m. pidieron {len(filas)} cosas que no pudimos atender."
    if sin:
        texto += " No están en el catálogo: " + "; ".join(sin[:5]) + "."
    return esquemas.Respuesta(texto=texto, piezas=[resumen(*piezas[c]) for c in con_codigo if c in piezas],
                              accion="ver_demanda")


async def _dejaron(db: Db, u: Usuario) -> esquemas.Respuesta:
    hoy = reloj.hoy()
    inicio_mes = hoy.replace(day=1)
    mes_pasado = (inicio_mes - timedelta(days=1)).replace(day=1)
    antes = set(await db.scalars(select(Pedido.tienda_id).distinct().where(
        func.date(Pedido.recibido) >= mes_pasado, func.date(Pedido.recibido) < inicio_mes,
        Pedido.estado != "rechazado")))
    ahora = set(await db.scalars(select(Pedido.tienda_id).distinct().where(
        func.date(Pedido.recibido) >= inicio_mes, Pedido.estado != "rechazado")))
    dejaron = sorted(antes - ahora)
    if not dejaron:
        return esquemas.Respuesta(texto=f"Todas las tiendas que compraron en {MESES[mes_pasado.month - 1]} "
                                        f"ya compraron este mes.", piezas=[], accion=None)
    nombres = [n for (n,) in (await db.execute(select(Tienda.nombre).where(Tienda.id.in_(dejaron))
                                              .order_by(Tienda.nombre))).all()]
    return esquemas.Respuesta(texto=f"Compraron en {MESES[mes_pasado.month - 1]} y todavía no este mes: "
                                    + ", ".join(nombres) + ".", piezas=[], accion="ver_reportes")


async def _por_agotarse(db: Db, u: Usuario) -> esquemas.Respuesta:
    desde = reloj.ahora() - timedelta(days=30)
    pedidas = select(Pedido.numero).where(Pedido.recibido >= desde).scalar_subquery()
    codigos = select(PedidoLinea.codigo).where(PedidoLinea.pedido.in_(pedidas)).distinct().scalar_subquery()
    filas = (await db.execute(con_stock().where(Pieza.codigo.in_(codigos), total_stock.between(1, POCAS))
                              .order_by(total_stock, Pieza.codigo).limit(10))).all()
    if not filas:
        return esquemas.Respuesta(texto="Ninguna pieza que se vende está por agotarse.", piezas=[], accion=None)
    return esquemas.Respuesta(texto=f"{len(filas)} piezas que se pidieron este mes tienen {POCAS} o menos "
                                    "unidades entre los dos almacenes.",
                              piezas=[resumen(p, n) for p, n in filas], accion="ver_demanda")


RESPUESTAS = {
    "que-me-falta": _que_me_falta, "donde-va-mi-pedido": _donde_va, "cuanto-debo": _cuanto_debo,
    "banda-de-freno-lancer-2005": _banda_lancer, "que-pidieron-anoche": _anoche,
    "clientes-que-dejaron": _dejaron, "piezas-por-agotarse": _por_agotarse,
}
