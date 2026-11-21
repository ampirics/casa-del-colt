"""Carga los datos de la demo. Siempre los mismos: catálogo real, tiendas y cuentas de datos/, existencias
y facturas con semilla fija. Uso: python -m lcdc_api.semilla [--reiniciar]"""

import asyncio
import json
import sys
from decimal import Decimal

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import catalogo, reloj
from lcdc_api.auth import hash_clave
from lcdc_api.config import get_settings
from lcdc_api.db import sesiones
from lcdc_api.historia import sembrar_historia
from lcdc_api.modelos import Base, Existencia, Pieza, Regla, SapEstado, Tienda, Usuario, Vendedor

ON_OFF = ["on", "off"]
# Sección 8 del documento 360. Por defecto, lo que dijo Luis.
REGLAS = [
    ("listas_de_precios", "Listas de precios", "Una lista para todos o una por tipo de cliente.",
     ["una_para_todos", "por_tipo_de_cliente"], "por_tipo_de_cliente", None),
    ("pedido_todo_el_stock", "Pedido que se lleva todo el stock",
     "Si un pedido se lleva toda la existencia de una pieza, se vende o espera al gerente.",
     ["vender_todo", "requiere_aprobacion"], "requiere_aprobacion", None),
    ("pasarela_azul", "Pagos con Azul", "Tarjeta por la página de pago de Azul.", ON_OFF, "on", None),
    ("pasarela_cardnet", "Pagos con CardNet", "Tarjeta por CardNet.", ON_OFF, "off", None),
    ("comision", "Comisión", "Quién cobra la comisión de un pedido que entra solo.",
     ["vendedor_asignado", "vendedor_de_planta"], "vendedor_asignado", None),
    ("precios_visibles", "Precios visibles", "Si los precios se ven sin iniciar sesión.",
     ["solo_registrados", "publico"], "solo_registrados", None),
    ("piezas_sin_existencia", "Piezas sin existencia",
     "Aceptar la pieza como por confirmar o no dejar pedirla.",
     ["aceptar", "no_permitir"], "aceptar", None),
    ("pedido_sobre_limite", "Pedido sobre el límite",
     "Un pedido que pasa del crédito disponible queda en espera o se bloquea.",
     ["en_espera", "bloquear"], "en_espera", None),
    ("bloqueo_por_atraso", "Bloqueo por atraso",
     "Bloquea los pedidos a crédito de tiendas con facturas de más de 60 días.", ON_OFF, "on", 60),
    ("alta_de_clientes", "Alta de clientes", "Si una tienda nueva entra sola o la aprueba el Colt.",
     ["automatica", "con_aprobacion"], "con_aprobacion", None),
    ("despacho", "Despacho", "Consolidar en la Duarte o transferir entre almacenes.",
     ["consolidado", "transferencia"], "consolidado", None),
    ("canal_app", "Canal app", "Pedidos desde la app móvil.", ON_OFF, "on", None),
    ("canal_web", "Canal web", "Pedidos desde el portal web.", ON_OFF, "on", None),
    ("canal_whatsapp", "Canal WhatsApp", "Pedidos por WhatsApp.", ON_OFF, "on", None),
    ("modo_piloto", "Modo piloto", "Solo las tiendas de la lista blanca o todas.",
     ["lista_blanca", "todos"], "lista_blanca", None),
    ("sugerencias", "Sugerencias y compras frecuentes", "El asistente sugiere lo que la tienda suele pedir.",
     ON_OFF, "on", None),
]


async def sembrar(db: AsyncSession, reiniciar: bool = False) -> bool:
    """Devuelve False si ya había datos y no se pidió reiniciar."""
    if not reiniciar and await db.scalar(select(Tienda.id).limit(1)):
        return False
    # Vacía todo, también el SAP simulado y Azul, y reinicia los números de pedido y de orden.
    tablas = ", ".join(t.name for t in Base.metadata.sorted_tables)
    await db.execute(text(f"TRUNCATE {tablas} RESTART IDENTITY CASCADE"))
    db.expunge_all()  # lo cargado antes (p. ej. el usuario de la sesión) ya no existe

    s = get_settings()
    reloj.reiniciar()
    from lcdc_api.pedidos import HORARIO_INICIAL, fijar_horario

    fijar_horario(HORARIO_INICIAL)
    leer = lambda nombre: json.loads((s.DATOS_DIR / nombre).read_text(encoding="utf-8"))  # noqa: E731
    db.add_all(Vendedor(**v) for v in leer("vendedores.json"))
    await db.flush()  # sin relaciones declaradas, el ORM no ordena los inserts por la llave foránea
    tiendas = [Tienda(**{k: Decimal(str(v)) if k in ("limite", "usado") else v for k, v in t.items()})
               for t in leer("tiendas.json")]
    db.add_all(tiendas)
    await db.flush()

    cuentas = leer("cuentas.json")
    clave = hash_clave(cuentas["clave_demo"])
    telefonos = {t.id: t.telefono for t in tiendas}
    db.add_all(Usuario(usuario=c["usuario"], clave_hash=clave, rol=c["rol"], tienda_id=c.get("tienda"),
                       nombre=c.get("nombre"),
                       telefono=telefonos.get(c.get("tienda")) if c["rol"] == "tienda-dueno" else None)
               for c in cuentas["cuentas"])

    leidas = catalogo.leer(s.CATALOGO_PATH)
    piezas = [Pieza(**vars(p)) for p in leidas]
    db.add_all(piezas)
    await db.flush()
    existencias = {p.codigo: catalogo.existencias(p.codigo) for p in leidas}
    db.add_all(Existencia(codigo=c, almacen=a, cantidad=n) for c, por in existencias.items() for a, n in por.items())
    db.add_all(Regla(clave=c, nombre=n, descripcion=d, opciones=o, valor=v, dias=di)
               for c, n, d, o, v, di in REGLAS)
    db.add(SapEstado(id=1, en_linea=True))
    await db.flush()

    await sembrar_historia(db, tiendas, piezas, {c: sum(por.values()) for c, por in existencias.items()},
                           reloj.ahora())
    await db.commit()
    return True


async def _main() -> None:
    async with sesiones()() as db:
        hecho = await sembrar(db, reiniciar="--reiniciar" in sys.argv)
    print("Datos de la demo cargados" if hecho else "La base ya tenía datos; nada que hacer")


if __name__ == "__main__":
    asyncio.run(_main())
