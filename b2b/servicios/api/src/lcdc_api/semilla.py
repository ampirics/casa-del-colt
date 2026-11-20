"""Carga los datos de la demo. Siempre los mismos: catálogo real, tiendas y cuentas de datos/, existencias
y facturas con semilla fija. Uso: python -m lcdc_api.semilla [--reiniciar]"""

import asyncio
import json
import random
import sys
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import catalogo
from lcdc_api.auth import hash_clave
from lcdc_api.config import get_settings
from lcdc_api.db import sesiones
from lcdc_api.modelos import Base, Existencia, Factura, Pieza, Regla, SapEstado, Tienda, Usuario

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


def _partes(total: Decimal, n: int, rng: random.Random) -> list[Decimal]:
    """Divide un total en n montos que suman exacto."""
    pesos = [rng.uniform(0.5, 1.5) for _ in range(n)]
    montos = [(total * Decimal(p / sum(pesos))).quantize(Decimal("0.01")) for p in pesos[:-1]]
    return [*montos, total - sum(montos)]


def facturas(tiendas: list[Tienda], hoy: date) -> list[Factura]:
    """Las pendientes suman lo usado de cada tienda; la bloqueada tiene una de más de 60 días."""
    salida, numero = [], 45100
    for t in tiendas:
        rng = random.Random(t.id)

        def nueva(tipo: str, dias_atras: int, monto: Decimal, saldo: Decimal, t=t) -> Factura:
            nonlocal numero
            numero += 1
            fecha = hoy - timedelta(days=dias_atras)
            prefijo = "F" if tipo == "factura" else "NC"
            return Factura(numero=f"{prefijo}-{numero:07d}", tienda_id=t.id, tipo=tipo, fecha=fecha,
                           vence=fecha + timedelta(days=t.plazo_dias), monto=monto, saldo=saldo)

        pendientes = _partes(t.usado, 4, rng) if t.usado else []
        for i, monto in enumerate(pendientes):
            dias = 75 if t.bloqueada and i == 0 else rng.randint(2, 25)
            salida.append(nueva("factura", dias, monto, monto))
        for _ in range(2):
            monto = Decimal(rng.randint(8000, 60000))
            salida.append(nueva("factura", rng.randint(35, 90), monto, Decimal(0)))
        salida.append(nueva("nota_credito", rng.randint(10, 40), Decimal(rng.randint(800, 4000)), Decimal(0)))
    return salida


async def sembrar(db: AsyncSession, reiniciar: bool = False) -> bool:
    """Devuelve False si ya había datos y no se pidió reiniciar."""
    if await db.scalar(select(Tienda.id).limit(1)):
        if not reiniciar:
            return False
        # Vacía todo, también el SAP simulado, y reinicia los números de pedido y de orden.
        tablas = ", ".join(t.name for t in Base.metadata.sorted_tables)
        await db.execute(text(f"TRUNCATE {tablas} RESTART IDENTITY CASCADE"))
        db.expunge_all()  # lo cargado antes (p. ej. el usuario de la sesión) ya no existe

    s = get_settings()
    tiendas = [Tienda(**{k: Decimal(str(v)) if k in ("limite", "usado") else v for k, v in t.items()})
               for t in json.loads((s.DATOS_DIR / "tiendas.json").read_text(encoding="utf-8"))]
    db.add_all(tiendas)
    await db.flush()

    cuentas = json.loads((s.DATOS_DIR / "cuentas.json").read_text(encoding="utf-8"))
    clave = hash_clave(cuentas["clave_demo"])
    db.add_all(Usuario(usuario=c["usuario"], clave_hash=clave, rol=c["rol"], tienda_id=c.get("tienda"))
               for c in cuentas["cuentas"])

    piezas = catalogo.leer(s.CATALOGO_PATH)
    db.add_all(Pieza(**vars(p)) for p in piezas)
    await db.flush()  # sin relaciones declaradas, el ORM no ordena los inserts por la llave foránea
    db.add_all(Existencia(codigo=p.codigo, almacen=a, cantidad=n)
               for p in piezas for a, n in catalogo.existencias(p.codigo).items())
    await db.flush()

    db.add_all(facturas(tiendas, date.today()))
    db.add_all(Regla(clave=c, nombre=n, descripcion=d, opciones=o, valor=v, dias=di)
               for c, n, d, o, v, di in REGLAS)
    db.add(SapEstado(id=1, en_linea=True))
    await db.commit()
    return True


async def _main() -> None:
    async with sesiones()() as db:
        hecho = await sembrar(db, reiniciar="--reiniciar" in sys.argv)
    print("Datos de la demo cargados" if hecho else "La base ya tenía datos; nada que hacer")


if __name__ == "__main__":
    asyncio.run(_main())
