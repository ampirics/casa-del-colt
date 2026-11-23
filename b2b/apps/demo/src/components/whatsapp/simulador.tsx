"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import * as RM from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, CheckCheck, ChevronDown, ChevronLeft, Circle, List, MoreVertical, SendHorizontal, Users } from "lucide-react";
import { useAhora, useConsola, siguienteIdPedido, creditoTienda, PORTAL_URL } from "@/datos/consola";
import { construirLineas, totales } from "@/datos/semilla";
import { buscarPieza, nombreCorto } from "@/datos/catalogo";
import { anios, buscarPorCodigo, detalleGrupo, fotoDe, MARCAS, modelos, piezasDe, SUGERENCIAS_CODIGO, textoExistencia } from "./bot";
import { ListaEventos, EnVivo } from "@/components/consola/eventos";
import { Reloj } from "@/components/shell/barra-consola";
import { ESTADOS_TEXTO } from "./textos";
import type { EstadoPedido } from "@/lib/contrato";
import { hora, rd, fechaCorta } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EASE_PISTA, EASE_SALIDA } from "@/lib/movimiento";

type Opcion = { id: string; texto: string; detalle?: string };
type Contenido =
  | { tipo: "texto"; texto: string }
  | { tipo: "lista"; texto: string; boton: string; titulo: string; opciones: Opcion[] }
  | { tipo: "pieza"; foto: string | null; titulo: string; ref: string; cantidad: number; opciones: { codigo: string; nombre: string; marca: string; precio: number; existencia: { texto: string; tono: "ok" | "alerta" | "neutro" } }[] }
  | { tipo: "resumen"; lineas: { texto: string; monto: number; porConfirmar: boolean }[]; subtotal: number; itbis: number; total: number; aviso: { tono: "ok" | "alerta" | "aviso"; texto: string } | null }
  | { tipo: "seguimiento"; pedido: string; pasos: { texto: string; estado: "hecho" | "actual" | "pendiente" }[]; pie: string }
  | { tipo: "cuenta"; titulo: string; filas: [string, string][]; pie?: string }
  | { tipo: "enlace"; url: string; titulo: string; detalle: string; externo?: boolean };

interface Mensaje {
  id: string;
  de: "bot" | "yo";
  fecha: string;
  contenido: Contenido;
  botones?: Opcion[];
}

type Paso = null | "rnc" | "confirmar_tienda" | "codigo_sms" | "nombre_tienda" | "codigo_pieza" | "cantidad";

interface Conversacion {
  mensajes: Mensaje[];
  paso: Paso;
  carrito: [string, number][];
  pendiente: { codigos: string[]; titulo: string } | null;
  registro: { cliente?: string; nombre?: string; rnc?: string };
  marca?: string;
}

type Nuevo = { contenido: Contenido; botones?: Opcion[] };

const NUEVO_NUMERO = "nuevo";
const VERDE = "#0B5E55";

const MENU: Opcion[] = [
  { id: "op:codigo", texto: "Consultar pieza por código" },
  { id: "op:vehiculo", texto: "Buscar por vehículo" },
  { id: "op:repetir", texto: "Repetir mi último pedido" },
  { id: "op:estado", texto: "Estado de mi pedido" },
  { id: "op:cuenta", texto: "Mi estado de cuenta" },
  { id: "op:vendedor", texto: "Hablar con mi vendedor" },
];

const listaMenu = (texto = "¿Qué necesitas?"): Nuevo => ({ contenido: { tipo: "lista", texto, boton: "Ver menú", titulo: "Menú LCDC Autopartes", opciones: MENU } });

function vacia(): Conversacion {
  return { mensajes: [], paso: null, carrito: [], pendiente: null, registro: {} };
}

export function SimuladorWhatsApp() {
  const { estado, enviar, ahora } = useConsola();
  const reloj = useAhora(15000);
  const reducir = useReducedMotion();
  const [seleccion, setSeleccion] = useState<string>(estado.tienda);
  const [chats, setChats] = useState<Record<string, Conversacion>>({});
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [hoja, setHoja] = useState<{ mensaje: string; titulo: string; opciones: Opcion[] } | null>(null);
  const [marcada, setMarcada] = useState<string | null>(null);
  const zona = useRef<HTMLDivElement>(null);
  const contador = useRef(0);
  const temporizador = useRef<number | null>(null);

  const conv = chats[seleccion] ?? vacia();
  const cliente = seleccion === NUEVO_NUMERO ? null : estado.clientes.find((c) => c.id === seleccion) ?? null;

  function fijar(cambio: (c: Conversacion) => Conversacion) {
    setChats((todos) => ({ ...todos, [seleccion]: cambio(todos[seleccion] ?? vacia()) }));
  }

  function mensaje(de: "bot" | "yo", n: Nuevo): Mensaje {
    contador.current += 1;
    return { id: `m-${contador.current}`, de, fecha: ahora(), contenido: n.contenido, botones: n.botones };
  }

  function decir(textoUsuario: string) {
    fijar((c) => ({ ...c, mensajes: [...c.mensajes, mensaje("yo", { contenido: { tipo: "texto", texto: textoUsuario } })] }));
  }

  function responder(nuevos: Nuevo[], cambios: Partial<Conversacion> = {}) {
    setEscribiendo(true);
    if (temporizador.current) window.clearTimeout(temporizador.current);
    const destino = seleccion;
    temporizador.current = window.setTimeout(() => {
      setEscribiendo(false);
      setChats((todos) => {
        const c = todos[destino] ?? vacia();
        return { ...todos, [destino]: { ...c, ...cambios, mensajes: [...c.mensajes, ...nuevos.map((n) => mensaje("bot", n))] } };
      });
    }, reducir ? 150 : 650);
  }

  useEffect(() => {
    if (chats[seleccion]?.mensajes.length) return;
    if (seleccion === NUEVO_NUMERO) {
      responder([{ contenido: { tipo: "texto", texto: "Hola. Este es el canal de pedidos de LCDC Autopartes. No encontramos este número en nuestras tiendas.\n\nEscribe el RNC de tu tienda para registrarte." } }], { paso: "rnc" });
      return;
    }
    if (!cliente) return;
    const contacto = cliente.usuarios[0]?.nombre.split(" ")[0] ?? "";
    const credito = creditoTienda(cliente, ahora());
    const extra = cliente.bloqueada
      ? `\n\nTu cuenta tiene ${rd(credito.bloqueo)} en facturas de más de 60 días. Puedes consultar piezas, pero para pedir a crédito primero hay que pagar.`
      : cliente.limite === 0
        ? "\n\nTu cuenta paga antes del despacho: al confirmar te enviamos el enlace de pago."
        : "";
    responder([{ contenido: { tipo: "texto", texto: `Hola${contacto ? `, ${contacto}` : ""}. Soy el bot de pedidos de LCDC Autopartes para ${cliente.nombre}. Pide por código o por vehículo, a cualquier hora.${extra}` } }, listaMenu()]);
  }, [seleccion]);

  useEffect(() => {
    zona.current?.scrollTo({ top: zona.current.scrollHeight, behavior: reducir ? "auto" : "smooth" });
  }, [conv.mensajes.length, escribiendo, reducir]);

  useEffect(() => () => {
    if (temporizador.current) window.clearTimeout(temporizador.current);
  }, []);

  function cambiarSeleccion(id: string) {
    setSeleccion(id);
    setHoja(null);
    if (id !== NUEVO_NUMERO) enviar({ tipo: "tienda", id });
  }

  function resumenCarrito(carrito: [string, number][]): Nuevo[] {
    if (!carrito.length) return [{ contenido: { tipo: "texto", texto: "Tu pedido está vacío. Agrega piezas por código o por vehículo." } }, listaMenu()];
    const lineas = construirLineas(carrito);
    const t = totales(lineas);
    let aviso: { tono: "ok" | "alerta" | "aviso"; texto: string } | null = null;
    if (cliente) {
      const credito = creditoTienda(cliente, ahora());
      if (cliente.bloqueada) aviso = { tono: "alerta", texto: `Tu cuenta está bloqueada por facturas de más de 60 días (${rd(credito.bloqueo)}). Paga para volver a pedir a crédito.` };
      else if (cliente.limite === 0) aviso = { tono: "aviso", texto: "Tu cuenta paga antes del despacho. Al confirmar te enviamos el enlace de pago." };
      else if (cliente.usado + t.total > cliente.limite) aviso = { tono: "alerta", texto: `Este pedido pasa tu disponible por ${rd(cliente.usado + t.total - cliente.limite, "siempre")}: entra en espera de aprobación de crédito.` };
      else aviso = { tono: "ok", texto: `Aviso de crédito: después de este pedido te quedan ${rd(cliente.limite - cliente.usado - t.total, "siempre")} disponibles de ${rd(cliente.limite)}.` };
    }
    const botones: Opcion[] = cliente?.bloqueada
      ? [{ id: "pagar", texto: "Pagar ahora" }, { id: "menu", texto: "Ver menú" }]
      : [{ id: "confirmar", texto: "Confirmar pedido" }, { id: "editar", texto: "Editar" }];
    return [
      {
        contenido: {
          tipo: "resumen",
          lineas: lineas.map((l) => {
            const p = buscarPieza(l.pieza.codigo);
            return { texto: `${l.cantidad} × ${p ? nombreCorto(p) : l.pieza.nombre} · ${l.pieza.marca}`, monto: l.subtotal, porConfirmar: l.por_confirmar };
          }),
          subtotal: t.subtotal,
          itbis: t.itbis,
          total: t.total,
          aviso,
        },
        botones,
      },
    ];
  }

  function tarjetaPieza(codigos: string[], cantidad: number, titulo: string): Nuevo {
    const piezas = codigos.map((c) => buscarPieza(c)!).filter(Boolean);
    const principal = piezas[0];
    return {
      contenido: {
        tipo: "pieza",
        foto: fotoDe(piezas),
        titulo,
        ref: `Ref. ${principal.marca} ${principal.referencia}`,
        cantidad,
        opciones: piezas.map((p) => ({ codigo: p.codigo, nombre: nombreCorto(p), marca: p.marca, precio: p.precio, existencia: textoExistencia(p.codigo) })),
      },
      botones: [
        ...piezas.slice(0, 2).map((p) => ({ id: `agregar:${p.codigo}:${cantidad}`, texto: `Agregar ${cantidad} × ${p.marca}` })),
        { id: "op:codigo", texto: "Buscar otra pieza" },
      ],
    };
  }

  function preguntarCantidad(codigos: string[], titulo: string) {
    responder(
      [
        {
          contenido: { tipo: "texto", texto: `¿Cuántas unidades de ${titulo}? Toca una opción o escribe la cantidad.` },
          botones: [1, 2, 4, 10].map((n) => ({ id: `cant:${n}`, texto: String(n) })),
        },
      ],
      { paso: "cantidad", pendiente: { codigos, titulo } },
    );
  }

  function accion(id: string, textoBoton: string) {
    decir(textoBoton);
    const [clave, ...resto] = id.split(":");
    const valor = resto.join(":");

    if (id === "menu" || id === "seguir") return responder([listaMenu(id === "seguir" ? "¿Qué más necesitas?" : undefined)], { paso: null });

    if (id === "op:codigo") {
      return responder(
        [{ contenido: { tipo: "texto", texto: "Escribe el código o la referencia de fábrica de la pieza." }, botones: SUGERENCIAS_CODIGO.map((c) => ({ id: `codigo:${c}`, texto: c })) }],
        { paso: "codigo_pieza" },
      );
    }
    if (clave === "codigo") return buscarCodigo(valor);

    if (id === "op:vehiculo") {
      return responder([{ contenido: { tipo: "texto", texto: "¿De qué marca es el vehículo?" }, botones: MARCAS.map((m) => ({ id: `marca:${m}`, texto: m })) }], { paso: null });
    }
    if (clave === "marca") {
      return responder(
        [{ contenido: { tipo: "lista", texto: `Elige el modelo de ${valor}:`, boton: "Ver modelos", titulo: `Modelos · ${valor}`, opciones: modelos(valor).map((m) => ({ id: `modelo:${valor}|${m.modelo}`, texto: m.modelo, detalle: `${m.piezas} piezas en catálogo` })) } }],
        { marca: valor },
      );
    }
    if (clave === "modelo") {
      const [marca, modelo] = valor.split("|");
      const grupos = anios(marca, modelo);
      if (grupos.length === 1) return mostrarPiezas(marca, grupos[0].grupo);
      return responder([{ contenido: { tipo: "lista", texto: `${modelo}: ¿de qué años?`, boton: "Ver años", titulo: `${marca} ${modelo}`, opciones: grupos.map((g) => ({ id: `grupo:${marca}|${g.grupo}`, texto: g.anios, detalle: `${g.piezas} piezas` })) } }]);
    }
    if (clave === "grupo") {
      const [marca, grupo] = valor.split("|");
      return mostrarPiezas(marca, grupo);
    }
    if (clave === "piezas") {
      const [marca, grupo, nombre] = valor.split("|");
      const g = piezasDe(marca, grupo).find((x) => x.nombre === nombre);
      if (!g) return responder([listaMenu("No encontré esa pieza. ¿Qué necesitas?")]);
      return preguntarCantidad(g.piezas.slice(0, 3).map((p) => p.codigo), `${g.nombre} · ${grupo}`);
    }
    if (clave === "cant") return elegirCantidad(Number(valor));

    if (clave === "agregar") {
      const [codigo, cantidad] = valor.split(":");
      const carrito: [string, number][] = [...conv.carrito.filter(([c]) => c !== codigo), [codigo, Number(cantidad)]];
      const t = totales(construirLineas(carrito));
      return responder(
        [{ contenido: { tipo: "texto", texto: `Agregado. Tu pedido tiene ${carrito.length} línea${carrito.length === 1 ? "" : "s"} · ${rd(t.subtotal, "siempre")} + ITBIS.` }, botones: [{ id: "seguir", texto: "Seguir pidiendo" }, { id: "resumen", texto: "Ver resumen" }] }],
        { carrito, paso: null, pendiente: null },
      );
    }

    if (id === "resumen") return responder(resumenCarrito(conv.carrito), { paso: null });

    if (id === "editar") {
      return responder([
        {
          contenido: {
            tipo: "lista",
            texto: "¿Qué línea quitamos?",
            boton: "Ver líneas",
            titulo: "Quitar una línea",
            opciones: [
              ...conv.carrito.map(([c, n]) => ({ id: `quitar:${c}`, texto: `${n} × ${buscarPieza(c) ? nombreCorto(buscarPieza(c)!) : c}`, detalle: c })),
              { id: "vaciar", texto: "Vaciar el pedido" },
            ],
          },
        },
      ]);
    }
    if (clave === "quitar") {
      const carrito = conv.carrito.filter(([c]) => c !== valor);
      return responder(resumenCarrito(carrito), { carrito });
    }
    if (id === "vaciar") return responder([{ contenido: { tipo: "texto", texto: "Listo, vacié tu pedido." } }, listaMenu()], { carrito: [] });

    if (id === "confirmar") return confirmar();

    if (id === "pagar" && cliente) {
      const credito = creditoTienda(cliente, ahora());
      return responder([
        { contenido: { tipo: "texto", texto: `Puedes pagar ${rd(credito.bloqueo || credito.vencido || cliente.usado)} con tarjeta en la página de pago. Al aprobarse, tu cuenta se desbloquea sola.` } },
        { contenido: { tipo: "enlace", url: "/consola/pasarela", titulo: "Pagar con tarjeta", detalle: "Página de pago · LCDC Autopartes" } },
      ]);
    }

    if (id === "op:repetir") {
      const ultimo = estado.pedidos.find((p) => p.tienda_id === seleccion && p.estado !== "rechazado");
      if (!ultimo) return responder([{ contenido: { tipo: "texto", texto: "Todavía no tienes pedidos por la plataforma." } }, listaMenu()]);
      const carrito = ultimo.lineas.map((l) => [l.pieza.codigo, l.cantidad] as [string, number]);
      return responder(
        [{ contenido: { tipo: "texto", texto: `Copié las ${carrito.length} líneas de tu pedido ${ultimo.id} del ${fechaCorta(ultimo.recibido)}. Revisa el resumen antes de confirmar.` }, botones: [{ id: "resumen", texto: "Ver resumen" }, { id: "seguir", texto: "Seguir pidiendo" }] }],
        { carrito },
      );
    }

    if (id === "op:estado") {
      const ultimo = estado.pedidos.find((p) => p.tienda_id === seleccion);
      if (!ultimo) return responder([{ contenido: { tipo: "texto", texto: "No encontramos pedidos de tu tienda todavía." } }, listaMenu()]);
      const camino: EstadoPedido[] = ["recibido", ...(ultimo.historial.some((h) => h.estado === "en_espera_de_credito") ? (["en_espera_de_credito"] as EstadoPedido[]) : []), "aprobado", "en_preparacion", "despachado", "entregado"];
      const actual = camino.indexOf(ultimo.estado);
      const pasos = camino.map((e, i) => {
        const registro = [...ultimo.historial].reverse().find((h) => h.estado === e);
        const estadoPaso: "hecho" | "actual" | "pendiente" = i < actual || (i === actual && e === "entregado") ? "hecho" : i === actual ? "actual" : "pendiente";
        return { texto: `${ESTADOS_TEXTO[e]}${registro ? ` · ${hora(registro.fecha)}` : ""}${e === "en_preparacion" && registro ? " · Duarte" : ""}`, estado: estadoPaso };
      });
      const porConfirmar = ultimo.lineas.filter((l) => l.por_confirmar).length;
      const pie = ultimo.estado === "rechazado"
        ? `Este pedido se rechazó${ultimo.motivo_rechazo ? `: ${ultimo.motivo_rechazo}` : "."}`
        : ultimo.en_cola
          ? "Está en la cola: entra a SAP en cuanto el sistema responda."
          : ultimo.orden_sap
            ? `Orden SAP ${ultimo.orden_sap}${porConfirmar ? ` · ${porConfirmar} línea${porConfirmar === 1 ? "" : "s"} por confirmar` : ""}.`
            : ultimo.motivo_espera === "pago_previo"
              ? "Espera tu pago para entrar a SAP."
              : ultimo.estado === "en_espera_de_credito"
                ? "Está en espera de aprobación de crédito."
                : "Lo estamos procesando.";
      return responder([{ contenido: { tipo: "seguimiento", pedido: ultimo.id, pasos, pie } }, listaMenu("¿Algo más?")]);
    }

    if (id === "op:cuenta" && cliente) {
      const credito = creditoTienda(cliente, ahora());
      const filas: [string, string][] =
        cliente.limite > 0
          ? [["Límite", rd(cliente.limite, "siempre")], ["Saldo", rd(cliente.usado, "siempre")], ["Disponible", rd(credito.disponible, "siempre")], ["Vencido", rd(credito.vencido, "siempre")]]
          : [["Crédito", "Sin crédito · paga antes del despacho"]];
      const nuevos: Nuevo[] = [
        { contenido: { tipo: "cuenta", titulo: `${cliente.nombre} · al ${fechaCorta(ahora())}`, filas, pie: cliente.bloqueada ? `Bloqueada: ${rd(credito.bloqueo)} con más de 60 días.` : "Ver facturas y pagar en el portal:" } },
        { contenido: { tipo: "enlace", url: `${PORTAL_URL}/cuenta`, titulo: "Portal LCDC Autopartes", detalle: "Estado de cuenta y facturas", externo: true } },
      ];
      return responder(cliente.bloqueada ? [...nuevos.slice(0, 1), { contenido: { tipo: "texto", texto: "¿Quieres pagar ahora para desbloquearte?" }, botones: [{ id: "pagar", texto: "Pagar ahora" }, { id: "menu", texto: "Ver menú" }] }] : [...nuevos, listaMenu("¿Algo más?")]);
    }

    if (id === "op:vendedor" && cliente) {
      const fuera = (() => {
        const h = new Date(new Date(ahora()).getTime() - 4 * 3_600_000).getUTCHours();
        return h < 7 || h >= 19;
      })();
      enviar({ tipo: "evento", evento: { fecha: ahora(), tipo: "WHATSAPP", texto: `Aviso a ${cliente.vendedor}: ${cliente.nombre} quiere hablar con su vendedor` } });
      return responder([{ contenido: { tipo: "texto", texto: `Tu vendedor es ${cliente.vendedor}. Le avisamos para que te escriba${fuera ? " en horario de oficina (7:00 a.m. – 7:00 p.m.)" : " en los próximos minutos"}.` } }, listaMenu("¿Algo más?")]);
    }

    if (id === "si_tienda") {
      const c = estado.clientes.find((x) => x.id === conv.registro.cliente);
      return responder([{ contenido: { tipo: "texto", texto: `Te enviamos un código de 6 dígitos por SMS al ${c?.usuarios[0]?.telefono ?? "teléfono registrado"}. Escríbelo aquí.` }, botones: [{ id: "sms:481927", texto: "481927" }] }], { paso: "codigo_sms" });
    }
    if (id === "no_tienda") return responder([{ contenido: { tipo: "texto", texto: "Entendido. Escribe el RNC correcto, sin guiones." } }], { paso: "rnc", registro: {} });
    if (clave === "sms") return terminarRegistro();
    if (clave === "rnc") return revisarRnc(valor);

    return responder([listaMenu("No tengo esa opción. ¿Qué necesitas?")]);
  }

  function mostrarPiezas(marca: string, grupo: string) {
    const grupos = piezasDe(marca, grupo);
    responder([{ contenido: { tipo: "lista", texto: `Piezas para ${marca} ${grupo}:`, boton: "Ver piezas", titulo: `Piezas · ${grupo}`, opciones: grupos.map((g) => ({ id: `piezas:${marca}|${grupo}|${g.nombre}`, texto: g.nombre, detalle: detalleGrupo(g) })) } }]);
  }

  function buscarCodigo(entrada: string) {
    const piezas = buscarPorCodigo(entrada);
    if (!piezas.length) {
      enviar({ tipo: "evento", evento: { fecha: ahora(), tipo: "WHATSAPP", texto: `Búsqueda sin resultado por WhatsApp: «${entrada}» · queda en demanda no atendida` } });
      return responder([{ contenido: { tipo: "texto", texto: `No encontramos «${entrada}» en el catálogo. Revisa el código o busca por vehículo.` }, botones: [{ id: "op:vehiculo", texto: "Buscar por vehículo" }, { id: "menu", texto: "Ver menú" }] }], { paso: "codigo_pieza" });
    }
    preguntarCantidad(piezas.map((p) => p.codigo), nombreCorto(piezas[0]));
  }

  function elegirCantidad(n: number) {
    if (!conv.pendiente) return responder([listaMenu()]);
    if (!Number.isInteger(n) || n < 1 || n > 200) return responder([{ contenido: { tipo: "texto", texto: "Escribe una cantidad entre 1 y 200." } }], { paso: "cantidad" });
    responder([tarjetaPieza(conv.pendiente.codigos, n, conv.pendiente.titulo)], { paso: null });
  }

  function revisarRnc(entrada: string) {
    const digitos = entrada.replace(/\D/g, "");
    if (digitos.length !== 9 && digitos.length !== 11) return responder([{ contenido: { tipo: "texto", texto: "El RNC lleva 9 u 11 dígitos. Escríbelo sin guiones." } }], { paso: "rnc" });
    const c = estado.clientes.find((x) => x.rnc.replace(/\D/g, "") === digitos);
    if (c) {
      return responder(
        [{ contenido: { tipo: "texto", texto: `Encontramos: ${c.razon_social} · ${c.ciudad} · Cliente ${c.codigo}.\n¿Es tu tienda?` }, botones: [{ id: "si_tienda", texto: "Sí, es mi tienda" }, { id: "no_tienda", texto: "No" }] }],
        { paso: "confirmar_tienda", registro: { cliente: c.id, rnc: digitos } },
      );
    }
    responder([{ contenido: { tipo: "texto", texto: "Ese RNC todavía no es cliente del Colt. ¿Cómo se llama tu tienda?" } }], { paso: "nombre_tienda", registro: { rnc: digitos } });
  }

  function terminarRegistro() {
    const numero = 393 + estado.solicitudes.length;
    const id = `SR-0${numero}`;
    const c = estado.clientes.find((x) => x.id === conv.registro.cliente);
    const nombre = c?.nombre ?? conv.registro.nombre ?? "Tienda nueva";
    enviar({ tipo: "solicitud", ahora: ahora(), id, tienda: nombre });
    responder([{ contenido: { tipo: "texto", texto: `Listo. Tu solicitud ${id} quedó pendiente de alta. LCDC Autopartes te avisa por aquí cuando tengas acceso, normalmente el mismo día hábil.` } }], { paso: null });
  }

  function confirmar() {
    if (!cliente || !conv.carrito.length) return responder(resumenCarrito(conv.carrito));
    const lineas = construirLineas(conv.carrito);
    const { total } = totales(lineas);
    const momento = ahora();
    if (cliente.bloqueada) {
      enviar({ tipo: "pedido/crear", ahora: momento, tienda: cliente.id, canal: "whatsapp", lineas: conv.carrito });
      return responder([{ contenido: { tipo: "texto", texto: "No pudimos crear el pedido: tu cuenta está bloqueada por facturas de más de 60 días." }, botones: [{ id: "pagar", texto: "Pagar ahora" }, { id: "menu", texto: "Ver menú" }] }]);
    }
    const id = siguienteIdPedido(estado.pedidos);
    const sinCredito = cliente.limite === 0;
    const pasa = !sinCredito && cliente.usado + total > cliente.limite;
    const caido = estado.sap.estado === "caido";
    enviar({ tipo: "pedido/crear", ahora: momento, tienda: cliente.id, canal: "whatsapp", lineas: conv.carrito });
    const detalle = sinCredito
      ? "Tu cuenta paga antes del despacho. Paga aquí y lo preparamos en cuanto se apruebe:"
      : caido
        ? "SAP no responde ahora mismo: tu pedido quedó guardado y entra solo en cuanto vuelva. No tienes que hacer nada."
        : pasa
          ? `Quedó en espera de aprobación de crédito: pasa tu disponible por ${rd(cliente.usado + total - cliente.limite, "siempre")}. Te avisamos por aquí.`
          : "Está aprobado y ya entró a SAP. Sale de la Duarte en horario de oficina.";
    const nuevos: Nuevo[] = [{ contenido: { tipo: "texto", texto: `Pedido ${id} recibido · ${rd(total, "siempre")}.\n\n${detalle}` } }];
    if (sinCredito) nuevos.push({ contenido: { tipo: "enlace", url: "/consola/pasarela", titulo: `Pagar ${rd(total, "siempre")}`, detalle: "Página de pago · LCDC Autopartes" } });
    nuevos.push({ contenido: { tipo: "texto", texto: "¿Algo más?" }, botones: [{ id: "op:estado", texto: "Estado de mi pedido" }, { id: "menu", texto: "Ver menú" }] });
    responder(nuevos, { carrito: [], paso: null });
  }

  function alEnviar(e: FormEvent) {
    e.preventDefault();
    const entrada = texto.trim();
    if (!entrada || escribiendo) return;
    setTexto("");
    decir(entrada);
    if (conv.paso === "rnc") return revisarRnc(entrada);
    if (conv.paso === "nombre_tienda") {
      if (entrada.length < 3) return responder([{ contenido: { tipo: "texto", texto: "Escribe el nombre de tu tienda." } }]);
      return responder([{ contenido: { tipo: "texto", texto: "Te enviamos un código de 6 dígitos por SMS a este número. Escríbelo aquí." }, botones: [{ id: "sms:481927", texto: "481927" }] }], { paso: "codigo_sms", registro: { ...conv.registro, nombre: entrada } });
    }
    if (conv.paso === "codigo_sms") {
      if (!/^\d{6}$/.test(entrada)) return responder([{ contenido: { tipo: "texto", texto: "El código lleva 6 dígitos." } }]);
      return terminarRegistro();
    }
    if (conv.paso === "codigo_pieza") return buscarCodigo(entrada);
    if (conv.paso === "cantidad") return elegirCantidad(Number(entrada));
    if (/^(hola|men[uú]|buenas)/i.test(entrada)) return responder([listaMenu()]);
    const piezas = buscarPorCodigo(entrada);
    if (piezas.length && seleccion !== NUEVO_NUMERO) return preguntarCantidad(piezas.map((p) => p.codigo), nombreCorto(piezas[0]));
    responder([listaMenu("Soy un bot sin IA: solo entiendo mis opciones. ¿Qué necesitas?")]);
  }

  const ultimoBot = [...conv.mensajes].reverse().find((m) => m.de === "bot")?.id;
  const sugerencias = conv.paso === "rnc" ? ["131482075", "132901142"] : conv.paso === "cantidad" ? ["6", "12", "24"] : conv.mensajes.length === 0 ? ["Hola"] : [];
  const opcionesTienda = useMemo(
    () => [
      ...estado.clientes.filter((c) => c.piloto).map((c) => ({ id: c.id, texto: c.nombre, detalle: c.bloqueada ? "bloqueada por atraso" : c.limite === 0 ? "sin crédito" : "con crédito" })),
      { id: NUEVO_NUMERO, texto: "Número nuevo", detalle: "sin registrar" },
    ],
    [estado.clientes],
  );
  const elegida = opcionesTienda.find((o) => o.id === seleccion);

  return (
    <div className="flex h-dvh flex-col bg-lienzo md:block md:h-auto md:min-h-dvh">
      <header className="zona-oscura sticky top-0 z-30 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 bg-black px-4 py-2.5 text-white md:min-h-16 md:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Volver al selector de cuentas">
          <span className="titular flex h-10 w-10 items-center justify-center rounded-[3px] bg-rojo-fuerte text-lg">W</span>
          <span className="leading-tight">
            <span className="titular block text-xl">WhatsApp simulado</span>
            <span className="hidden text-xs text-white/60 sm:block">Bot de pedidos sin IA · LCDC Autopartes</span>
          </span>
        </Link>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link href="/consola/control" className="hidden h-11 items-center rounded-md border border-white/15 px-3.5 text-sm font-semibold transition-colors hover:bg-white/10 sm:inline-flex">
            Consola
          </Link>
          <Link href="/" className="hidden h-11 items-center gap-2 rounded-md border border-white/15 px-3.5 text-sm font-semibold transition-colors hover:bg-white/10 md:inline-flex">
            <Users className="h-4 w-4" />
            Cuentas
          </Link>
          <RM.Root>
            <RM.Trigger className="inline-flex h-11 items-center gap-2 rounded-md border border-white/20 px-3.5 text-sm transition-colors hover:border-white/50">
              <span className="hidden text-white/60 sm:inline">Chatea como:</span>
              <span className="font-bold">{elegida?.texto}</span>
              <ChevronDown className="h-4 w-4" />
            </RM.Trigger>
            <RM.Portal>
              <RM.Content align="end" sideOffset={6} className="z-50 min-w-[260px] rounded-md border border-linea bg-white p-1 shadow-menu data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1">
                <RM.RadioGroup value={seleccion} onValueChange={cambiarSeleccion}>
                  {opcionesTienda.map((o) => (
                    <RM.RadioItem key={o.id} value={o.id} className="relative flex min-h-11 cursor-pointer select-none items-center rounded-[3px] py-2 pl-9 pr-3 outline-none data-[highlighted]:bg-lienzo">
                      <RM.ItemIndicator className="absolute left-3">
                        <Check className="h-4 w-4 text-rojo" strokeWidth={3} />
                      </RM.ItemIndicator>
                      <span>
                        <span className="block text-sm font-semibold">{o.texto}</span>
                        <span className="block text-xs text-texto-3">{o.detalle}</span>
                      </span>
                    </RM.RadioItem>
                  ))}
                </RM.RadioGroup>
              </RM.Content>
            </RM.Portal>
          </RM.Root>
          <span className="hidden sm:inline-flex">
            <Reloj />
          </span>
        </div>
      </header>

      <main className="mx-auto grid min-h-0 w-full max-w-[1440px] flex-1 gap-6 px-0 md:px-6 md:pb-10 md:pt-8 xl:grid-cols-[430px_minmax(0,1fr)]">
        <div className="mx-auto h-full min-h-0 w-full md:h-auto md:max-w-[430px]">
          <div className="relative flex h-full flex-col overflow-hidden bg-[#EAE4DC] md:h-[min(860px,calc(100dvh-140px))] md:rounded-[44px] md:border-[10px] md:border-black md:shadow-dialogo">
            <div className="flex items-center justify-between px-6 pb-1 pt-3 text-xs font-semibold text-white" style={{ backgroundColor: VERDE }}>
              <span className="cifra">{hora(reloj).replace(/\s?[ap]\.m\./, "")}</span>
              <span className="flex items-center gap-1.5" aria-hidden="true">
                <span>5G</span>
                <span className="flex items-end gap-[2px]">
                  {[4, 6, 8, 10].map((h) => (
                    <span key={h} className="w-[3px] rounded-[1px] bg-white" style={{ height: h }} />
                  ))}
                </span>
                <span className="relative ml-1 h-[10px] w-5 rounded-[2px] border border-white/90">
                  <span className="absolute inset-[1px] right-[4px] rounded-[1px] bg-white" />
                </span>
              </span>
            </div>
            <div className="flex items-center gap-3 px-3 pb-3 pt-1 text-white" style={{ backgroundColor: VERDE }}>
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              <span className="titular flex h-11 w-11 items-center justify-center rounded-full bg-black text-base">LC</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-lg font-bold">LCDC Autopartes</span>
                <span className="block text-xs text-white/75">Cuenta de empresa · bot de pedidos</span>
              </span>
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="bg-[#DCD5CC] py-2 text-center text-[11px] font-bold text-[#3B4A54]">SIMULADOR · sin IA · preguntas y botones predefinidos</div>

            <div ref={zona} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-4" aria-live="polite">
              {conv.mensajes.map((m) => (
                <Burbuja
                  key={m.id}
                  m={m}
                  activo={m.id === ultimoBot && !escribiendo}
                  alBoton={(o) => accion(o.id, o.texto)}
                  alLista={(c) => {
                    setMarcada(null);
                    setHoja({ mensaje: m.id, titulo: c.titulo, opciones: c.opciones });
                  }}
                />
              ))}
              <AnimatePresence>
                {escribiendo && (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex w-fit items-center gap-1.5 rounded-[12px] rounded-tl-[4px] bg-white px-4 py-3 shadow-[0_1px_1px_rgb(0_0_0/0.1)]" aria-label="El bot está escribiendo">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="h-2 w-2 animate-latido rounded-full bg-[#8696A0]" style={{ animationDelay: `${i * 160}ms` }} />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {sugerencias.length > 0 && (
              <div className="flex gap-2 overflow-x-auto px-3 pb-2">
                {sugerencias.map((s) => (
                  <button key={s} type="button" onClick={() => setTexto(s)} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-[#0373B5] shadow-[0_1px_1px_rgb(0_0_0/0.1)]">
                    {s}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={alEnviar} className="flex items-center gap-2 px-3 pb-4 pt-1">
              <label htmlFor="mensaje" className="sr-only">Escribe un mensaje</label>
              <input
                id="mensaje"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={conv.paso === "rnc" ? "Escribe el RNC" : conv.paso === "codigo_pieza" ? "Código o referencia" : conv.paso === "cantidad" ? "Cantidad" : conv.paso === "codigo_sms" ? "Código de 6 dígitos" : "Escribe un mensaje"}
                autoComplete="off"
                className="h-12 min-w-0 flex-1 rounded-full bg-white px-5 text-base text-[#111B21] placeholder:text-[#667781] focus:outline-none focus:ring-2 focus:ring-[#00A884]"
              />
              <button type="submit" disabled={!texto.trim() || escribiendo} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00A884] text-white transition-opacity disabled:opacity-60" aria-label="Enviar mensaje">
                <SendHorizontal className="h-5 w-5" />
              </button>
            </form>

            <AnimatePresence>
              {hoja && (
                <>
                  <motion.button
                    type="button"
                    aria-label="Cerrar la lista"
                    className="absolute inset-0 z-10 bg-black/35"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setHoja(null)}
                  />
                  <motion.div
                    role="dialog"
                    aria-label={hoja.titulo}
                    className="absolute inset-x-0 bottom-0 z-20 max-h-[78%] overflow-hidden rounded-t-[24px] bg-white"
                    initial={{ y: "100%" }}
                    animate={{ y: 0, transition: { duration: 0.36, ease: EASE_PISTA } }}
                    exit={{ y: "100%", transition: { duration: 0.2, ease: EASE_SALIDA } }}
                  >
                    <div className="flex justify-center pt-3">
                      <span className="h-1.5 w-12 rounded-full bg-[#C9CED2]" />
                    </div>
                    <h3 className="px-5 pb-2 pt-3 text-lg font-bold text-[#111B21]">{hoja.titulo}</h3>
                    <ul className="max-h-[calc(78vh-200px)] overflow-y-auto px-5 md:max-h-[440px]">
                      {hoja.opciones.map((o) => {
                        const sel = marcada === o.id;
                        return (
                          <li key={o.id} className="border-b border-[#E9EDEF] last:border-0">
                            <button type="button" onClick={() => setMarcada(o.id)} aria-pressed={sel} className="flex min-h-14 w-full items-center gap-3 py-3 text-left">
                              <span className="min-w-0 flex-1">
                                <span className="block text-base text-[#111B21]">{o.texto}</span>
                                {o.detalle && <span className="block text-sm text-[#667781]">{o.detalle}</span>}
                              </span>
                              <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors", sel ? "border-[#00A884]" : "border-[#8696A0]")}>
                                {sel && <motion.span layoutId="opcion-hoja" className="h-3 w-3 rounded-full bg-[#00A884]" />}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="p-4">
                      <button
                        type="button"
                        disabled={!marcada}
                        onClick={() => {
                          const o = hoja.opciones.find((x) => x.id === marcada);
                          setHoja(null);
                          if (o) accion(o.id, o.texto);
                        }}
                        className="h-12 w-full rounded-full bg-[#00A884] text-base font-bold text-white transition-opacity disabled:opacity-50"
                      >
                        Enviar
                      </button>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        <section className="hidden md:block">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="titular text-2xl">Lo que pasa por detrás</h2>
              <p className="text-sm text-texto-2">Cada mensaje del bot mueve la plataforma: pedidos, reglas, SAP y correo.</p>
            </div>
            <EnVivo />
          </div>
          <ListaEventos eventos={estado.eventos} limite={40} />
        </section>
      </main>
    </div>
  );
}

function Hora({ fecha, propio }: { fecha: string; propio: boolean }) {
  return (
    <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#667781]">
      {hora(fecha)}
      {propio && <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" aria-label="Leído" />}
    </span>
  );
}

function Burbuja({ m, activo, alBoton, alLista }: { m: Mensaje; activo: boolean; alBoton: (o: Opcion) => void; alLista: (c: Extract<Contenido, { tipo: "lista" }>) => void }) {
  const propio = m.de === "yo";
  const c = m.contenido;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: EASE_PISTA }}
      className={cn("flex flex-col gap-2", propio ? "items-end" : "items-start")}
    >
      <div
        className={cn(
          "max-w-[86%] rounded-[12px] px-3.5 pb-1.5 pt-2.5 text-[15px] leading-snug text-[#111B21] shadow-[0_1px_1px_rgb(0_0_0/0.1)]",
          propio ? "rounded-tr-[4px] bg-[#D9FDD3]" : "rounded-tl-[4px] bg-white",
          (c.tipo === "pieza" || c.tipo === "resumen") && "w-[86%]",
        )}
      >
        {c.tipo === "texto" && <p className="whitespace-pre-line">{c.texto}</p>}
        {c.tipo === "lista" && <p className="whitespace-pre-line">{c.texto}</p>}
        {c.tipo === "pieza" && (
          <div>
            {c.foto && (
              <span className="mb-2 block overflow-hidden rounded-[8px] bg-[#F0F2F5]">
                <img src={c.foto} alt="" className="h-36 w-full object-cover" loading="lazy" />
              </span>
            )}
            <p className="font-bold">{c.titulo}</p>
            <p className="text-sm text-[#667781]">
              {c.ref} · {c.cantidad} unidad{c.cantidad === 1 ? "" : "es"}
            </p>
            <ol className="mt-2 space-y-2">
              {c.opciones.map((o, i) => (
                <li key={o.codigo}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">
                      {i + 1}) {o.marca}
                    </span>
                    <span className="cifra font-bold">RD$ {o.precio.toLocaleString("en-US")}</span>
                  </div>
                  <p className={cn("text-sm", o.existencia.tono === "alerta" ? "text-[#C8102E]" : "text-[#667781]")}>
                    {o.codigo} · {o.existencia.texto}
                  </p>
                </li>
              ))}
            </ol>
            <p className="cifra mt-2 font-bold">
              {c.cantidad} × {c.opciones[0].marca} = {rd(c.opciones[0].precio * c.cantidad)}
            </p>
          </div>
        )}
        {c.tipo === "resumen" && (
          <div>
            <p className="font-bold">Resumen de tu pedido</p>
            <ul className="mt-1.5 space-y-1">
              {c.lineas.map((l) => (
                <li key={l.texto} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    {l.texto}
                    {l.porConfirmar && " *"}
                  </span>
                  <span className="cifra shrink-0 font-bold">{l.monto.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 space-y-0.5 border-t border-[#E9EDEF] pt-2">
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span className="cifra font-bold">{c.subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
              </p>
              <p className="flex justify-between">
                <span>ITBIS 18 %</span>
                <span className="cifra font-bold">{c.itbis.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
              </p>
              <p className="flex justify-between text-base font-bold">
                <span>Total RD$</span>
                <span className="cifra">{c.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
              </p>
            </div>
            {c.lineas.some((l) => l.porConfirmar) && <p className="mt-1.5 text-sm text-[#667781]">* Sin existencia hoy: entra como «por confirmar».</p>}
            {c.aviso && (
              <p
                className={cn(
                  "mt-2 rounded-[6px] px-3 py-2 text-sm font-semibold",
                  c.aviso.tono === "alerta" && "bg-[#FDE8E9] text-[#9B0D13]",
                  c.aviso.tono === "aviso" && "bg-[#FDF1D6] text-[#7A4A00]",
                  c.aviso.tono === "ok" && "bg-[#E7F5EC] text-[#14653A]",
                )}
              >
                {c.aviso.texto}
              </p>
            )}
          </div>
        )}
        {c.tipo === "seguimiento" && (
          <div>
            <p className="font-bold">Pedido {c.pedido}</p>
            <ul className="mt-1.5 space-y-1">
              {c.pasos.map((p) => (
                <li key={p.texto} className={cn("flex items-center gap-2", p.estado === "pendiente" && "text-[#667781]")}>
                  {p.estado === "hecho" && <Check className="h-4 w-4 text-[#14653A]" strokeWidth={3} aria-label="Hecho" />}
                  {p.estado === "actual" && <span className="h-3.5 w-3.5 rounded-full bg-[#111B21]" aria-label="Ahora" />}
                  {p.estado === "pendiente" && <Circle className="h-3.5 w-3.5" aria-label="Pendiente" />}
                  {p.texto}
                </li>
              ))}
            </ul>
            <p className="mt-2">{c.pie}</p>
          </div>
        )}
        {c.tipo === "cuenta" && (
          <div>
            <p className="font-bold">{c.titulo}</p>
            <dl className="mt-1.5 space-y-0.5">
              {c.filas.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt>{k}</dt>
                  <dd className="cifra text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            {c.pie && <p className="mt-2">{c.pie}</p>}
          </div>
        )}
        {c.tipo === "enlace" &&
          (c.externo ? (
            <a href={c.url} target="_blank" rel="noreferrer" className="block">
              <span className="block break-all text-[#0373B5] underline-offset-2 hover:underline">{c.url.replace(/^https?:\/\//, "")}</span>
              <span className="block text-sm text-[#667781]">
                {c.titulo} · {c.detalle}
              </span>
            </a>
          ) : (
            <Link href={c.url} className="block">
              <span className="block font-bold text-[#0373B5] underline-offset-2 hover:underline">{c.titulo}</span>
              <span className="block text-sm text-[#667781]">{c.detalle}</span>
            </Link>
          ))}
        <Hora fecha={m.fecha} propio={propio} />
      </div>
      {c.tipo === "lista" && (
        <button
          type="button"
          disabled={!activo}
          onClick={() => alLista(c)}
          className="flex h-12 w-[86%] items-center justify-center gap-2 rounded-[12px] bg-white text-base font-bold text-[#0373B5] shadow-[0_1px_1px_rgb(0_0_0/0.1)] transition-opacity disabled:opacity-55"
        >
          <List className="h-5 w-5" />
          {c.boton}
        </button>
      )}
      {m.botones?.map((b) => (
        <button
          key={b.id}
          type="button"
          disabled={!activo}
          onClick={() => alBoton(b)}
          className="h-12 w-[86%] rounded-[12px] bg-white text-base font-bold text-[#0373B5] shadow-[0_1px_1px_rgb(0_0_0/0.1)] transition-[opacity,transform] active:scale-[0.99] disabled:opacity-55"
        >
          {b.texto}
        </button>
      ))}
    </motion.div>
  );
}
