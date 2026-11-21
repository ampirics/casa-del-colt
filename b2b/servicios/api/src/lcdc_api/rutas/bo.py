from collections import defaultdict
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select

from lcdc_api import esquemas, eventos, reloj
from lcdc_api.auth import Db, Gerencia, UsuarioLcdc
from lcdc_api.exportar import csv_respuesta
from lcdc_api.modelos import TZ, Demanda, Devolucion, Pedido, Regla, Tienda
from lcdc_api.rutas.devoluciones import ABIERTAS

router = APIRouter(prefix="/v1/bo", tags=["backoffice"])


class Valor(BaseModel):
    valor: str


def a_esquema(r: Regla) -> esquemas.Regla:
    return esquemas.Regla(clave=r.clave, nombre=r.nombre, descripcion=r.descripcion,
                          opciones=r.opciones, valor=r.valor, dias=r.dias)


@router.get("/reglas", response_model=list[esquemas.Regla])
async def reglas(_: UsuarioLcdc, db: Db):
    return [a_esquema(r) for r in await db.scalars(select(Regla).order_by(Regla.clave))]


@router.put("/reglas/{clave}", response_model=esquemas.Regla)
async def cambiar(clave: str, datos: Valor, _: Gerencia, db: Db):
    r = await db.get(Regla, clave)
    if r is None:
        raise HTTPException(404, "No existe esa regla")
    if datos.valor not in r.opciones:
        raise HTTPException(422, f"Valor no válido; opciones: {', '.join(r.opciones)}")
    r.valor = datos.valor
    eventos.registrar(db, "regla", f"Regla «{r.nombre}» cambió a {r.valor}", destacado=True)
    await db.commit()
    return a_esquema(r)


Periodo = Literal["hoy", "ayer", "7dias", "30dias"]


def _rango(periodo: str) -> tuple[datetime, datetime]:
    hoy = reloj.ahora().replace(hour=0, minute=0, second=0, microsecond=0)
    if periodo == "ayer":
        return hoy - timedelta(days=1), hoy
    dias = {"hoy": 0, "7dias": 6, "30dias": 29}[periodo]
    return hoy - timedelta(days=dias), hoy + timedelta(days=1)


@router.get("/dashboard", response_model=esquemas.Dashboard)
async def dashboard(_: UsuarioLcdc, db: Db, periodo: Periodo = "hoy"):
    desde, hasta = _rango(periodo)
    pedidos = list(await db.scalars(select(Pedido).where(Pedido.recibido >= desde, Pedido.recibido < hasta,
                                                         Pedido.estado != "rechazado")))
    espera = list(await db.scalars(select(Pedido).where(Pedido.estado == "en_espera_de_credito")))
    fuera = [p for p in pedidos if p.fuera_de_horario]
    por_hora: dict[tuple[int, bool], Decimal] = defaultdict(Decimal)
    for p in pedidos:
        por_hora[(p.recibido.astimezone(TZ).hour, p.fuera_de_horario)] += p.total
    activas = await db.scalar(select(func.count(func.distinct(Pedido.tienda_id))).where(
        Pedido.recibido >= reloj.ahora() - timedelta(days=30), Pedido.estado != "rechazado"))
    return esquemas.Dashboard(
        ventas_hoy=sum((p.total for p in pedidos), Decimal(0)), pedidos=len(pedidos),
        fuera_de_horario=len(fuera), fuera_de_horario_monto=sum((p.total for p in fuera), Decimal(0)),
        en_espera_de_credito=len(espera), en_espera_de_credito_monto=sum((p.total for p in espera), Decimal(0)),
        devoluciones_abiertas=await db.scalar(select(func.count()).where(Devolucion.estado.in_(ABIERTAS))),
        tiendas_activas=activas, tiendas_piloto=await db.scalar(select(func.count()).where(Tienda.piloto)),
        por_canal=esquemas.Dashboard.PorCanal(**{c: sum(p.canal == c for p in pedidos)
                                                 for c in ("app", "web", "whatsapp")}),
        ventas_por_hora=[esquemas.Dashboard.VentaHora(hora=h, monto=m, fuera_de_horario=f)
                         for (h, f), m in sorted(por_hora.items())],
    )


@router.get("/demanda-no-atendida", response_model=list[esquemas.DemandaFila])
async def demanda_no_atendida(_: UsuarioLcdc, db: Db, periodo: Periodo = "30dias",
                              formato: Literal["json", "csv"] = "json"):
    desde, hasta = _rango(periodo)
    filas = (await db.execute(
        select(Demanda.descripcion, Demanda.en_catalogo, func.count(), func.count(func.distinct(Demanda.tienda_id)),
               func.array_agg(func.distinct(Tienda.nombre)), func.max(Demanda.fecha))
        .join(Tienda, Tienda.id == Demanda.tienda_id)
        .where(Demanda.fecha >= desde, Demanda.fecha < hasta)
        .group_by(Demanda.descripcion, Demanda.en_catalogo)
        .order_by(func.count().desc(), Demanda.descripcion))).all()
    if formato == "csv":
        return csv_respuesta("demanda-no-atendida", ["Pieza", "Veces", "Tiendas", "Cuáles", "En catálogo", "Última"],
                             [[d, v, t, ", ".join(sorted(n)), "sí" if c else "no",
                               u.astimezone(TZ).strftime("%d/%m/%Y")]
                              for d, c, v, t, n, u in filas])
    return [esquemas.DemandaFila(descripcion=d, veces=v, tiendas=t, en_catalogo=c, nombres_tiendas=sorted(n),
                                 ultima=u.astimezone(TZ),
                                 motivo="sin_existencia" if c else "no_esta_en_catalogo")
            for d, c, v, t, n, u in filas]
