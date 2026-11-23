from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import distinct, func, or_, select

from lcdc_api import demanda, esquemas
from lcdc_api.auth import Db, usuario_opcional
from lcdc_api.catalogo import CATEGORIAS
from lcdc_api.config import get_settings
from lcdc_api.modelos import Existencia, Pieza, Regla, Usuario
from lcdc_api.piezas import POCAS, con_stock, foto_url, resumen, resumenes, total_stock

router = APIRouter(prefix="/v1/catalogo", tags=["catalogo"])
POR_PAGINA = 20


async def puede_ver_precios(
    db: Db, u: Annotated[Usuario | None, Depends(usuario_opcional)]
) -> None:
    """Regla precios_visibles: con solo_registrados, el catálogo pide sesión."""
    if u is None and (await db.get(Regla, "precios_visibles")).valor != "publico":
        raise HTTPException(401, "Inicia sesión para ver precios")


VerPrecios = Depends(puede_ver_precios)


@router.get("/categorias", response_model=list[esquemas.Categoria])
async def categorias(db: Db):
    usadas = set((await db.scalars(select(distinct(Pieza.categoria)))).all())
    return [esquemas.Categoria(id=c, nombre=n, icono=i)
            for c, (n, i) in CATEGORIAS.items() if c in usadas]


@router.get("/vehiculos", response_model=esquemas.Vehiculos)
async def vehiculos(db: Db, marca: str | None = None, modelo: str | None = None,
                    anio: int | None = None):
    if marca is None:
        nivel_, col, filtro = "marca", Pieza.veh_marca, [Pieza.veh_marca.is_not(None)]
    elif modelo is None:
        nivel_, col, filtro = "modelo", Pieza.veh_modelo, [Pieza.veh_marca == marca]
    elif anio is None:
        rangos = await db.execute(select(Pieza.anio_desde, Pieza.anio_hasta).distinct()
                                  .where(Pieza.veh_marca == marca, Pieza.veh_modelo == modelo))
        anios = sorted({a for d, h in rangos.all() for a in range(d, h + 1)}, reverse=True)
        return esquemas.Vehiculos(nivel="anio", opciones=[str(a) for a in anios])
    else:
        nivel_, col = "motor", Pieza.motor
        filtro = [Pieza.veh_marca == marca, Pieza.veh_modelo == modelo, Pieza.motor.is_not(None),
                  Pieza.anio_desde <= anio, Pieza.anio_hasta >= anio]
    opciones = await db.scalars(select(distinct(col)).where(*filtro).order_by(col))
    return esquemas.Vehiculos(nivel=nivel_, opciones=list(opciones))


@router.get("/piezas", response_model=esquemas.Busqueda, dependencies=[VerPrecios])
async def buscar(
    db: Db,
    q: str | None = None,
    vehiculo: Annotated[str | None, Query(description="marca|modelo|año|motor")] = None,
    categoria: str | None = None,
    marca: str | None = None,
    existencia: Literal["disponible", "pocas", "sin"] | None = None,
    pagina: Annotated[int, Query(ge=1)] = 1,
    u: Annotated[Usuario | None, Depends(usuario_opcional)] = None,
):
    stmt = con_stock()
    if get_settings().SOLO_CON_FOTO:
        stmt = stmt.where(func.json_array_length(Pieza.fotos) > 0)
    if q:
        patron = f"%{q.strip()}%"
        stmt = stmt.where(or_(Pieza.codigo.ilike(patron), Pieza.referencia.ilike(patron),
                              Pieza.nombre.ilike(patron)))
    if vehiculo:
        v_marca, v_modelo, v_anio, v_motor = (vehiculo.split("|") + [""] * 4)[:4]
        for col, valor in ((Pieza.veh_marca, v_marca), (Pieza.veh_modelo, v_modelo),
                           (Pieza.motor, v_motor)):
            if valor:
                stmt = stmt.where(col == valor)
        if v_anio.isdigit():
            stmt = stmt.where(Pieza.anio_desde <= int(v_anio), Pieza.anio_hasta >= int(v_anio))
    if categoria:
        stmt = stmt.where(Pieza.categoria == categoria)
    if marca:
        stmt = stmt.where(Pieza.marca.ilike(marca))
    if existencia == "sin":
        stmt = stmt.where(total_stock <= 0)
    elif existencia == "pocas":
        stmt = stmt.where(total_stock.between(1, POCAS))
    elif existencia == "disponible":
        stmt = stmt.where(total_stock > POCAS)

    total = await db.scalar(select(func.count()).select_from(stmt.subquery()))
    if total == 0 and pagina == 1 and u and u.tienda_id and (q or vehiculo):
        demanda.registrar(db, u.tienda_id, " · ".join(x for x in (q, (vehiculo or "").replace("|", " ")) if x))
        await db.commit()
    pagina_stmt = stmt.order_by(Pieza.nombre, Pieza.codigo).offset((pagina - 1) * POR_PAGINA)
    piezas = await resumenes(db, pagina_stmt.limit(POR_PAGINA))
    return esquemas.Busqueda(total=total, pagina=pagina, piezas=piezas)


@router.get("/piezas/{codigo}", response_model=esquemas.PiezaDetalle, dependencies=[VerPrecios])
async def detalle(codigo: str, db: Db):
    fila = (await db.execute(con_stock().where(Pieza.codigo == codigo))).first()
    if fila is None:
        raise HTTPException(404, "No existe")
    p, cantidad = fila
    almacenes = await db.scalars(select(Existencia).where(Existencia.codigo == codigo)
                                 .order_by(Existencia.almacen))
    mismo_vehiculo = [Pieza.veh_marca == p.veh_marca, Pieza.veh_modelo == p.veh_modelo,
                      Pieza.anio_desde == p.anio_desde] if p.veh_marca else [Pieza.veh_marca.is_(None)]
    # Alternativas: misma clase de pieza (primera palabra) y categoría para el mismo vehículo y motor.
    primera = p.nombre.split()[0]
    alternativas = con_stock().where(
        *mismo_vehiculo, Pieza.motor.is_not_distinct_from(p.motor), Pieza.categoria == p.categoria,
        Pieza.nombre.ilike(f"{primera} %"), Pieza.codigo != codigo,
    ).order_by(Pieza.precio).limit(6)
    otras = con_stock().where(*mismo_vehiculo, Pieza.categoria != p.categoria) \
        .order_by(Pieza.codigo).limit(4)
    compat = [f"{p.veh_marca} {p.veh_modelo} {p.anio_desde}-{p.anio_hasta}"
              + (f" · {p.motor}" if p.motor else "")] if p.veh_marca else []
    return esquemas.PiezaDetalle(
        **resumen(p, cantidad).model_dump(),
        fotos=[foto_url(f) for f in p.fotos],
        almacenes=[esquemas.Almacen(almacen=e.almacen, cantidad=e.cantidad) for e in almacenes],
        alternativas=await resumenes(db, alternativas),
        compatibilidad=compat,
        se_compra_con=await resumenes(db, otras),
    )
