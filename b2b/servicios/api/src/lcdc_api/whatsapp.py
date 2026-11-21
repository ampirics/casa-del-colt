"""Bot de WhatsApp sin IA (SIM-WA-01 a 07): un menú de opciones y botones, con el mismo carrito y los mismos pedidos
que la app. La tienda se reconoce por el número que escribe; un número desconocido pasa por el registro con RNC.

Cada mensaje entra con texto (lo que se escribe) o boton (el id de un botón o de una opción de lista).
"""

import re
from dataclasses import dataclass, field

from sqlalchemy import delete, distinct, select
from sqlalchemy.ext.asyncio import AsyncSession

from lcdc_api import demanda, esquemas, eventos, pedidos, registro, reloj
from lcdc_api.catalogo import CATEGORIAS
from lcdc_api.config import get_settings
from lcdc_api.credito import bloqueada, disponible, usado
from lcdc_api.modelos import (
    TZ,
    Factura,
    LineaCarrito,
    Pedido,
    PedidoEvento,
    PedidoLinea,
    Pieza,
    Solicitud,
    Tienda,
    Usuario,
    Vendedor,
    WhatsappConversacion,
    WhatsappMensaje,
)
from lcdc_api.piezas import con_stock, factor_de, fijar_lista, foto_url, nivel, precio
from lcdc_api.rutas.carrito import armar

MENU = [("codigo", "Consultar pieza por código"), ("vehiculo", "Buscar por vehículo"),
        ("repetir", "Repetir mi último pedido"), ("estado_pedido", "Estado de mi pedido"),
        ("estado_cuenta", "Mi estado de cuenta"), ("vendedor", "Hablar con mi vendedor")]
PASOS = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"]
NOMBRES_PASO = {"recibido": "Recibido", "aprobado": "Aprobado", "en_preparacion": "En preparación",
                "despachado": "Despachado", "entregado": "Entregado"}
CODIGO = re.compile(r"^\s*([A-Za-z0-9][\w\-./]{2,})\s*(?:[xX×*]\s*(\d{1,4}))?\s*$")


def rd(monto) -> str:
    return f"RD$ {monto:,.2f}"


def _hora(momento) -> str:
    return momento.astimezone(TZ).strftime("%I:%M %p").lstrip("0").replace("AM", "a.m.").replace("PM", "p.m.")


@dataclass
class Salida:
    respuestas: list[esquemas.RespuestaWa] = field(default_factory=list)

    def decir(self, texto: str, **extra) -> None:
        self.respuestas.append(esquemas.RespuestaWa(texto=texto, **extra))


def _botones(*pares: tuple[str, str]) -> list[esquemas.BotonWa]:
    return [esquemas.BotonWa(id=i, texto=t) for i, t in pares]


class Bot:
    def __init__(self, db: AsyncSession, telefono: str):
        self.db, self.telefono = db, telefono
        self.salida = Salida()

    async def atender(self, texto: str | None, boton: str | None) -> list[esquemas.RespuestaWa]:
        conv = await self.db.get(WhatsappConversacion, self.telefono)
        if conv is None:
            conv = WhatsappConversacion(telefono=self.telefono, paso="inicio", datos={})
            self.db.add(conv)
        self.conv = conv
        self._guardar("cliente", texto or self._texto_boton(boton))
        self.usuario = await self.db.scalar(select(Usuario).where(Usuario.telefono == self.telefono,
                                                                  Usuario.activo).limit(1))
        if self.usuario is None:
            await self._sin_cuenta(texto, boton)
        else:
            self.tienda = await self.db.get(Tienda, self.usuario.tienda_id)
            fijar_lista(await factor_de(self.db, self.tienda))
            await self._con_cuenta(texto, boton)
        conv.actualizado = reloj.ahora()
        for r in self.salida.respuestas:
            self._guardar("bot", r.texto, r.model_dump(exclude={"texto"}, exclude_none=True))
        await self.db.commit()
        return self.salida.respuestas

    def _texto_boton(self, boton: str | None) -> str:
        for r in (self.conv.datos or {}).get("ultimos_botones", []):
            if r["id"] == boton:
                return r["texto"]
        return boton or ""

    def _guardar(self, de: str, texto: str, datos: dict | None = None) -> None:
        self.db.add(WhatsappMensaje(telefono=self.telefono, de=de, texto=texto, datos=datos or {},
                                    fecha=reloj.ahora()))

    def _paso(self, paso: str, **datos) -> None:
        self.conv.paso = paso
        self.conv.datos = {**(self.conv.datos or {}), **datos}

    def _recordar_botones(self) -> None:
        opciones = []
        for r in self.salida.respuestas:
            opciones += [b.model_dump() for b in r.botones or []]
            if r.lista:
                opciones += [{"id": o.id, "texto": o.titulo} for o in r.lista.opciones]
        self.conv.datos = {**(self.conv.datos or {}), "ultimos_botones": opciones}

    # --- Registro de un número desconocido --------------------------------------------------------

    async def _sin_cuenta(self, texto: str | None, boton: str | None) -> None:
        pendiente = await self.db.scalar(select(Solicitud).where(Solicitud.telefono == self.telefono,
                                                                 Solicitud.estado == "en_revision").limit(1))
        if pendiente:
            self.salida.decir(f"Tu solicitud {pendiente.id} sigue en revisión. LCDC Autopartes te avisa por aquí "
                              "cuando tengas acceso, normalmente el mismo día hábil.")
            return
        paso = self.conv.paso
        if paso == "rnc" and texto:
            try:
                t = await registro.buscar_rnc(self.db, texto)
            except pedidos.ErrorPedido:
                self.salida.decir("No encontramos ese RNC entre los clientes del Colt. Revísalo y escríbelo otra vez.")
                return
            self._paso("confirmar_tienda", rnc=t.rnc)
            self.salida.decir(f"Encontramos: {t.nombre} · {t.ciudad} · Cliente {t.codigo_sap}. ¿Es tu tienda?",
                              botones=_botones(("si", "Sí, es mi tienda"), ("no", "No")))
        elif paso == "confirmar_tienda" and boton in ("si", "no"):
            if boton == "no":
                self._paso("rnc")
                self.salida.decir("Escribe otra vez el RNC de tu tienda.")
            else:
                s = await registro.solicitar(self.db, self.conv.datos["rnc"],
                                             f"WhatsApp {registro.telefono_oculto(self.telefono)}",
                                             self.telefono, None, "whatsapp")
                self._paso("codigo", solicitud=s.id)
                demo = f" (demo: {s.codigo})" if get_settings().CONSOLA_DEMO else ""
                self.salida.decir(f"Te enviamos un código de 6 dígitos por SMS al "
                                  f"{registro.telefono_oculto(self.telefono)}. Escríbelo aquí.{demo}")
        elif paso == "codigo" and texto:
            s = await registro.una(self.db, self.conv.datos["solicitud"])
            try:
                await registro.verificar(self.db, s, texto)
            except pedidos.ErrorPedido as e:
                self.salida.decir(f"{e.mensaje}.")
                return
            self._paso("inicio")
            if s.estado == "aprobada":
                self.salida.decir("Listo. Ya tienes acceso: escribe «menú» para empezar.")
            else:
                self.salida.decir(f"Listo. Tu solicitud {s.id} quedó pendiente de alta. LCDC Autopartes te avisa por "
                                  "aquí cuando tengas acceso, normalmente el mismo día hábil.")
        else:
            self._paso("rnc")
            self.salida.decir("¡Hola! Somos LCDC Autopartes. No encontramos este número en nuestras tiendas. "
                              "Escribe el RNC de tu tienda para registrarte.")
        self._recordar_botones()

    # --- Tienda conocida ----------------------------------------------------------------------------

    async def _con_cuenta(self, texto: str | None, boton: str | None) -> None:
        manejo = {
            "codigo": self._pedir_codigo, "vehiculo": self._marcas, "repetir": self._repetir,
            "estado_pedido": self._estado_pedido, "estado_cuenta": self._estado_cuenta, "vendedor": self._vendedor,
            "seguir": self._menu, "menu": self._menu, "resumen": self._resumen, "confirmar": self._confirmar,
            "vaciar": self._vaciar,
        }
        if boton in manejo:
            await manejo[boton]()
        elif boton and boton.startswith("agregar:"):
            _, codigo, cantidad = boton.split(":")
            await self._agregar(codigo, int(cantidad))
        elif boton and boton.startswith("marca:"):
            await self._modelos(boton.removeprefix("marca:"))
        elif boton and boton.startswith("modelo:"):
            await self._anios(*boton.removeprefix("modelo:").split("|"))
        elif boton and boton.startswith("anio:"):
            await self._categorias(*boton.removeprefix("anio:").split("|"))
        elif boton and boton.startswith("cat:"):
            await self._piezas_de(*boton.removeprefix("cat:").split("|"))
        elif texto and texto.strip().lower() in ("menu", "menú", "hola", "buenas", "inicio"):
            await self._menu(saludo=texto.strip().lower() in ("hola", "buenas"))
        elif texto and CODIGO.match(texto) and (self.conv.paso == "codigo" or any(c.isdigit() for c in texto)):
            m = CODIGO.match(texto)
            await self._consultar(m.group(1), int(m.group(2) or 1))
        else:
            await self._menu(saludo=True)
        self._recordar_botones()

    async def _menu(self, saludo: bool = False) -> None:
        self._paso("menu")
        hola = f"¡Hola, {self.usuario.nombre.split()[0]}! " if saludo and self.usuario.nombre else ""
        self.salida.decir(f"{hola}¿Qué quieres hacer?", lista=esquemas.ListaWa(
            titulo="Menú LCDC Autopartes", boton="Ver opciones",
            opciones=[esquemas.OpcionWa(id=i, titulo=t) for i, t in MENU]))

    async def _pedir_codigo(self) -> None:
        self._paso("codigo")
        self.salida.decir("Escribe el código o la referencia de la pieza y la cantidad. Por ejemplo: LC101689 x4")

    async def _consultar(self, buscado: str, cantidad: int) -> None:
        buscado = buscado.strip()
        filas = (await self.db.execute(con_stock().where(
            (Pieza.codigo == buscado.upper()) | (Pieza.referencia.ilike(buscado)))
            .order_by(Pieza.precio).limit(1))).all()
        if not filas:
            demanda.registrar(self.db, self.tienda.id, f"Código {buscado}")
            self.salida.decir(f"No encontramos «{buscado}». Revisa el código o busca por vehículo.",
                              botones=_botones(("vehiculo", "Buscar por vehículo"), ("menu", "Volver al menú")))
            return
        p, _ = filas[0]
        # La pieza y sus alternativas: misma clase de pieza para el mismo vehículo.
        filtro = [Pieza.categoria == p.categoria, Pieza.nombre.ilike(f"{p.nombre.split()[0]} %")]
        filtro += ([Pieza.veh_marca == p.veh_marca, Pieza.veh_modelo == p.veh_modelo, Pieza.anio_desde == p.anio_desde]
                   if p.veh_marca else [Pieza.referencia == p.referencia])
        opciones = (await self.db.execute(con_stock().where(*filtro).order_by(Pieza.precio).limit(3))).all()
        if not any(x.codigo == p.codigo for x, _ in opciones):
            opciones = [(p, filas[0][1]), *opciones[:2]]
        lineas = []
        for i, (x, n) in enumerate(opciones, start=1):
            disp = {"disponible": f"Disponible · {n}", "pocas": f"Solo quedan {n}",
                    "sin": "Sin existencia · por confirmar"}[nivel(n)]
            lineas.append(f"{i}) {x.marca} — {rd(precio(x))} — {disp}")
        mas_barata = opciones[0][0]
        texto = (f"Ref. {p.referencia} · {cantidad} unidad{'es' if cantidad != 1 else ''}\n" + "\n".join(lineas)
                 + f"\n{cantidad} × {mas_barata.marca} = {rd(precio(mas_barata) * cantidad)}")
        self.salida.decir(texto, tarjeta=esquemas.TarjetaWa(tipo="producto", datos={
            "codigo": p.codigo, "foto": _foto(p)}),
            botones=_botones(*[(f"agregar:{x.codigo}:{cantidad}", f"Agregar {cantidad} × {x.marca}")
                               for x, _ in opciones[:3]]))
        self._paso("menu")

    async def _agregar(self, codigo: str, cantidad: int) -> None:
        if not await self.db.get(Pieza, codigo):
            await self._menu()
            return
        linea = await self.db.get(LineaCarrito, (self.usuario.usuario, codigo))
        if linea:
            linea.cantidad += cantidad
        else:
            self.db.add(LineaCarrito(usuario=self.usuario.usuario, codigo=codigo, cantidad=cantidad))
        await self.db.flush()
        c = await armar(self.db, self.usuario)
        n = len(c.lineas)
        self.salida.decir(f"Agregado. Tu pedido tiene {n} línea{'s' if n != 1 else ''} · {rd(c.subtotal)} + ITBIS.",
                          botones=_botones(("seguir", "Seguir pidiendo"), ("resumen", "Ver resumen")))

    async def _marcas(self) -> None:
        marcas = await self.db.scalars(select(distinct(Pieza.veh_marca)).where(Pieza.veh_marca.is_not(None))
                                       .order_by(Pieza.veh_marca))
        self.salida.decir("Elige la marca:", botones=_botones(*[(f"marca:{m}", m) for m in marcas]))

    async def _modelos(self, marca: str) -> None:
        modelos = await self.db.scalars(select(distinct(Pieza.veh_modelo)).where(Pieza.veh_marca == marca)
                                        .order_by(Pieza.veh_modelo))
        self.salida.decir("Elige el modelo:", lista=esquemas.ListaWa(
            titulo=f"Modelos {marca}", boton="Ver modelos",
            opciones=[esquemas.OpcionWa(id=f"modelo:{marca}|{m}", titulo=m) for m in modelos]))

    async def _anios(self, marca: str, modelo: str) -> None:
        rangos = (await self.db.execute(select(Pieza.anio_desde, Pieza.anio_hasta).distinct().where(
            Pieza.veh_marca == marca, Pieza.veh_modelo == modelo))).all()
        anios = sorted({a for d, h in rangos for a in range(d, h + 1)}, reverse=True)[:10]
        self.salida.decir("¿De qué año?", lista=esquemas.ListaWa(
            titulo=f"{marca} {modelo}", boton="Ver años",
            opciones=[esquemas.OpcionWa(id=f"anio:{marca}|{modelo}|{a}", titulo=str(a)) for a in anios]))

    def _del_vehiculo(self, marca: str, modelo: str, anio: str):
        return [Pieza.veh_marca == marca, Pieza.veh_modelo == modelo, Pieza.anio_desde <= int(anio),
                Pieza.anio_hasta >= int(anio)]

    async def _categorias(self, marca: str, modelo: str, anio: str) -> None:
        filas = (await self.db.execute(con_stock().where(*self._del_vehiculo(marca, modelo, anio)))).all()
        por_cat: dict[str, list] = {}
        for p, n in filas:
            por_cat.setdefault(p.categoria, []).append((p, n))
        opciones = []
        for cat, piezas in sorted(por_cat.items(), key=lambda x: CATEGORIAS[x[0]][0]):
            hay = [p for p, n in piezas if n > 0]
            detalle = (f"{len(piezas)} opciones desde {rd(min(precio(p) for p in hay))}" if hay
                       else "Sin existencia · por confirmar")
            opciones.append(esquemas.OpcionWa(id=f"cat:{marca}|{modelo}|{anio}|{cat}", titulo=CATEGORIAS[cat][0],
                                              detalle=detalle))
        if not opciones:
            self.salida.decir(f"No tenemos piezas para el {marca} {modelo} {anio}.",
                              botones=_botones(("vehiculo", "Otro vehículo"), ("menu", "Volver al menú")))
            return
        self.salida.decir("¿Qué pieza buscas?", lista=esquemas.ListaWa(titulo=f"Piezas · {modelo} {anio}",
                                                                       boton="Ver piezas", opciones=opciones[:10]))

    async def _piezas_de(self, marca: str, modelo: str, anio: str, cat: str) -> None:
        filas = (await self.db.execute(con_stock().where(*self._del_vehiculo(marca, modelo, anio),
                                                         Pieza.categoria == cat).order_by(Pieza.precio).limit(3))).all()
        def hay(n: int) -> str:
            return "Disponible" if n > 5 else f"Quedan {n}" if n else "Por confirmar"

        lineas = [f"{i}) {p.nombre} — {rd(precio(p))} — {hay(n)}" for i, (p, n) in enumerate(filas, start=1)]
        self.salida.decir(f"{modelo} {anio}:\n" + "\n".join(lineas),
                          botones=_botones(*[(f"agregar:{p.codigo}:1", f"Agregar {p.marca}") for p, _ in filas]))

    async def _resumen(self) -> None:
        c = await armar(self.db, self.usuario)
        if not c.lineas:
            self.salida.decir("Tu pedido está vacío.", botones=_botones(("codigo", "Consultar pieza"),
                                                                        ("menu", "Volver al menú")))
            return
        lineas = [f"{x.cantidad} × {x.pieza.nombre}{' *' if x.por_confirmar else ''} — {x.subtotal:,.2f}"
                  for x in c.lineas]
        texto = "Resumen de tu pedido\n" + "\n".join(lineas) + (
            f"\nSubtotal {c.subtotal:,.2f}\nITBIS 18 % {c.itbis:,.2f}\nTotal {rd(c.total)}")
        if any(x.por_confirmar for x in c.lineas):
            texto += "\n* Sin existencia hoy: entra como «por confirmar»."
        self.salida.decir(texto, tarjeta=esquemas.TarjetaWa(tipo="resumen", datos={"total": c.total}))
        if self.tienda.plazo_dias:
            libre = await disponible(self.db, self.tienda)
            despues = float(libre) - c.total
            aviso = (f"Aviso de crédito: después de este pedido te quedan {rd(despues)} disponibles de "
                     f"{rd(self.tienda.limite)}." if despues >= 0 else
                     f"Aviso de crédito: este pedido pasa tu disponible por {rd(-despues)}; crédito lo revisa.")
            self.salida.decir(aviso)
        self.salida.decir("¿Lo confirmas?", botones=_botones(("confirmar", "Confirmar pedido"), ("vaciar", "Vaciar")))

    async def _confirmar(self) -> None:
        filas = (await self.db.scalars(select(LineaCarrito).where(LineaCarrito.usuario == self.usuario.usuario))).all()
        try:
            p = await pedidos.crear(self.db, self.usuario, "whatsapp", [(x.codigo, x.cantidad) for x in filas])
        except pedidos.ErrorPedido as e:
            self.salida.decir(f"No pudimos enviar el pedido: {e.mensaje}.",
                              botones=_botones(("estado_cuenta", "Mi estado de cuenta"), ("menu", "Volver al menú")))
            return
        await self.db.execute(delete(LineaCarrito).where(LineaCarrito.usuario == self.usuario.usuario))
        eventos.registrar(self.db, "whatsapp", f"{self.tienda.nombre} confirmó {p.id} por WhatsApp")
        await self.db.commit()
        await pedidos.procesar_cola(solo=p.numero)
        await self.db.refresh(p)
        [e] = await pedidos.a_esquemas(self.db, [p])
        espera = " Espera aprobación de crédito." if p.estado == "en_espera_de_credito" else ""
        por_conf = f" · {e.por_confirmar} por confirmar" if e.por_confirmar else ""
        self.salida.decir(
            f"Pedido confirmado\n{p.id} · Recibido {_hora(p.recibido)}\nEl almacén {p.almacen} lo procesa a primera "
            f"hora. Te avisamos por aquí cuando salga.{espera}\nLíneas: {len(e.lineas)}{por_conf}\nTotal: "
            f"{rd(p.total)}\nEntrega: próximo día hábil · ruta {self.tienda.ciudad}",
            tarjeta=esquemas.TarjetaWa(tipo="pedido", datos={"id": p.id, "estado": p.estado, "total": e.total}),
            botones=_botones(("estado_pedido", "Estado de mi pedido"), ("menu", "Volver al menú")))

    async def _vaciar(self) -> None:
        await self.db.execute(delete(LineaCarrito).where(LineaCarrito.usuario == self.usuario.usuario))
        self.salida.decir("Listo, vaciamos tu pedido.")
        await self._menu()

    async def _repetir(self) -> None:
        p = await self.db.scalar(select(Pedido).where(Pedido.tienda_id == self.tienda.id, Pedido.estado != "rechazado")
                                 .order_by(Pedido.recibido.desc()).limit(1))
        if p is None:
            self.salida.decir("Todavía no tienes pedidos para repetir.")
            return
        for x in await self.db.scalars(select(PedidoLinea).where(PedidoLinea.pedido == p.numero)):
            linea = await self.db.get(LineaCarrito, (self.usuario.usuario, x.codigo))
            if linea:
                linea.cantidad += x.cantidad
            else:
                self.db.add(LineaCarrito(usuario=self.usuario.usuario, codigo=x.codigo, cantidad=x.cantidad))
        await self.db.flush()
        self.salida.decir(f"Copiamos tu pedido {p.id}.")
        await self._resumen()

    async def _estado_pedido(self) -> None:
        p = await self.db.scalar(select(Pedido).where(Pedido.tienda_id == self.tienda.id)
                                 .order_by(Pedido.recibido.desc()).limit(1))
        if p is None:
            self.salida.decir("No tienes pedidos todavía.")
            return
        fechas = {e.estado: e.fecha for e in await self.db.scalars(
            select(PedidoEvento).where(PedidoEvento.pedido == p.numero))}
        if p.estado in ("rechazado", "en_espera_de_credito"):
            lineas = [f"● {'Rechazado' if p.estado == 'rechazado' else 'En espera de aprobación de crédito'}"]
        else:
            actual = PASOS.index(p.estado)
            lineas = []
            for i, paso in enumerate(PASOS):
                marca = "✔" if i < actual or paso == "entregado" == p.estado else "●" if i == actual else "○"
                cuando = f" · {_hora(fechas[paso])}" if paso in fechas else ""
                donde = f" · {p.almacen}" if paso == "en_preparacion" and i == actual else ""
                lineas.append(f"{marca} {NOMBRES_PASO[paso]}{donde}{cuando}")
        conf = await self.db.scalar(select(PedidoLinea).where(PedidoLinea.pedido == p.numero,
                                                               PedidoLinea.por_confirmar).limit(1))
        cola = f"Orden SAP {p.orden_sap}" if p.orden_sap else "Todavía no entra a SAP"
        self.salida.decir(f"Pedido {p.id}\n" + "\n".join(lineas) + f"\n{cola}"
                          + (" · hay líneas por confirmar." if conf else "."),
                          botones=_botones(("menu", "Volver al menú")))

    async def _estado_cuenta(self) -> None:
        t = self.tienda
        if not t.plazo_dias:
            texto = f"{t.nombre}: pagas de contado antes del despacho."
        else:
            hoy = reloj.hoy()
            vencido = sum(f.saldo for f in await self.db.scalars(select(Factura).where(
                Factura.tienda_id == t.id, Factura.tipo == "factura", Factura.saldo > 0, Factura.vence < hoy)))
            en_uso = await usado(self.db, t)
            texto = (f"{t.nombre} · al {hoy:%d/%m}\nLímite: {rd(t.limite)}\nSaldo: {rd(en_uso)}\n"
                     f"Disponible: {rd(t.limite - en_uso)}\nVencido: {rd(vencido)}")
            if await bloqueada(self.db, t):
                texto += "\nTu cuenta está bloqueada por facturas atrasadas: paga para seguir pidiendo a crédito."
        self.salida.decir(texto + "\nVer facturas y pagar en el portal:", enlace=esquemas.EnlaceWa(
            url=f"{get_settings().PORTAL_URL}/cuenta", titulo="Estado de cuenta · LCDC Autopartes"))

    async def _vendedor(self) -> None:
        v = await self.db.get(Vendedor, self.tienda.vendedor)
        eventos.registrar(self.db, "whatsapp", f"{self.tienda.nombre} pidió hablar con {v.nombre}", destacado=True)
        self.salida.decir(f"Tu vendedor es {v.nombre} ({v.ruta}). Le avisamos que quieres hablar; te escribe por aquí.",
                          enlace=esquemas.EnlaceWa(url=f"https://wa.me/1{v.telefono}",
                                                   titulo=f"Escribirle a {v.nombre}"))


def _foto(p: Pieza) -> str | None:
    return foto_url(p.fotos[0]) if p.fotos else None


async def conversacion(db: AsyncSession, telefono: str, desde: int = 0) -> list[esquemas.MensajeWa]:
    filas = await db.scalars(select(WhatsappMensaje).where(WhatsappMensaje.telefono == telefono,
                                                           WhatsappMensaje.id > desde).order_by(WhatsappMensaje.id))
    return [esquemas.MensajeWa(id=m.id, de=m.de, texto=m.texto, fecha=m.fecha.astimezone(TZ), **m.datos)
            for m in filas]

