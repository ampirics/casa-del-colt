"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { datosIniciales, construirLineas, totales, enRD, SEMILLA_PEDIDOS } from "./semilla";
import { buscarPieza, nombreCorto } from "./catalogo";
import type { Canal, EstadoPedido } from "@/lib/contrato";
import type { Cliente, DevolucionBO, EstadoSAP, PedidoBO } from "@/lib/mayoreo";
import { diasEntre, fechaAIso, fueraDeHorario, horaLocal, inicioDelDia, rd, sumarMinutos } from "@/lib/formato";

export const INICIO_DEMO = enRD("2026-11-19T23:41");
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";
export const BACKOFFICE_URL = process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? "http://localhost:4120";
export const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:4110";
export const MAILPIT_URL = process.env.NEXT_PUBLIC_MAILPIT_URL ?? "http://localhost:4160";

const CLAVE_GUARDADO = "lcdc-demo-consola-v1";
const REINTENTOS_MIN = [1, 2, 4, 8, 16];

export type TipoEvento = "APP" | "PEDIDO" | "REGLA" | "SAP" | "WHATSAPP" | "CORREO" | "CREDITO" | "ALMACEN" | "PAGO" | "RELOJ";

export interface Evento {
  id: string;
  fecha: string;
  tipo: TipoEvento;
  texto: string;
  error?: boolean;
}

export interface EntradaCola {
  pedido: string;
  tienda: string;
  entro: string;
  intentos: number;
  proximo: string;
  error: string | null;
}

export interface Correo {
  id: string;
  tienda: string;
  para: string;
  asunto: string;
  resumen: string;
  cuerpo: string;
  fecha: string;
  detalle: { etiqueta: string; valor: string }[];
  adjunto: string | null;
  boton: string | null;
  leido: boolean;
}

export interface PagoPasarela {
  id: string;
  tienda: string;
  concepto: string;
  monto: number;
  tarjeta: string;
  resultado: "aprobado" | "rechazado";
  autorizacion: string | null;
  rrn: string;
  motivo: string | null;
  fecha: string;
}

export interface Modificacion {
  tabla: string;
  id: string;
  texto: string;
  fecha: string;
}

export interface EstadoConsola {
  reloj: { base: string; epoch: number | null };
  tienda: string;
  sap: { estado: EstadoSAP; desde: string | null; respuesta_s: number };
  colaPausada: boolean;
  pedidos: PedidoBO[];
  clientes: Cliente[];
  devoluciones: DevolucionBO[];
  cola: EntradaCola[];
  tiemposCola: number[];
  correos: Correo[];
  eventos: Evento[];
  modificacion: Modificacion | null;
  pagos: PagoPasarela[];
  solicitudes: string[];
  secuencia: number;
}

function rebobinar(p: PedidoBO, hasta: string): PedidoBO {
  const historial = p.historial.filter((h) => h.fecha <= hasta);
  const estado = historial[historial.length - 1]?.estado ?? "recibido";
  return { ...p, historial, estado, factura: estado === "despachado" || estado === "entregado" ? p.factura : null };
}

function numero(id: string) {
  return Number(id.replace(/\D/g, "").slice(-5));
}

export function siguienteIdPedido(pedidos: PedidoBO[]) {
  return `P-26-${Math.max(...pedidos.map((p) => numero(p.id))) + 1}`;
}

function siguienteOV(pedidos: PedidoBO[]) {
  return String(Math.max(...pedidos.map((p) => Number(p.orden_sap) || 0)) + 1);
}

function siguienteBorrador(pedidos: PedidoBO[]) {
  return String(Math.max(4469, ...pedidos.map((p) => Number(p.borrador_sap) || 0)) + 1);
}

function mas(iso: string, segundos: number) {
  return new Date(new Date(iso).getTime() + segundos * 1000).toISOString();
}

const CANAL: Record<Canal, string> = { app: "app", web: "web", whatsapp: "WhatsApp" };

function correoInicial(cliente: Cliente, i: number): Correo[] {
  const facturas = [...cliente.facturas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const lista: Correo[] = [];
  const ultima = facturas[0];
  if (ultima) {
    lista.push({
      id: `c-${cliente.id}-f`,
      tienda: cliente.id,
      para: cliente.correo,
      asunto: `Factura ${ultima.numero} · ${rd(ultima.monto, "siempre")}`,
      resumen: `Tu pedido salió del almacén Duarte. Adjuntamos la factura con crédito fiscal.`,
      cuerpo: "Tu pedido salió del almacén Duarte. Adjuntamos la factura con crédito fiscal.",
      fecha: enRD(`${ultima.fecha}T09:${String(10 + i).padStart(2, "0")}`),
      detalle: [
        { etiqueta: "Factura", valor: ultima.numero },
        { etiqueta: "Fecha", valor: ultima.fecha.split("-").reverse().join("/") },
        { etiqueta: "Vence", valor: ultima.vence.split("-").reverse().join("/") },
        { etiqueta: "Total", valor: rd(ultima.monto, "siempre") },
      ],
      adjunto: `${ultima.numero}.pdf · 84 KB`,
      boton: "Ver estado de cuenta y pagar",
      leido: true,
    });
  }
  const alCorte = cliente.facturas.filter((f) => f.fecha <= "2026-10-31");
  const saldo = alCorte.reduce((s, f) => s + f.saldo, 0);
  const vencido = alCorte.filter((f) => f.vence < "2026-11-01").reduce((s, f) => s + f.saldo, 0);
  lista.push({
    id: `c-${cliente.id}-e`,
    tienda: cliente.id,
    para: cliente.correo,
    asunto: "Estado de cuenta · octubre 2026",
    resumen: cliente.limite > 0 ? `Saldo al 31 oct: ${rd(saldo)}. Vencido: ${rd(vencido)}.` : "Sin saldo a crédito: pagas antes del despacho.",
    cuerpo: cliente.limite > 0 ? `Este es tu estado de cuenta al 31 de octubre. Límite ${rd(cliente.limite)}.` : "Tu cuenta no tiene crédito: cada pedido se paga antes del despacho.",
    fecha: enRD("2026-11-01T07:00"),
    detalle: cliente.limite > 0
      ? [
          { etiqueta: "Saldo al 31 oct", valor: rd(saldo, "siempre") },
          { etiqueta: "Vencido", valor: rd(vencido, "siempre") },
          { etiqueta: "Facturas abiertas", valor: String(alCorte.length) },
        ]
      : [],
    adjunto: cliente.limite > 0 ? "estado-de-cuenta-octubre-2026.pdf · 112 KB" : null,
    boton: cliente.limite > 0 ? "Ver estado de cuenta y pagar" : null,
    leido: true,
  });
  return lista;
}

function eventosIniciales(pedidos: PedidoBO[], hasta: string): Evento[] {
  const desde = sumarMinutos(inicioDelDia(hasta), 19 * 60);
  const eventos: Evento[] = [];
  for (const p of pedidos.filter((x) => x.recibido >= desde && x.recibido <= hasta)) {
    eventos.push({ id: `i-${p.id}-a`, fecha: p.recibido, tipo: "PEDIDO", texto: `Pedido ${p.id} creado · ${p.tienda} · canal ${CANAL[p.canal]}${p.fuera_de_horario ? " · fuera de horario" : ""}` });
    if (p.error_sap) eventos.push({ id: `i-${p.id}-b`, fecha: mas(p.recibido, 14), tipo: "SAP", texto: `${p.id} rechazado por SAP · ${p.error_sap}`, error: true });
    else if (p.orden_sap) eventos.push({ id: `i-${p.id}-b`, fecha: mas(p.recibido, 2), tipo: "SAP", texto: `Enviado a SAP por DI API · orden de venta ${p.orden_sap} creada` });
    else if (p.borrador_sap) eventos.push({ id: `i-${p.id}-b`, fecha: mas(p.recibido, 2), tipo: "SAP", texto: `Enviado a SAP por DI API · borrador ${p.borrador_sap} creado` });
  }
  return eventos.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function estadoInicial(): EstadoConsola {
  const datos = datosIniciales();
  const pedidos = datos.pedidos.filter((p) => p.recibido <= INICIO_DEMO).map((p) => rebobinar(p, INICIO_DEMO));
  const clientes = datos.clientes;
  const ultimo = pedidos[0];
  return {
    reloj: { base: INICIO_DEMO, epoch: null },
    tienda: "rap",
    sap: { estado: "en_linea", desde: null, respuesta_s: 2.1 },
    colaPausada: false,
    pedidos,
    clientes,
    devoluciones: datos.devoluciones.filter((d) => d.recibida <= INICIO_DEMO),
    cola: [],
    tiemposCola: [0, 0, 0, 0, 0, 0, 0, 42, 0, 0, 160, 96, 0, 0, 0, 0, 0, 38, 0, 0, 0, 0, 51, 0],
    correos: clientes.filter((c) => c.piloto).flatMap((c, i) => correoInicial(c, i)),
    eventos: eventosIniciales(pedidos, INICIO_DEMO),
    modificacion: ultimo
      ? { tabla: "pedidos", id: ultimo.id, texto: ultimo.error_sap ? `sap: — → error · ${ultimo.error_sap}` : `estado: — → ${ultimo.estado}`, fecha: ultimo.recibido }
      : null,
    pagos: [],
    solicitudes: [],
    secuencia: 0,
  };
}

export function relojActual(reloj: EstadoConsola["reloj"], ahoraReal: number) {
  return reloj.epoch === null ? reloj.base : new Date(new Date(reloj.base).getTime() + (ahoraReal - reloj.epoch)).toISOString();
}

export function creditoTienda(c: Cliente, ahora: string) {
  const vencidas = c.facturas.filter((f) => f.saldo > 0 && f.vence < ahora.slice(0, 10));
  const masDe60 = c.facturas.filter((f) => f.saldo > 0 && diasEntre(fechaAIso(f.fecha), ahora) > 60);
  return {
    limite: c.limite,
    usado: c.usado,
    disponible: Math.max(0, c.limite - c.usado),
    vencido: vencidas.reduce((s, f) => s + f.saldo, 0),
    bloqueo: masDe60.reduce((s, f) => s + f.saldo, 0),
  };
}

type Accion =
  | { tipo: "cargar"; estado: EstadoConsola; epoch: number }
  | { tipo: "reloj/arrancar"; epoch: number }
  | { tipo: "reloj/adelantar"; ahora: string; epoch: number }
  | { tipo: "tienda"; id: string }
  | { tipo: "sap/tumbar"; ahora: string }
  | { tipo: "sap/restaurar"; ahora: string }
  | { tipo: "pedido/crear"; ahora: string; tienda: string; canal: Canal; lineas: [string, number][]; historia?: boolean }
  | { tipo: "cola/reintentar"; ahora: string }
  | { tipo: "cola/pausar" }
  | { tipo: "cola/revisar"; ahora: string }
  | { tipo: "factura"; ahora: string; pedido: string }
  | { tipo: "nota"; ahora: string; devolucion: string }
  | { tipo: "pago"; pago: PagoPasarela }
  | { tipo: "solicitud"; ahora: string; id: string; tienda: string }
  | { tipo: "evento"; evento: Omit<Evento, "id"> }
  | { tipo: "correo/leer"; id: string }
  | { tipo: "reiniciar"; epoch: number };

function conEventos(estado: EstadoConsola, nuevos: Omit<Evento, "id">[]): EstadoConsola {
  const numerados = nuevos.map((e, i) => ({ ...e, id: `e-${estado.secuencia}-${i}` }));
  return { ...estado, eventos: [...numerados.reverse(), ...estado.eventos].slice(0, 160) };
}

function procesarCola(estado: EstadoConsola, ahora: string): EstadoConsola {
  if (!estado.cola.length) return estado;
  let pedidos = estado.pedidos;
  const eventos: Omit<Evento, "id">[] = [];
  const tiempos = [...estado.tiemposCola];
  estado.cola.forEach((entrada, i) => {
    const fecha = mas(ahora, 1 + i * 2);
    const p = pedidos.find((x) => x.id === entrada.pedido);
    if (!p) return;
    const espera = Math.max(1, Math.round((new Date(ahora).getTime() - new Date(entrada.entro).getTime()) / 1000));
    const h = horaLocal(entrada.entro);
    tiempos[h] = Math.max(tiempos[h], Math.min(espera, 900));
    if (p.motivo_espera === "sobre_limite") {
      const borrador = siguienteBorrador(pedidos);
      pedidos = pedidos.map((x) => (x.id === p.id ? { ...x, en_cola: false, borrador_sap: borrador, intentos_sap: entrada.intentos + 1 } : x));
      eventos.push({ fecha, tipo: "SAP", texto: `${p.id} salió de la cola · borrador ${borrador} creado tras ${entrada.intentos} intento${entrada.intentos === 1 ? "" : "s"}` });
    } else {
      const ov = siguienteOV(pedidos);
      pedidos = pedidos.map((x) =>
        x.id === p.id
          ? {
              ...x,
              en_cola: false,
              orden_sap: ov,
              intentos_sap: entrada.intentos + 1,
              estado: x.estado === "recibido" ? ("aprobado" as EstadoPedido) : x.estado,
              historial: x.estado === "recibido" ? [...x.historial, { estado: "aprobado" as EstadoPedido, fecha }] : x.historial,
            }
          : x,
      );
      eventos.push({ fecha, tipo: "SAP", texto: `${p.id} salió de la cola · orden de venta ${ov} creada tras ${entrada.intentos} intento${entrada.intentos === 1 ? "" : "s"}` });
    }
  });
  const ultimo = estado.cola[estado.cola.length - 1];
  return conEventos(
    { ...estado, pedidos, cola: [], tiemposCola: tiempos, modificacion: { tabla: "cola_sap", id: ultimo.pedido, texto: `cola: ${estado.cola.length} → 0 · SAP en línea`, fecha: ahora } },
    eventos,
  );
}

function crearPedido(estado: EstadoConsola, a: Extract<Accion, { tipo: "pedido/crear" }>): EstadoConsola {
  const cliente = estado.clientes.find((c) => c.id === a.tienda);
  if (!cliente) return estado;
  const quien = cliente.usuarios[0];
  const t0 = mas(a.ahora, -95);
  const origen: Omit<Evento, "id"> =
    a.canal === "whatsapp"
      ? { fecha: t0, tipo: "WHATSAPP", texto: `${cliente.nombre} confirmó un pedido por WhatsApp (${quien?.telefono ?? "sin teléfono"})` }
      : { fecha: t0, tipo: "APP", texto: `${cliente.nombre} inició sesión desde la ${a.canal === "app" ? "app" : "web"}${quien ? ` (${quien.nombre})` : ""}` };
  const lineas = construirLineas(a.lineas);
  const { total } = totales(lineas);
  const credito = creditoTienda(cliente, a.ahora);

  if (cliente.bloqueada) {
    return conEventos({ ...estado, secuencia: estado.secuencia + 1 }, [
      origen,
      { fecha: mas(a.ahora, -20), tipo: "PEDIDO", texto: `${cliente.nombre} intentó pedir ${rd(total, "siempre")} · ${lineas.length} líneas` },
      { fecha: a.ahora, tipo: "REGLA", texto: `Regla «bloqueo por atraso» → pedido no creado: ${rd(credito.bloqueo)} con más de 60 días`, error: true },
      { fecha: mas(a.ahora, 1), tipo: "WHATSAPP", texto: `Mensaje a ${quien?.telefono ?? "la tienda"}: «Tu cuenta tiene facturas de más de 60 días. Paga para volver a pedir a crédito.»` },
    ]);
  }

  const historia = a.historia ? SEMILLA_PEDIDOS.pedidos.find((p) => p.id === SEMILLA_PEDIDOS.claves["rap-noche"]) : undefined;
  const id = historia && !estado.pedidos.some((p) => p.id === historia.id) ? historia.id : siguienteIdPedido(estado.pedidos);
  const sinCredito = cliente.limite === 0;
  const pasa = !sinCredito && cliente.usado + total > cliente.limite;
  const caido = estado.sap.estado === "caido";
  const fuera = fueraDeHorario(a.ahora);
  const porConfirmar = lineas.filter((l) => l.por_confirmar).length;

  let pedido: PedidoBO = {
    id,
    tienda: cliente.nombre,
    tienda_id: cliente.id,
    canal: a.canal,
    estado: pasa ? "en_espera_de_credito" : "recibido",
    recibido: a.ahora,
    fuera_de_horario: fuera,
    almacen: "Duarte",
    lineas,
    total,
    orden_sap: null,
    en_cola: false,
    factura: null,
    historial: pasa ? [{ estado: "recibido", fecha: a.ahora }, { estado: "en_espera_de_credito", fecha: a.ahora }] : [{ estado: "recibido", fecha: a.ahora }],
    motivo_espera: sinCredito ? "pago_previo" : pasa ? "sobre_limite" : null,
    borrador_sap: null,
    intentos_sap: 0,
    error_sap: null,
    nota_interna: null,
    motivo_rechazo: null,
  };

  const eventos: Omit<Evento, "id">[] = [
    origen,
    {
      fecha: mas(a.ahora, -9),
      tipo: "PEDIDO",
      texto: `Carrito: ${lineas.length} líneas · ${rd(total, "siempre")}${sinCredito ? " · paga antes del despacho" : pasa ? ` · pasa el disponible por ${rd(cliente.usado + total - cliente.limite, "siempre")}` : " · dentro del disponible"}`,
    },
    { fecha: a.ahora, tipo: "PEDIDO", texto: `Pedido ${id} creado · canal ${CANAL[a.canal]}${fuera ? " · fuera de horario" : ""}${porConfirmar ? ` · ${porConfirmar} por confirmar` : ""}` },
  ];
  if (pasa) eventos.push({ fecha: a.ahora, tipo: "REGLA", texto: "Regla «pedido sobre el límite = en espera» → estado: En espera de crédito" });
  if (sinCredito) eventos.push({ fecha: a.ahora, tipo: "REGLA", texto: "Tienda sin crédito → estado: Pago pendiente; entra a SAP cuando se valide el pago" });

  let cola = estado.cola;
  if (!sinCredito) {
    if (caido) {
      pedido = { ...pedido, en_cola: true, intentos_sap: 1 };
      cola = [...cola, { pedido: id, tienda: cliente.nombre, entro: mas(a.ahora, 1), intentos: 1, proximo: sumarMinutos(a.ahora, REINTENTOS_MIN[0]), error: "Timeout 30 s · DI API ocupado" }];
      eventos.push({ fecha: mas(a.ahora, 31), tipo: "SAP", texto: `SAP no responde (timeout 30 s) · ${id} a la cola · reintento 1/5`, error: true });
    } else if (pasa) {
      const borrador = siguienteBorrador(estado.pedidos);
      pedido = { ...pedido, borrador_sap: borrador, intentos_sap: 1 };
      eventos.push({ fecha: mas(a.ahora, 1), tipo: "SAP", texto: `Enviado a SAP por DI API · borrador ${borrador} creado en 1.9 s` });
    } else {
      const ov = siguienteOV(estado.pedidos);
      pedido = { ...pedido, estado: "aprobado", orden_sap: ov, intentos_sap: 1, historial: [...pedido.historial, { estado: "aprobado", fecha: mas(a.ahora, 2) }] };
      eventos.push({ fecha: mas(a.ahora, 2), tipo: "SAP", texto: `Enviado a SAP por DI API · orden de venta ${ov} creada en 1.4 s` });
    }
  }
  eventos.push({ fecha: mas(a.ahora, 3), tipo: "WHATSAPP", texto: `Mensaje a ${quien?.telefono ?? "la tienda"}: «Recibimos tu pedido ${id}…»` });
  eventos.push({ fecha: mas(a.ahora, 4), tipo: "CORREO", texto: `Correo «Pedido recibido» enviado a ${cliente.correo}` });

  const textoEstado = pasa
    ? `Quedó en espera de aprobación de crédito porque pasa tu disponible por ${rd(cliente.usado + total - cliente.limite, "siempre")}. Te avisamos cuando se apruebe.`
    : sinCredito
      ? "Tu cuenta paga antes del despacho: puedes pagar con tarjeta o transferencia y lo preparamos al confirmar el pago."
      : caido
        ? "Lo recibimos y entra a SAP en cuanto el sistema responda. No tienes que hacer nada."
        : "Ya está aprobado y entra a preparación en la Duarte en horario de oficina.";
  const correo: Correo = {
    id: `c-${estado.secuencia}-${id}`,
    tienda: cliente.id,
    para: cliente.correo,
    asunto: `Pedido recibido ${id}`,
    resumen: `Recibimos tu pedido. ${textoEstado}`,
    cuerpo: `Recibimos tu pedido ${id} por ${CANAL[a.canal]}. ${textoEstado}`,
    fecha: mas(a.ahora, 4),
    detalle: [
      { etiqueta: "Pedido", valor: id },
      { etiqueta: "Líneas", valor: String(lineas.length) },
      { etiqueta: "Total", valor: rd(total, "siempre") },
    ],
    adjunto: null,
    boton: "Ver mi pedido",
    leido: false,
  };

  return conEventos(
    {
      ...estado,
      secuencia: estado.secuencia + 1,
      pedidos: [pedido, ...estado.pedidos],
      cola,
      correos: [correo, ...estado.correos],
      modificacion: {
        tabla: "pedidos",
        id,
        texto: pasa
          ? "estado: recibido → espera_credito · regla «pedido sobre el límite = en espera» · por: sistema"
          : sinCredito
            ? "estado: recibido → pago_pendiente · tienda sin crédito · por: sistema"
            : caido
              ? "estado: recibido → en_cola · SAP no responde · por: sistema"
              : `estado: recibido → aprobado · orden de venta ${pedido.orden_sap} · por: sistema`,
        fecha: a.ahora,
      },
    },
    eventos,
  );
}

function reductor(estado: EstadoConsola, a: Accion): EstadoConsola {
  switch (a.tipo) {
    case "cargar":
      return { ...a.estado, reloj: { base: a.estado.reloj.base, epoch: a.epoch } };

    case "reloj/arrancar":
      return estado.reloj.epoch === null ? { ...estado, reloj: { ...estado.reloj, epoch: a.epoch } } : estado;

    case "reloj/adelantar": {
      const h = horaLocal(a.ahora);
      const destino = sumarMinutos(inicioDelDia(a.ahora), (h >= 7 ? 24 * 60 : 0) + 7 * 60);
      const llegan = SEMILLA_PEDIDOS.pedidos
        .filter((p) => p.recibido > a.ahora && p.recibido <= destino)
        .reverse()
        .map((p) => rebobinar(p, destino));
      let pedidos = estado.pedidos;
      const eventos: Omit<Evento, "id">[] = [{ fecha: destino, tipo: "RELOJ", texto: "El reloj saltó a las 7:00 a.m.: crédito y almacén empiezan a trabajar" }];
      let cola = estado.cola;
      for (const original of llegan) {
        const repetido = pedidos.some((x) => x.id === original.id);
        if (repetido && original.id === SEMILLA_PEDIDOS.claves["rap-noche"]) continue;
        const p = repetido ? { ...original, id: siguienteIdPedido(pedidos) } : original;
        pedidos = [p, ...pedidos];
        eventos.push({ fecha: p.recibido, tipo: "PEDIDO", texto: `Pedido ${p.id} creado · ${p.tienda} · canal ${CANAL[p.canal]}${p.fuera_de_horario ? " · fuera de horario" : ""}` });
        if (p.en_cola) {
          cola = [...cola, { pedido: p.id, tienda: p.tienda, entro: p.recibido, intentos: p.intentos_sap, proximo: sumarMinutos(destino, 1), error: "Timeout 30 s · DI API ocupado" }];
          eventos.push({ fecha: mas(p.recibido, 31), tipo: "SAP", texto: `SAP tardó más de 30 s · ${p.id} a la cola · reintento ${p.intentos_sap}/5`, error: true });
        } else if (p.orden_sap) {
          eventos.push({ fecha: mas(p.recibido, 2), tipo: "SAP", texto: `Enviado a SAP por DI API · orden de venta ${p.orden_sap} creada` });
        }
      }
      pedidos = [...pedidos].sort((x, y) => y.recibido.localeCompare(x.recibido));
      const conFecha = conEventos({ ...estado, secuencia: estado.secuencia + 1, pedidos, cola, reloj: { base: destino, epoch: a.epoch } }, eventos);
      return { ...conFecha, eventos: [...conFecha.eventos].sort((x, y) => y.fecha.localeCompare(x.fecha)), modificacion: { tabla: "pedidos", id: pedidos[0]?.id ?? "", texto: `${llegan.length} pedidos de la noche · reloj → 7:00 a.m.`, fecha: destino } };
    }

    case "tienda":
      return { ...estado, tienda: a.id };

    case "sap/tumbar":
      if (estado.sap.estado === "caido") return estado;
      return conEventos({ ...estado, secuencia: estado.secuencia + 1, sap: { estado: "caido", desde: a.ahora, respuesta_s: 30 }, modificacion: { tabla: "cola_sap", id: "sap", texto: "sap: en_linea → caido · el puente devuelve tiempo de espera agotado", fecha: a.ahora } }, [
        { fecha: a.ahora, tipo: "SAP", texto: "SAP no responde (timeout 30 s) · el servidor puente guarda los pedidos en la cola", error: true },
      ]);

    case "sap/restaurar": {
      if (estado.sap.estado === "en_linea" && !estado.cola.length) return estado;
      const restaurado = conEventos({ ...estado, secuencia: estado.secuencia + 1, sap: { estado: "en_linea", desde: a.ahora, respuesta_s: 2.1 } }, [
        { fecha: a.ahora, tipo: "SAP", texto: `SAP volvió · responde en 2.1 s${estado.cola.length ? ` · ${estado.cola.length} en cola entran en orden` : ""}` },
      ]);
      return estado.colaPausada ? restaurado : procesarCola(restaurado, a.ahora);
    }

    case "pedido/crear":
      return crearPedido(estado, a);

    case "cola/pausar":
      return { ...estado, colaPausada: !estado.colaPausada };

    case "cola/reintentar":
    case "cola/revisar": {
      if (!estado.cola.length || (a.tipo === "cola/revisar" && estado.colaPausada)) return estado;
      if (estado.sap.estado !== "caido") return procesarCola({ ...estado, secuencia: estado.secuencia + 1 }, a.ahora);
      const vencidas = estado.cola.filter((e) => a.tipo === "cola/reintentar" || e.proximo <= a.ahora);
      if (!vencidas.length) return estado;
      const cola = estado.cola.map((e) => {
        if (!vencidas.includes(e)) return e;
        const intentos = Math.min(5, e.intentos + 1);
        return { ...e, intentos, proximo: sumarMinutos(a.ahora, REINTENTOS_MIN[Math.min(intentos, 4)]), error: intentos >= 5 ? "Reintentos agotados · entra al volver SAP" : "Timeout 30 s · DI API ocupado" };
      });
      return conEventos(
        { ...estado, secuencia: estado.secuencia + 1, cola, pedidos: estado.pedidos.map((p) => { const e = cola.find((x) => x.pedido === p.id); return e ? { ...p, intentos_sap: e.intentos } : p; }) },
        vencidas.map((e) => ({ fecha: a.ahora, tipo: "SAP" as const, texto: `Reintento ${Math.min(5, e.intentos + 1)}/5 de ${e.pedido} · SAP sigue sin responder`, error: true })),
      );
    }

    case "factura": {
      const p = estado.pedidos.find((x) => x.id === a.pedido);
      const cliente = p && estado.clientes.find((c) => c.id === p.tienda_id);
      if (!p || !cliente) return estado;
      const factura = `B0100${19012 + estado.secuencia}`;
      const entrega = String(61031 + estado.secuencia);
      const vence = new Date(new Date(a.ahora).getTime() + 30 * 86_400_000).toISOString();
      const pasos: { estado: EstadoPedido; fecha: string }[] = [];
      if (!p.historial.some((h) => h.estado === "en_preparacion")) pasos.push({ estado: "en_preparacion", fecha: mas(a.ahora, -40) });
      pasos.push({ estado: "despachado", fecha: a.ahora });
      const fechaCorta = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
      return conEventos(
        {
          ...estado,
          secuencia: estado.secuencia + 1,
          pedidos: estado.pedidos.map((x) => (x.id === p.id ? { ...x, estado: "despachado", factura, historial: [...x.historial, ...pasos] } : x)),
          clientes: estado.clientes.map((c) =>
            c.id === cliente.id
              ? { ...c, facturas: [...c.facturas, { numero: factura, tipo: "factura", fecha: a.ahora.slice(0, 10), vence: vence.slice(0, 10), monto: p.total, saldo: p.total, estado: "pendiente", pdf: null }] }
              : c,
          ),
          correos: [
            {
              id: `c-${estado.secuencia}-${factura}`,
              tienda: cliente.id,
              para: cliente.correo,
              asunto: `Factura ${factura} · ${rd(p.total, "siempre")}`,
              resumen: `Tu pedido ${p.id} salió de la Duarte. Adjuntamos la factura con crédito fiscal.`,
              cuerpo: `Tu pedido ${p.id} salió del almacén Duarte. Adjuntamos la factura con crédito fiscal.`,
              fecha: mas(a.ahora, 4),
              detalle: [
                { etiqueta: "Factura", valor: factura },
                { etiqueta: "Fecha", valor: fechaCorta(a.ahora) },
                { etiqueta: "Vence", valor: fechaCorta(vence) },
                { etiqueta: "Total", valor: rd(p.total, "siempre") },
              ],
              adjunto: `${factura}.pdf · 84 KB`,
              boton: "Ver estado de cuenta y pagar",
              leido: false,
            },
            ...estado.correos,
          ],
          modificacion: { tabla: "facturas", id: factura, texto: `pedidos.${p.id} · estado: ${p.estado} → despachado · entrega ${entrega}`, fecha: a.ahora },
        },
        [
          { fecha: a.ahora, tipo: "SAP", texto: `Entrega ${entrega} y factura ${factura} creadas para ${p.id}` },
          { fecha: mas(a.ahora, 4), tipo: "CORREO", texto: `Correo con factura ${factura} enviado a ${cliente.correo}` },
        ],
      );
    }

    case "nota": {
      const d = estado.devoluciones.find((x) => x.id === a.devolucion);
      const cliente = d && estado.clientes.find((c) => c.id === d.tienda_id);
      if (!d || !cliente) return estado;
      const nota = `B0400000${313 + estado.secuencia}`;
      const monto = Math.round(d.precio * d.cantidad * 1.18 * 100) / 100;
      return conEventos(
        {
          ...estado,
          secuencia: estado.secuencia + 1,
          devoluciones: estado.devoluciones.map((x) => (x.id === d.id ? { ...x, estado: "nota_emitida", nota_credito: nota } : x)),
          clientes: estado.clientes.map((c) => (c.id === cliente.id ? { ...c, usado: Math.max(0, c.usado - monto) } : c)),
          correos: [
            {
              id: `c-${estado.secuencia}-${nota}`,
              tienda: cliente.id,
              para: cliente.correo,
              asunto: `Nota de crédito ${nota} · ${rd(monto, "siempre")}`,
              resumen: `Aprobamos tu devolución ${d.id} por ${rd(monto, "siempre")}.`,
              cuerpo: `Aprobamos tu devolución ${d.id}: ${d.cantidad} × ${d.nombre_pieza}. La nota de crédito se aplica a la factura ${d.factura}.`,
              fecha: mas(a.ahora, 4),
              detalle: [
                { etiqueta: "Nota de crédito", valor: nota },
                { etiqueta: "Devolución", valor: d.id },
                { etiqueta: "Se aplica a", valor: d.factura },
                { etiqueta: "Monto", valor: rd(monto, "siempre") },
              ],
              adjunto: `${nota}.pdf · 61 KB`,
              boton: "Ver estado de cuenta",
              leido: false,
            },
            ...estado.correos,
          ],
          modificacion: { tabla: "devoluciones", id: d.id, texto: `estado: ${d.estado} → nota_emitida · ${nota}`, fecha: a.ahora },
        },
        [
          { fecha: a.ahora, tipo: "SAP", texto: `Nota de crédito ${nota} creada · ${d.id} · ${rd(monto, "siempre")} aplicada a ${d.factura}` },
          { fecha: mas(a.ahora, 4), tipo: "CORREO", texto: `Correo «Nota de crédito ${nota}» enviado a ${cliente.correo}` },
        ],
      );
    }

    case "pago": {
      const cliente = estado.clientes.find((c) => c.id === a.pago.tienda);
      if (!cliente) return estado;
      const base = { ...estado, secuencia: estado.secuencia + 1, pagos: [a.pago, ...estado.pagos] };
      if (a.pago.resultado === "rechazado") {
        return conEventos(base, [{ fecha: a.pago.fecha, tipo: "PAGO", texto: `Pasarela rechazó ${rd(a.pago.monto, "siempre")} de ${cliente.nombre} · ${a.pago.motivo}`, error: true }]);
      }
      let resto = a.pago.monto;
      const facturas = [...cliente.facturas]
        .sort((x, y) => x.fecha.localeCompare(y.fecha))
        .map((f) => {
          const aplica = Math.min(f.saldo, resto);
          resto -= aplica;
          return { ...f, saldo: Math.round((f.saldo - aplica) * 100) / 100 };
        })
        .filter((f) => f.saldo > 0);
      const actualizado = { ...cliente, facturas, usado: Math.max(0, cliente.usado - a.pago.monto) };
      const sigueBloqueada = facturas.some((f) => diasEntre(fechaAIso(f.fecha), a.pago.fecha) > 60);
      const desbloqueo = cliente.bloqueada && !sigueBloqueada;
      const pedidoPrevio = estado.pedidos.find((p) => p.tienda_id === cliente.id && p.motivo_espera === "pago_previo" && p.estado === "recibido" && Math.abs(p.total - a.pago.monto) < 1);
      let pedidos = estado.pedidos;
      const eventos: Omit<Evento, "id">[] = [
        { fecha: a.pago.fecha, tipo: "PAGO", texto: `Pasarela aprobó ${rd(a.pago.monto, "siempre")} de ${cliente.nombre} · autorización ${a.pago.autorizacion}` },
      ];
      if (pedidoPrevio) {
        const ov = siguienteOV(pedidos);
        pedidos = pedidos.map((p) => (p.id === pedidoPrevio.id ? { ...p, estado: "aprobado", motivo_espera: null, orden_sap: ov, historial: [...p.historial, { estado: "aprobado", fecha: mas(a.pago.fecha, 2) }] } : p));
        eventos.push({ fecha: mas(a.pago.fecha, 2), tipo: "SAP", texto: `${pedidoPrevio.id} pagado · orden de venta ${ov} creada` });
      } else {
        eventos.push({ fecha: mas(a.pago.fecha, 2), tipo: "SAP", texto: `Pago recibido registrado en SAP${estado.sap.estado === "caido" ? " · queda en la cola" : ""}` });
      }
      if (desbloqueo) eventos.push({ fecha: mas(a.pago.fecha, 3), tipo: "CREDITO", texto: `${cliente.nombre} quedó desbloqueada: ya no tiene facturas de más de 60 días` });
      eventos.push({ fecha: mas(a.pago.fecha, 4), tipo: "CORREO", texto: `Comprobante de pago enviado a ${cliente.correo}` });
      return conEventos(
        {
          ...base,
          pedidos,
          clientes: estado.clientes.map((c) => (c.id === cliente.id ? { ...actualizado, bloqueada: cliente.bloqueada && sigueBloqueada, estado: cliente.bloqueada && sigueBloqueada ? "bloqueado" : "activo" } : c)),
          correos: [
            {
              id: `c-${estado.secuencia}-${a.pago.id}`,
              tienda: cliente.id,
              para: cliente.correo,
              asunto: `Pago aprobado · ${rd(a.pago.monto, "siempre")}`,
              resumen: `Recibimos tu pago con tarjeta terminada en ${a.pago.tarjeta.slice(-4)}.`,
              cuerpo: `Recibimos tu pago con tarjeta terminada en ${a.pago.tarjeta.slice(-4)}. ${pedidoPrevio ? `Tu pedido ${pedidoPrevio.id} pasa a preparación.` : desbloqueo ? "Tu cuenta quedó desbloqueada para pedir a crédito." : "Lo aplicamos a tus facturas más antiguas."}`,
              fecha: mas(a.pago.fecha, 4),
              detalle: [
                { etiqueta: "Concepto", valor: a.pago.concepto },
                { etiqueta: "Autorización", valor: a.pago.autorizacion ?? "" },
                { etiqueta: "Monto", valor: rd(a.pago.monto, "siempre") },
              ],
              adjunto: null,
              boton: "Ver estado de cuenta",
              leido: false,
            },
            ...estado.correos,
          ],
          modificacion: { tabla: "pagos", id: a.pago.id, texto: `pago: iniciado → aprobado · ${rd(a.pago.monto, "siempre")}${desbloqueo ? " · cliente desbloqueado" : ""}`, fecha: a.pago.fecha },
        },
        eventos,
      );
    }

    case "solicitud":
      return conEventos({ ...estado, secuencia: estado.secuencia + 1, solicitudes: [...estado.solicitudes, a.id] }, [
        { fecha: a.ahora, tipo: "WHATSAPP", texto: `Solicitud de registro ${a.id} desde WhatsApp · ${a.tienda} · queda pendiente de alta` },
      ]);

    case "evento":
      return conEventos({ ...estado, secuencia: estado.secuencia + 1 }, [a.evento]);

    case "correo/leer":
      return { ...estado, correos: estado.correos.map((c) => (c.id === a.id ? { ...c, leido: true } : c)) };

    case "reiniciar":
      return { ...estadoInicial(), reloj: { base: INICIO_DEMO, epoch: a.epoch }, tienda: estado.tienda };
  }
}

interface ValorConsola {
  estado: EstadoConsola;
  enviar: (accion: Accion) => void;
  ahora: () => string;
  cargado: boolean;
}

const Contexto = createContext<ValorConsola | null>(null);

export function ProveedorConsola({ children }: { children: ReactNode }) {
  const [estado, enviar] = useReducer(reductor, undefined, estadoInicial);
  const [cargado, setCargado] = useState(false);
  const referencia = useRef(estado);
  referencia.current = estado;
  const remoto = useRef(false);

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_GUARDADO);
      if (guardado) {
        const datos = JSON.parse(guardado) as EstadoConsola;
        remoto.current = true;
        enviar({ tipo: "cargar", estado: datos, epoch: Date.now() });
      } else {
        enviar({ tipo: "reloj/arrancar", epoch: Date.now() });
      }
    } catch {
      enviar({ tipo: "reloj/arrancar", epoch: Date.now() });
    }
    setCargado(true);
    function alCambiarOtraPestana(e: StorageEvent) {
      if (e.key !== CLAVE_GUARDADO || !e.newValue) return;
      try {
        remoto.current = true;
        enviar({ tipo: "cargar", estado: JSON.parse(e.newValue) as EstadoConsola, epoch: Date.now() });
      } catch {
        remoto.current = false;
      }
    }
    window.addEventListener("storage", alCambiarOtraPestana);
    return () => window.removeEventListener("storage", alCambiarOtraPestana);
  }, []);

  useEffect(() => {
    if (!cargado) return;
    if (remoto.current) {
      remoto.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      try {
        const actual = referencia.current;
        const guardar: EstadoConsola = { ...actual, reloj: { base: relojActual(actual.reloj, Date.now()), epoch: null } };
        window.localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(guardar));
      } catch {
        return;
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [estado, cargado]);

  useEffect(() => {
    if (!cargado) return;
    const t = window.setInterval(() => {
      const actual = referencia.current;
      if (actual.cola.length && !actual.colaPausada) enviar({ tipo: "cola/revisar", ahora: relojActual(actual.reloj, Date.now()) });
    }, 1000);
    return () => window.clearInterval(t);
  }, [cargado]);

  const ahora = useCallback(() => relojActual(referencia.current.reloj, Date.now()), []);
  const valor = useMemo(() => ({ estado, enviar, ahora, cargado }), [estado, ahora, cargado]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useConsola() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useConsola debe usarse dentro de ProveedorConsola");
  return valor;
}

export function useAhora(cada = 1000) {
  const { estado } = useConsola();
  const [ahora, setAhora] = useState(estado.reloj.base);
  useEffect(() => {
    setAhora(relojActual(estado.reloj, Date.now()));
    if (estado.reloj.epoch === null) return;
    const t = window.setInterval(() => setAhora(relojActual(estado.reloj, Date.now())), cada);
    return () => window.clearInterval(t);
  }, [estado.reloj, cada]);
  return ahora;
}

export type AccionApi = "tumbar_sap" | "restaurar_sap" | "pedido_nocturno" | "adelantar_reloj" | "generar_factura" | "emitir_nota_credito" | "reiniciar_datos";

export async function avisarApi(accion: AccionApi, tienda: string | null) {
  try {
    const r = await fetch(`${API_URL}/v1/demo/acciones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion, tienda }),
      signal: AbortSignal.timeout(4000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export function lineasNocturnas(tienda: string, vez: number): [string, number][] {
  if (tienda === "rap" && vez === 0) {
    return SEMILLA_PEDIDOS.pedidos.find((p) => p.id === SEMILLA_PEDIDOS.claves["rap-noche"])!.lineas.map((l) => [l.pieza.codigo, l.cantidad]);
  }
  const juegos: Record<string, [string, number][]> = {
    rap: [["LC201115", 4], ["IM000290", 10], ["IM100551", 24]],
    nortenos: [["LC202962", 6], ["LC101437", 4], ["IM100561", 12], ["LC211284", 10]],
    santiago: [["IM000292", 6], ["LC101491", 8], ["IM100473", 10]],
    kyp: [["LC100368", 4], ["LC105131", 2], ["IM000323", 8], ["LC304447", 20]],
  };
  const base = juegos[tienda] ?? juegos.rap;
  return base.map(([codigo, cantidad], i) => [codigo, cantidad + ((vez + i) % 3) * 2]);
}

export function nombrePieza(codigo: string) {
  const p = buscarPieza(codigo);
  return p ? nombreCorto(p) : codigo;
}
