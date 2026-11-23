"""Historia de la demo: tres meses de pedidos, los pedidos de hoy, las facturas, devoluciones y demanda.

Todo sale del catálogo real y de datos/, con semilla fija, relativo al día en que se siembra. Cuadra con
datos/tiendas.json: las facturas pendientes más los pedidos abiertos suman lo usado de cada tienda.
"""

import random
from datetime import datetime, time, timedelta
from decimal import Decimal

from fpdf import FPDF
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api.config import get_settings
from lcdc_api.modelos import (
    TZ,
    Archivo,
    Demanda,
    Devolucion,
    Factura,
    Notificacion,
    Pago,
    Pedido,
    PedidoEvento,
    PedidoLinea,
    Pieza,
    SapOrden,
    SapVentaCalle,
    Tienda,
)
from lcdc_api.pedidos import es_fuera_de_horario, impuestos

RECORRIDO = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"]
DESFASE = [timedelta(0), timedelta(minutes=12), timedelta(hours=8, minutes=30), timedelta(hours=13),
           timedelta(hours=20)]
NO_SE_VENDEN = [  # marcas que el Colt no trabaja: piden y no hay
    ("Bomba de agua Ford Ranger 2.2", ["rap", "nortenos", "santiago", "rap", "nortenos", "rap", "santiago"]),
    ("Filtro de aire Toyota Hilux 2.4", ["rap", "kyp", "kyp", "rap"]),
    ("Correa de tiempo Kia Sportage 2019", ["nortenos", "nortenos", "santiago"]),
    ("Pastillas de freno Nissan Frontier 2018", ["kyp", "kyp"]),
]


def _comprobante(monto: Decimal) -> bytes:
    """Un comprobante de transferencia de ejemplo, para que el backoffice tenga qué mostrar."""
    doc = FPDF(format=(105, 148))  # A6
    doc.add_page()
    doc.set_font("helvetica", "B", 12)
    doc.cell(0, 8, "Banco de la demo", new_x="LMARGIN", new_y="NEXT")
    doc.set_font("helvetica", "", 9)
    for linea in ("Comprobante de transferencia (ejemplo)", "Origen: Repuestos Norteños · cta. ****4410",
                  "Destino: La Casa del Colt, SRL · cta. 000-000000-0", f"Monto: RD$ {monto:,.2f}",
                  "Referencia: 7781203"):
        doc.cell(0, 6, linea, new_x="LMARGIN", new_y="NEXT")
    return bytes(doc.output())


def _cuando(dia: datetime, hora: int, minuto: int, ahora: datetime) -> datetime:
    t = datetime.combine(dia.date(), time(hora, minuto), TZ)
    return t if t < ahora else t - timedelta(days=1)


class Historia:
    def __init__(self, db: AsyncSession, piezas: list[Pieza], stock: dict[str, int], ahora: datetime):
        self.db, self.ahora = db, ahora
        self.piezas = {p.codigo: p for p in piezas}
        self.stock = stock
        self.hay = sorted(c for c, n in stock.items() if n > 10)
        self.facturas: list[tuple[Factura, Pedido | None]] = []
        self.abiertos: dict[str, Decimal] = {}

    async def pedido(self, t: Tienda, canal: str, cuando: datetime, items: list[tuple[str, int]], estado: str,
                     en_sap: bool = True) -> Pedido:
        subtotal = sum((self.piezas[c].precio * n for c, n in items), Decimal(0))
        itbis, total = impuestos(subtotal)
        p = Pedido(tienda_id=t.id, usuario=f"dueno@{t.id}.demo", canal=canal, estado=estado, recibido=cuando,
                   fuera_de_horario=es_fuera_de_horario(cuando), almacen="Duarte", nota=None,
                   subtotal=subtotal, itbis=itbis, total=total, entrega="ruta",
                   forma_pago="credito" if t.plazo_dias else "contado")
        self.db.add(p)
        await self.db.flush()
        self.db.add_all(PedidoLinea(pedido=p.numero, codigo=c, cantidad=n, precio=self.piezas[c].precio,
                                    por_confirmar=n > self.stock[c]) for c, n in items)
        pasos = [estado] if estado == "en_espera_de_credito" else RECORRIDO[:RECORRIDO.index(estado) + 1]
        self.db.add_all(PedidoEvento(pedido=p.numero, estado=e, fecha=cuando + d)
                        for e, d in zip(pasos, DESFASE, strict=False))
        if en_sap:
            o = SapOrden(num_at_card=p.id, card_code=t.id, vendedor=t.vendedor, fecha=cuando,
                         comentarios=f"Pedido B2B {p.id} · {canal}",
                         lineas=[{"ItemCode": c, "Quantity": n, "UnitPrice": float(self.piezas[c].precio),
                                  "WarehouseCode": "Duarte"} for c, n in items], total=total)
            self.db.add(o)
            await self.db.flush()
            p.orden_sap = str(o.doc_num)
        return p

    def factura(self, t: Tienda, fecha, monto: Decimal, saldo: Decimal, p: Pedido | None = None,
                tipo: str = "factura") -> Factura:
        f = Factura(numero="", tienda_id=t.id, tipo=tipo, fecha=fecha,
                    vence=fecha + timedelta(days=t.plazo_dias if tipo == "factura" else 0), monto=monto, saldo=saldo,
                    pedido=p.numero if p else None)
        self.facturas.append((f, p if tipo == "factura" else None))
        return f

    async def tienda(self, t: Tienda) -> None:
        rng = random.Random(f"historia-{t.id}")
        habituales = rng.sample(self.hay, 4)
        ultimo = None
        for meses in (3, 2, 1):
            dia = self.ahora - timedelta(days=30 * meses - rng.randint(0, 4))
            cuando = _cuando(dia, rng.choice([9, 10, 11, 15, 16, 22]), rng.choice([5, 20, 40]), self.ahora)
            items = [(c, rng.randint(2, 6)) for c in habituales] + [(rng.choice(self.hay), rng.randint(1, 3))]
            items = list(dict(items).items())
            p = await self.pedido(t, rng.choice(["app", "web", "whatsapp"]), cuando, items, "entregado")
            self.factura(t, (cuando + timedelta(days=1)).date(), p.total, Decimal(0), p)
            ultimo = (p, items)
        # Nota de crédito ya aplicada en la última factura: una unidad de la última línea.
        p, items = ultimo
        codigo, _ = items[-1]
        _, monto = impuestos(self.piezas[codigo].precio)
        self.factura(t, (p.recibido + timedelta(days=6)).date(), monto, Decimal(0), p, tipo="nota_credito")
        self.ultimo_historico = ultimo

    async def hoy(self, tiendas: dict[str, Tienda]) -> None:
        rng = random.Random("historia-hoy")
        hoy = self.ahora
        rap, nortenos, kyp = tiendas["rap"], tiendas["nortenos"], tiendas["kyp"]
        # Rap pidió anoche a las 11:40 por la app; ya está en preparación en la Duarte.
        p = await self.pedido(rap, "app", _cuando(hoy - timedelta(days=1), 23, 40, hoy),
                              [(c, rng.randint(2, 4)) for c in rng.sample(self.hay, 2)], "en_preparacion")
        self.abiertos["rap"] = p.total
        # Norteños pidió por WhatsApp a las 3:10 a.m., aprobado.
        p = await self.pedido(nortenos, "whatsapp", _cuando(hoy, 3, 10, hoy),
                              [(c, rng.randint(1, 3)) for c in rng.sample(self.hay, 3)], "aprobado")
        self.abiertos["nortenos"] = p.total
        # Y uno grande por la web que pasa de su disponible: espera a crédito y no está en SAP.
        disponible = nortenos.limite - nortenos.usado
        caras = sorted(self.hay, key=lambda c: -self.piezas[c].precio)[:6]
        items, total = [], Decimal(0)
        for c in caras:
            n = 10
            items.append((c, n))
            total += self.piezas[c].precio * n * Decimal("1.18")
            if total > disponible + 5000:
                break
        await self.pedido(nortenos, "web", _cuando(hoy, 0, 15, hoy), items, "en_espera_de_credito", en_sap=False)
        # KyP no tiene crédito: SAP lo facturó de contado y falta el pago para despacharlo.
        p = await self.pedido(kyp, "app", _cuando(hoy, 7, 40, hoy),
                              [(c, rng.randint(1, 4)) for c in rng.sample(self.hay, 2)], "aprobado")
        self.factura(kyp, p.recibido.date(), p.total, p.total, p)

    def pendientes(self, t: Tienda) -> None:
        """Facturas sin pagar que traen de SAP: suman lo usado menos los pedidos abiertos de hoy."""
        rng = random.Random(t.id)
        resto = t.usado - self.abiertos.get(t.id, Decimal(0))
        if resto <= 0:
            return
        pesos = [rng.uniform(0.5, 1.5) for _ in range(4)]
        montos = [(resto * Decimal(w / sum(pesos))).quantize(Decimal("0.01")) for w in pesos[:-1]]
        montos.append(resto - sum(montos))
        for i, monto in enumerate(montos):
            dias = 75 if t.bloqueada and i == 0 else rng.randint(2, 25)
            self.factura(t, self.ahora.date() - timedelta(days=dias), monto, monto)

    def devoluciones(self, ultimos: dict[str, tuple[Pedido, list]], numeros: dict[int, str]) -> None:
        for tienda, (indice, cantidad, estado, motivo, dias) in {
            "rap": (0, 1, "en_revision", "No corresponde a la versión del vehículo", 2),
            "nortenos": (1, 2, "recibida", "Llegó con defecto de fábrica", 1),
        }.items():
            p, items = ultimos[tienda]
            self.db.add(Devolucion(tienda_id=tienda, usuario=f"dueno@{tienda}.demo", factura=numeros[p.numero],
                                   codigo=items[indice][0], cantidad=cantidad, motivo=motivo, foto_url=None,
                                   estado=estado, creada=self.ahora - timedelta(days=dias)))

    def demanda(self) -> None:
        rng = random.Random("historia-demanda")
        for descripcion, tiendas in NO_SE_VENDEN:
            for i, tienda in enumerate(tiendas):
                # La primera de cada una fue anoche: la ve el asistente del Colt.
                fecha = (_cuando(self.ahora - timedelta(days=1), 23, 5 + i, self.ahora) if i == 0
                         else self.ahora - timedelta(days=rng.randint(2, 25), hours=rng.randint(0, 12)))
                self.db.add(Demanda(fecha=fecha, tienda_id=tienda, descripcion=descripcion, en_catalogo=False))
        agotadas = sorted(c for c, n in self.stock.items() if n == 0)[:2]
        for codigo, veces in zip(agotadas, (3, 2), strict=False):
            for _ in range(veces):
                self.db.add(Demanda(fecha=self.ahora - timedelta(days=rng.randint(1, 20)),
                                    tienda_id=rng.choice(["rap", "nortenos", "kyp"]),
                                    descripcion=self.piezas[codigo].nombre, codigo=codigo, en_catalogo=True))

    async def pagos(self) -> None:
        """Cada factura vieja se pagó; Norteños mandó una transferencia que falta validar (BO-22)."""
        rng = random.Random("historia-pagos")
        for f, _ in sorted(self.facturas, key=lambda x: x[0].numero):
            if f.tipo != "factura" or f.saldo > 0:
                continue
            metodo = rng.choice(["tarjeta", "transferencia"])
            self.db.add(Pago(tienda_id=f.tienda_id, usuario=f"dueno@{f.tienda_id}.demo", metodo=metodo,
                             monto=f.monto, estado="aprobado", facturas=[f.numero], comprobante_url=None,
                             creado=datetime.combine(f.fecha + timedelta(days=rng.randint(5, 25)), time(10), TZ),
                             autorizacion=f"{rng.randint(0, 999999):06d}" if metodo == "tarjeta" else None,
                             detalle="Aplicado en SAP"))
        pendiente = next(f for f, _ in sorted(self.facturas, key=lambda x: x[0].fecha)
                         if f.tienda_id == "nortenos" and f.tipo == "factura" and f.saldo > 0)
        nombre = "comprobante-demo-nortenos.pdf"
        self.db.add(Archivo(nombre=nombre, tipo="application/pdf", subido_por="dueno@nortenos.demo",
                            datos=_comprobante(pendiente.saldo), fecha=self.ahora - timedelta(hours=3)))
        self.db.add(Pago(tienda_id="nortenos", usuario="dueno@nortenos.demo", metodo="transferencia",
                         monto=pendiente.saldo, estado="por_validar", facturas=[pendiente.numero],
                         comprobante_url=f"{get_settings().API_URL}/v1/archivos/{nombre}",
                         creado=self.ahora - timedelta(hours=3), autorizacion=None,
                         detalle="Transferencia Banco de la demo · ref. 7781203"))

    def avisos(self, ultimos: dict[str, tuple[Pedido, list]], numeros: dict[int, str]) -> None:
        for tienda, (p, _) in ultimos.items():
            cuando = p.recibido + timedelta(days=1)
            self.db.add(Notificacion(tienda_id=tienda, tipo="factura_generada", titulo=f"Factura {numeros[p.numero]}",
                                     texto=f"Por RD$ {p.total:,.2f} del pedido {p.id}.", fecha=cuando, leida=True,
                                     ref_tipo="factura", ref_id=numeros[p.numero]))
            self.db.add(Notificacion(tienda_id=tienda, tipo="pedido_entregado", titulo=f"{p.id} entregado",
                                     texto="Recibiste tu pedido.", fecha=cuando, leida=True,
                                     ref_tipo="pedido", ref_id=p.id))
        self.db.add(Notificacion(tienda_id="rap", tipo="pedido_en_preparacion", titulo="Tu pedido de anoche va",
                                 texto="Está en preparación en el almacén Duarte.",
                                 fecha=self.ahora - timedelta(hours=1), leida=False, ref_tipo=None, ref_id=None))

    def sap(self, piloto: dict) -> None:
        """Lo que SAP ya tenía: los pagos recibidos de las facturas viejas y las ventas de calle de cada vendedor."""
        rng = random.Random("historia-sap")
        for p in self.db.new:
            if isinstance(p, Pago) and p.estado == "aprobado":
                p.sap_doc = "migrado"
        for meses in (0, 1):
            mes = (self.ahora.replace(day=1) - timedelta(days=28 * meses)).strftime("%Y-%m")
            for codigo in ("5", "6", "7", "8", "9", "10", "11", "12"):
                self.db.add(SapVentaCalle(vendedor=codigo, mes=mes,
                                          monto=Decimal(rng.randint(60, 320) * 1000 + rng.randint(0, 99) * 10)))

    async def numerar(self) -> dict[int, str]:
        """Numera facturas y notas por fecha, como saldrían de SAP, y las enlaza con su pedido."""
        numeros = {}
        for i, (f, p) in enumerate(sorted(self.facturas, key=lambda x: (x[0].fecha, x[0].tipo)), start=45001):
            f.numero = f"{'F' if f.tipo == 'factura' else 'NC'}-{i:07d}"
            self.db.add(f)
            if p is not None:
                p.factura = f.numero
                numeros[p.numero] = f.numero
        await self.db.flush()
        return numeros


async def sembrar_historia(db: AsyncSession, tiendas: list[Tienda], piezas: list[Pieza],
                           stock: dict[str, int], ahora: datetime) -> None:
    h = Historia(db, piezas, stock, ahora)
    piloto = {t.id: t for t in tiendas if t.piloto}
    ultimos = {}
    for t in piloto.values():
        await h.tienda(t)
        ultimos[t.id] = h.ultimo_historico
    await h.hoy(piloto)
    for t in piloto.values():
        h.pendientes(t)
    numeros = await h.numerar()
    h.devoluciones(ultimos, numeros)
    h.demanda()
    await h.pagos()
    h.avisos(ultimos, numeros)
    h.sap(piloto)
