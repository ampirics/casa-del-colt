"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { datosIniciales, descuentoVigente, totales, CUENTAS, VENDEDOR_DE_PLANTA, enRD, type DatosDemo } from "./semilla";
import type { Canal, EstadoPedido } from "@/lib/contrato";
import type {
  Cliente,
  ConfigTransferencias,
  Cuenta,
  DatosVendedor,
  EstadoSAP,
  EventoSAP,
  PedidoBO,
  ReglaBO,
  UsuarioBO,
  Vendedor,
} from "@/lib/mayoreo";
import { cifra, diasEntre, fechaAIso, inicioDelDia, mismoMes, sumarMinutos, horaLocal } from "@/lib/formato";
import { api, FUENTE } from "@/lib/api";
import { calcularRelacionados, umbralRelacionados } from "@/lib/relacionados";

export interface Auditoria {
  id: string;
  fecha: string;
  usuario: string;
  texto: string;
}

export interface EstadoDemo extends DatosDemo {
  cuenta: Cuenta;
  auditoria: Auditoria[];
  secuencia: number;
}

export type Accion =
  | { tipo: "cuenta"; usuario: string }
  | { tipo: "pedido/estado"; id: string; estado: EstadoPedido; motivo?: string }
  | { tipo: "pedido/parcial"; id: string; quitar: string[] }
  | { tipo: "pedido/nota"; id: string; nota: string }
  | { tipo: "pedido/corregir"; id: string; quitar: string }
  | { tipo: "pedido/reintentar"; id: string }
  | { tipo: "pedido/descuento"; id: string; decision: "aprobar" | "rechazar" }
  | { tipo: "vendedor/cambiar"; codigo: string; cambios: Partial<DatosVendedor> }
  | { tipo: "vendedor/nuevo"; datos: DatosVendedor }
  | { tipo: "vendedor/baja"; codigo: string; pasar_a: string }
  | { tipo: "vendedor/reactivar"; codigo: string }
  | { tipo: "cartera/mover"; cliente: string; vendedor: string }
  | { tipo: "relacionados/recalcular" }
  | { tipo: "demanda/proponer"; id: string }
  | { tipo: "sap/estado"; estado: EstadoSAP }
  | { tipo: "cola/procesar" }
  | { tipo: "cliente/cambiar"; id: string; cambios: Partial<Cliente> }
  | { tipo: "cliente/nuevo"; cliente: Cliente }
  | { tipo: "solicitud/aprobar"; id: string; datos: { tipo: Cliente["tipo"]; lista: string; vendedor: string; limite: number; lista_blanca: boolean } }
  | { tipo: "solicitud/rechazar"; id: string; motivo: string }
  | { tipo: "devolucion/resolver"; id: string; decision: "nota" | "cambio" | "rechazar" | "fotos"; motivo?: string }
  | { tipo: "pago/validar"; id: string; aplicar?: { factura: string; aplicar: number }[] }
  | { tipo: "pago/rechazar"; id: string; motivo: string }
  | { tipo: "reglas/guardar"; cambios: Record<string, { valor: string; dias: number | null }> }
  | { tipo: "transferencias"; config: ConfigTransferencias }
  | { tipo: "mapa/clave"; quitada: boolean }
  | { tipo: "usuario/invitar"; usuario: UsuarioBO }
  | { tipo: "usuario/editar"; id: string; cambios: Partial<UsuarioBO> }
  | { tipo: "api/pedidos"; pedidos: PedidoBO[] }
  | { tipo: "api/reglas"; reglas: ReglaBO[] }
  | { tipo: "reiniciar" };

function inicial(): EstadoDemo {
  const datos = datosIniciales();
  return {
    ...datos,
    cuenta: CUENTAS[0],
    secuencia: 0,
    auditoria: [
      { id: "a1", fecha: enRD("2026-11-18T16:40"), usuario: "Carolina Peña", texto: "Activó «Bloqueo por atraso» con 60 días" },
      { id: "a2", fecha: enRD("2026-11-17T09:12"), usuario: "Soporte Ampirics", texto: "Puso el modo piloto en «Solo lista blanca»" },
    ],
  };
}

function siguienteOV(pedidos: PedidoBO[]) {
  return String(Math.max(...pedidos.map((p) => Number(p.orden_sap) || 0)) + 1);
}

function diasRegla(reglas: ReglaBO[]) {
  const regla = reglas.find((r) => r.clave === "bloqueo_por_atraso");
  return regla && regla.valor === "on" ? (regla.dias ?? 60) : null;
}

export function bloqueadaPorAtraso(cliente: Cliente, reglas: ReglaBO[], ahora: string) {
  const dias = diasRegla(reglas);
  if (dias === null || !cliente.bloqueo_automatico) return false;
  return cliente.facturas.some((f) => f.saldo > 0 && diasEntre(fechaAIso(f.fecha), ahora) > dias);
}

export function normalizarPago(cliente: Cliente): Cliente {
  if (cliente.pago === "contado") return { ...cliente, limite: 0, plazo_dias: 0 };
  return { ...cliente };
}

export function esContado(cliente: Cliente) {
  return cliente.pago === "contado";
}

export const TEXTO_CONTADO = "Contado · paga antes del despacho";

export function vePrecios(cliente: Cliente, reglas: ReglaBO[]) {
  if (cliente.precios === "ver") return true;
  if (cliente.precios === "ocultar") return false;
  return reglas.find((r) => r.clave === "precios_visibles")?.valor !== "ocultos";
}

export function vendedoresActivos(estado: Pick<EstadoDemo, "vendedores">) {
  return estado.vendedores.filter((v) => v.activo).map((v) => v.nombre);
}

function evento(estado: EstadoDemo, datos: Omit<EventoSAP, "id" | "fecha" | "maximo">): EventoSAP {
  return { id: `e-${estado.secuencia}-${datos.pedido}`, fecha: estado.ahora, maximo: 5, ...datos };
}

function enviarASAP(estado: EstadoDemo, p: PedidoBO, pedidos: PedidoBO[]): { pedido: PedidoBO; evento: EventoSAP } {
  if (estado.sap.estado === "caido") {
    return {
      pedido: { ...p, en_cola: true, intentos_sap: 1 },
      evento: evento(estado, { pedido: p.id, operacion: "Crear orden de venta", documento: null, intentos: 1, resultado: "en_cola", detalle: "En cola · SAP no responde" }),
    };
  }
  const ov = siguienteOV(pedidos);
  return {
    pedido: { ...p, en_cola: false, orden_sap: ov, error_sap: null, intentos_sap: p.intentos_sap + 1 },
    evento: evento(estado, {
      pedido: p.id,
      operacion: p.borrador_sap ? "Aprobar borrador" : "Crear orden de venta",
      documento: `OV ${ov}`,
      intentos: Math.max(1, p.intentos_sap + 1),
      resultado: "ok",
      detalle: p.borrador_sap ? `OK · borrador ${p.borrador_sap} → orden de venta` : "OK",
    }),
  };
}

function cambiarPedido(estado: EstadoDemo, id: string, cambio: (p: PedidoBO) => PedidoBO) {
  return estado.pedidos.map((p) => (p.id === id ? cambio(p) : p));
}

function reductor(anterior: EstadoDemo, accion: Accion): EstadoDemo {
  const estado: EstadoDemo =
    accion.tipo === "cuenta" || accion.tipo.startsWith("api/")
      ? anterior
      : { ...anterior, secuencia: anterior.secuencia + 1, ahora: sumarMinutos(anterior.ahora, 1) };
  const quien = estado.cuenta.nombre;

  switch (accion.tipo) {
    case "cuenta": {
      const cuenta = CUENTAS.find((c) => c.usuario === accion.usuario);
      return cuenta ? { ...estado, cuenta } : estado;
    }

    case "pedido/estado": {
      const actual = estado.pedidos.find((p) => p.id === accion.id);
      if (!actual) return estado;
      let eventos = estado.eventos;
      let pedido: PedidoBO = {
        ...actual,
        estado: accion.estado,
        historial: [...actual.historial, { estado: accion.estado, fecha: estado.ahora }],
      };
      if (accion.estado === "aprobado") {
        pedido.motivo_espera = null;
        if (!pedido.orden_sap) {
          const envio = enviarASAP(estado, pedido, estado.pedidos);
          pedido = envio.pedido;
          eventos = [envio.evento, ...eventos];
        }
      }
      if (accion.estado === "rechazado") {
        pedido.motivo_rechazo = accion.motivo ?? null;
        pedido.motivo_espera = null;
        if (actual.borrador_sap) {
          eventos = [evento(estado, { pedido: actual.id, operacion: "Anular borrador", documento: `Borrador ${actual.borrador_sap}`, intentos: 1, resultado: "ok", detalle: "OK · borrador anulado" }), ...eventos];
        }
      }
      if (accion.estado === "despachado" && !pedido.factura) {
        const numero = `B0100${19013 + estado.secuencia}`;
        pedido.factura = numero;
        eventos = [evento(estado, { pedido: actual.id, operacion: "Crear entrega y factura", documento: numero, intentos: 1, resultado: "ok", detalle: `OK · entrega y factura ${numero}` }), ...eventos];
      }
      return { ...estado, eventos, pedidos: cambiarPedido(estado, accion.id, () => pedido) };
    }

    case "pedido/parcial": {
      const actual = estado.pedidos.find((p) => p.id === accion.id);
      if (!actual) return estado;
      const lineas = actual.lineas.filter((l) => !accion.quitar.includes(l.pieza.codigo));
      const recortado: PedidoBO = {
        ...actual,
        lineas,
        total: totales(lineas, descuentoVigente(actual)).total,
        nota_interna: [actual.nota_interna, `Aprobado parcial por ${quien}: se quitaron ${accion.quitar.length} línea${accion.quitar.length === 1 ? "" : "s"}.`].filter(Boolean).join(" "),
      };
      return reductor({ ...estado, pedidos: cambiarPedido(estado, accion.id, () => recortado), ahora: anterior.ahora, secuencia: anterior.secuencia }, { tipo: "pedido/estado", id: accion.id, estado: "aprobado" });
    }

    case "pedido/nota":
      return { ...estado, pedidos: cambiarPedido(estado, accion.id, (p) => ({ ...p, nota_interna: accion.nota.trim() || null })) };

    case "pedido/corregir": {
      const actual = estado.pedidos.find((p) => p.id === accion.id);
      if (!actual) return estado;
      const lineas = actual.lineas.filter((l) => l.pieza.codigo !== accion.quitar);
      const base: PedidoBO = { ...actual, lineas, total: totales(lineas, descuentoVigente(actual)).total, error_sap: null };
      const envio = enviarASAP(estado, base, estado.pedidos);
      const aprobado: PedidoBO = {
        ...envio.pedido,
        estado: envio.pedido.en_cola ? actual.estado : "aprobado",
        historial: envio.pedido.en_cola ? actual.historial : [...actual.historial, { estado: "aprobado", fecha: estado.ahora }],
        nota_interna: [actual.nota_interna, `${quien} quitó la línea ${accion.quitar} (inactiva en SAP) y reenvió el pedido.`].filter(Boolean).join(" "),
      };
      return {
        ...estado,
        pedidos: cambiarPedido(estado, accion.id, () => aprobado),
        eventos: [envio.evento, ...estado.eventos.filter((e) => !(e.pedido === accion.id && e.resultado === "error"))],
      };
    }

    case "pedido/reintentar": {
      const actual = estado.pedidos.find((p) => p.id === accion.id);
      if (!actual) return estado;
      if (estado.sap.estado === "caido") {
        return {
          ...estado,
          pedidos: cambiarPedido(estado, accion.id, (p) => ({ ...p, intentos_sap: Math.min(5, p.intentos_sap + 1) })),
          eventos: estado.eventos.map((e) => (e.pedido === accion.id && e.resultado !== "ok" ? { ...e, intentos: Math.min(5, e.intentos + 1), fecha: estado.ahora } : e)),
        };
      }
      const envio = enviarASAP(estado, actual, estado.pedidos);
      const pedido: PedidoBO = {
        ...envio.pedido,
        estado: actual.estado === "recibido" ? "aprobado" : actual.estado,
        historial: actual.estado === "recibido" ? [...actual.historial, { estado: "aprobado", fecha: estado.ahora }] : actual.historial,
      };
      return {
        ...estado,
        pedidos: cambiarPedido(estado, accion.id, () => pedido),
        eventos: [envio.evento, ...estado.eventos.filter((e) => !(e.pedido === accion.id && e.resultado === "en_cola"))],
      };
    }

    case "pedido/descuento": {
      const actual = estado.pedidos.find((p) => p.id === accion.id);
      if (!actual || actual.descuento_estado !== "por_aprobar") return estado;
      const aprobado = accion.decision === "aprobar";
      const nota = aprobado
        ? `${quien} aprobó el descuento de ${actual.descuento_pct} % de ${actual.tomado_por}.`
        : `${quien} rechazó el descuento de ${actual.descuento_pct} % de ${actual.tomado_por}; el pedido queda a precio de lista.`;
      const pedido: PedidoBO = {
        ...actual,
        descuento_estado: aprobado ? "aprobado" : "rechazado",
        total: aprobado ? actual.total : totales(actual.lineas).total,
        nota_interna: [actual.nota_interna, nota].filter(Boolean).join(" "),
      };
      return { ...estado, pedidos: cambiarPedido(estado, accion.id, () => pedido) };
    }

    case "vendedor/cambiar": {
      const actual = estado.vendedores.find((v) => v.codigo === accion.codigo);
      if (!actual) return estado;
      const nuevo: Vendedor = { ...actual, ...accion.cambios };
      const textos: string[] = [];
      if (nuevo.nombre !== actual.nombre) textos.push(`Cambió el nombre de ${actual.nombre} a ${nuevo.nombre}`);
      if (nuevo.ruta !== actual.ruta) textos.push(`Cambió la ruta de ${nuevo.nombre} de ${actual.ruta} a ${nuevo.ruta}`);
      if (nuevo.telefono !== actual.telefono) textos.push(`Cambió el teléfono de ${nuevo.nombre}`);
      if (nuevo.comision_pct !== actual.comision_pct) textos.push(`Cambió la comisión de ${nuevo.nombre} de ${actual.comision_pct} % a ${nuevo.comision_pct} %`);
      if (nuevo.meta_mes !== actual.meta_mes) textos.push(`Cambió la meta del mes de ${nuevo.nombre} de RD$ ${cifra(actual.meta_mes)} a RD$ ${cifra(nuevo.meta_mes)}`);
      if (nuevo.tope_descuento_pct !== actual.tope_descuento_pct) textos.push(`Cambió el tope de descuento de ${nuevo.nombre} de ${actual.tope_descuento_pct} % a ${nuevo.tope_descuento_pct} %`);
      const renombrado = nuevo.nombre !== actual.nombre;
      return {
        ...estado,
        vendedores: estado.vendedores.map((v) => (v.codigo === accion.codigo ? nuevo : v)),
        clientes: renombrado ? estado.clientes.map((c) => (c.vendedor === actual.nombre ? { ...c, vendedor: nuevo.nombre } : c)) : estado.clientes,
        pedidos: renombrado ? estado.pedidos.map((p) => (p.tomado_por === actual.nombre ? { ...p, tomado_por: nuevo.nombre } : p)) : estado.pedidos,
        solicitudes: renombrado
          ? estado.solicitudes.map((x) => (x.sugerido.vendedor === actual.nombre ? { ...x, sugerido: { ...x.sugerido, vendedor: nuevo.nombre } } : x))
          : estado.solicitudes,
        auditoria: [...textos.map((texto, i) => ({ id: `a-${estado.secuencia}-vendedor-${i}`, fecha: estado.ahora, usuario: quien, texto })), ...estado.auditoria],
      };
    }

    case "vendedor/nuevo": {
      const codigo = String(Math.max(0, ...estado.vendedores.map((v) => Number(v.codigo) || 0)) + 1);
      const vendedor: Vendedor = { codigo, ...accion.datos, ventas_fuera: 0, visitas_previstas: 0, visitas_hechas: 0, posicion: null, activo: true };
      return {
        ...estado,
        vendedores: [...estado.vendedores, vendedor],
        auditoria: [{ id: `a-${estado.secuencia}-vendedor`, fecha: estado.ahora, usuario: quien, texto: `Creó al vendedor ${vendedor.nombre} (cód. ${codigo}) con comisión de ${vendedor.comision_pct} %` }, ...estado.auditoria],
      };
    }

    case "vendedor/baja": {
      const actual = estado.vendedores.find((v) => v.codigo === accion.codigo);
      const destino = estado.vendedores.find((v) => v.nombre === accion.pasar_a && v.activo && v.codigo !== accion.codigo);
      if (!actual || !actual.activo || actual.codigo === VENDEDOR_DE_PLANTA) return estado;
      const cartera = estado.clientes.filter((c) => c.vendedor === actual.nombre);
      if (cartera.length && !destino) return estado;
      return {
        ...estado,
        vendedores: estado.vendedores.map((v) => (v.codigo === actual.codigo ? { ...v, activo: false } : v)),
        clientes: destino ? estado.clientes.map((c) => (c.vendedor === actual.nombre ? { ...c, vendedor: destino.nombre, ruta_vendedor: destino.ruta } : c)) : estado.clientes,
        auditoria: [
          {
            id: `a-${estado.secuencia}-baja`,
            fecha: estado.ahora,
            usuario: quien,
            texto: cartera.length && destino
              ? `Dio de baja a ${actual.nombre} y pasó ${cartera.length} cliente${cartera.length === 1 ? "" : "s"} a ${destino.nombre}`
              : `Dio de baja a ${actual.nombre}`,
          },
          ...estado.auditoria,
        ],
      };
    }

    case "vendedor/reactivar": {
      const actual = estado.vendedores.find((v) => v.codigo === accion.codigo);
      if (!actual || actual.activo) return estado;
      return {
        ...estado,
        vendedores: estado.vendedores.map((v) => (v.codigo === actual.codigo ? { ...v, activo: true } : v)),
        auditoria: [{ id: `a-${estado.secuencia}-reactivar`, fecha: estado.ahora, usuario: quien, texto: `Reactivó a ${actual.nombre}` }, ...estado.auditoria],
      };
    }

    case "cartera/mover": {
      const cliente = estado.clientes.find((c) => c.id === accion.cliente);
      const destino = estado.vendedores.find((v) => v.nombre === accion.vendedor && v.activo);
      if (!cliente || !destino || cliente.vendedor === destino.nombre) return estado;
      return {
        ...estado,
        clientes: estado.clientes.map((c) => (c.id === cliente.id ? { ...c, vendedor: destino.nombre, ruta_vendedor: destino.ruta } : c)),
        auditoria: [{ id: `a-${estado.secuencia}-cartera`, fecha: estado.ahora, usuario: quien, texto: `Pasó a ${cliente.nombre} de ${cliente.vendedor} a ${destino.nombre}` }, ...estado.auditoria],
      };
    }

    case "relacionados/recalcular": {
      const relacionados = calcularRelacionados(estado.pedidos, umbralRelacionados(estado.reglas), estado.ahora);
      return {
        ...estado,
        relacionados,
        auditoria: [
          { id: `a-${estado.secuencia}-relacionados`, fecha: estado.ahora, usuario: quien, texto: `Recalculó los productos relacionados: ${relacionados.total} relaciones con umbral de ${relacionados.umbral} %` },
          ...estado.auditoria,
        ],
      };
    }

    case "demanda/proponer":
      return { ...estado, demanda: estado.demanda.map((d) => (d.id === accion.id && !d.propuesta ? { ...d, propuesta: { fecha: estado.ahora, usuario: quien } } : d)) };

    case "sap/estado":
      return { ...estado, sap: { estado: accion.estado, respuesta_s: accion.estado === "en_linea" ? 2.1 : accion.estado === "lento" ? 8.2 : 30, desde: estado.ahora } };

    case "cola/procesar": {
      let siguiente: EstadoDemo = { ...estado, sap: { estado: "en_linea", respuesta_s: 2.1, desde: estado.ahora } };
      for (const p of estado.pedidos.filter((x) => x.en_cola)) {
        siguiente = reductor({ ...siguiente, ahora: anterior.ahora, secuencia: siguiente.secuencia }, { tipo: "pedido/reintentar", id: p.id });
      }
      return siguiente;
    }

    case "cliente/cambiar":
      return {
        ...estado,
        clientes: estado.clientes.map((c) => {
          if (c.id !== accion.id) return c;
          const cambiado = normalizarPago({ ...c, ...accion.cambios });
          if (accion.cambios.vendedor && accion.cambios.vendedor !== c.vendedor && accion.cambios.ruta_vendedor === undefined) {
            cambiado.ruta_vendedor = estado.vendedores.find((v) => v.nombre === cambiado.vendedor)?.ruta ?? "";
          }
          const bloqueada = accion.cambios.bloqueada ?? bloqueadaPorAtraso(cambiado, estado.reglas, estado.ahora);
          return { ...cambiado, bloqueada, estado: bloqueada ? "bloqueado" : cambiado.estado === "pendiente" ? "pendiente" : "activo" };
        }),
      };

    case "cliente/nuevo":
      return {
        ...estado,
        clientes: [normalizarPago(accion.cliente), ...estado.clientes],
        eventos: [evento(estado, { pedido: accion.cliente.codigo, operacion: "Crear socio de negocio", documento: accion.cliente.codigo, intentos: 1, resultado: "ok", detalle: `OK · ${accion.cliente.razon_social}` }), ...estado.eventos],
      };

    case "solicitud/aprobar": {
      const solicitud = estado.solicitudes.find((s) => s.id === accion.id);
      if (!solicitud) return estado;
      const solicitudes = estado.solicitudes.map((s) => (s.id === accion.id ? { ...s, estado: "aprobada" as const } : s));
      if (solicitud.tipo === "usuario_nuevo" && solicitud.cliente_id) {
        return {
          ...estado,
          solicitudes,
          clientes: estado.clientes.map((c) =>
            c.id === solicitud.cliente_id
              ? { ...c, usuarios: [...c.usuarios, { nombre: solicitud.contacto, rol: "Comprador" as const, telefono: solicitud.telefono, correo: "" }] }
              : c,
          ),
        };
      }
      const numero = Math.max(...estado.clientes.map((c) => Number(c.codigo.replace("C-", "")))) + 1;
      const codigo = `C-${String(numero).padStart(5, "0")}`;
      const ciudad = solicitud.direccion.split(",").pop()?.trim() ?? "";
      const cliente: Cliente = {
        id: solicitud.id.toLowerCase(),
        codigo,
        nombre: solicitud.nombre,
        razon_social: solicitud.razon_social,
        rnc: solicitud.rnc,
        direccion: solicitud.direccion.split(",")[0],
        ciudad,
        telefono: solicitud.telefono,
        correo: "",
        contacto: solicitud.contacto,
        tipo: accion.datos.tipo,
        lista: accion.datos.lista,
        vendedor: accion.datos.vendedor,
        ruta_vendedor: estado.vendedores.find((v) => v.nombre === accion.datos.vendedor)?.ruta ?? "",
        pago: accion.datos.limite > 0 ? "credito" : "contado",
        precios: "regla",
        limite: accion.datos.limite,
        usado: 0,
        plazo_dias: accion.datos.limite > 0 ? 30 : 0,
        bloqueada: false,
        piloto: accion.datos.lista_blanca,
        lista_blanca: accion.datos.lista_blanca,
        bloqueo_automatico: true,
        pide_sin_vendedor: true,
        estado: "activo",
        usuarios: [{ nombre: solicitud.contacto, rol: "Dueño", telefono: solicitud.telefono, correo: "" }],
        facturas: [],
        ultimo_pedido: null,
        promedio_mes: 0,
      };
      return reductor({ ...estado, solicitudes, ahora: anterior.ahora, secuencia: estado.secuencia }, { tipo: "cliente/nuevo", cliente });
    }

    case "solicitud/rechazar":
      return { ...estado, solicitudes: estado.solicitudes.map((s) => (s.id === accion.id ? { ...s, estado: "rechazada" } : s)) };

    case "devolucion/resolver": {
      const dev = estado.devoluciones.find((d) => d.id === accion.id);
      if (!dev) return estado;
      if (accion.decision === "fotos") {
        return { ...estado, devoluciones: estado.devoluciones.map((d) => (d.id === dev.id ? { ...d, estado: "en_revision", fotos_pedidas: true } : d)) };
      }
      if (accion.decision === "rechazar") {
        return { ...estado, devoluciones: estado.devoluciones.map((d) => (d.id === dev.id ? { ...d, estado: "rechazada", motivo_rechazo: accion.motivo ?? null } : d)) };
      }
      if (accion.decision === "cambio") {
        return { ...estado, devoluciones: estado.devoluciones.map((d) => (d.id === dev.id ? { ...d, estado: "cambio_enviado" } : d)) };
      }
      const nota = `B0400000${313 + estado.secuencia}`;
      const montoNota = Math.round(dev.precio * dev.cantidad * 1.18 * 100) / 100;
      return {
        ...estado,
        devoluciones: estado.devoluciones.map((d) => (d.id === dev.id ? { ...d, estado: "nota_emitida", nota_credito: nota } : d)),
        clientes: estado.clientes.map((c) => (c.id === dev.tienda_id ? { ...c, usado: Math.max(0, c.usado - montoNota) } : c)),
        eventos: [evento(estado, { pedido: dev.id, operacion: "Crear nota de crédito", documento: nota, intentos: 1, resultado: "ok", detalle: `OK · se aplica a ${dev.factura}` }), ...estado.eventos],
      };
    }

    case "pago/validar": {
      const pago = estado.pagos.find((p) => p.id === accion.id);
      if (!pago) return estado;
      const aplicado = accion.aplicar ?? pago.aplicar.map((a) => ({ factura: a.factura, aplicar: a.aplicar }));
      const totalAplicado = aplicado.reduce((s, a) => s + a.aplicar, 0);
      let siguiente: EstadoDemo = {
        ...estado,
        pagos: estado.pagos.map((p) =>
          p.id === pago.id ? { ...p, estado: "aprobado", aplicar: p.aplicar.map((a) => ({ ...a, aplicar: aplicado.find((x) => x.factura === a.factura)?.aplicar ?? 0 })) } : p,
        ),
        clientes: estado.clientes.map((c) => {
          if (c.id !== pago.tienda_id || pago.pedido) return c;
          const facturas = c.facturas
            .map((f) => {
              const aplica = aplicado.find((a) => a.factura === f.numero);
              return aplica ? { ...f, saldo: Math.max(0, f.saldo - aplica.aplicar) } : f;
            })
            .filter((f) => f.saldo > 0);
          const cambiado = { ...c, facturas, usado: Math.max(0, c.usado - totalAplicado) };
          const bloqueada = bloqueadaPorAtraso(cambiado, estado.reglas, estado.ahora);
          return { ...cambiado, bloqueada, estado: bloqueada ? "bloqueado" : "activo" };
        }),
        eventos: [evento(estado, { pedido: pago.id, operacion: "Registrar pago recibido", documento: pago.referencia, intentos: 1, resultado: "ok", detalle: pago.pedido ? `OK · pago del pedido ${pago.pedido}` : `OK · aplicado a ${pago.aplicar.map((a) => a.factura).join(", ")}` }), ...estado.eventos],
      };
      if (pago.pedido) {
        siguiente = reductor({ ...siguiente, ahora: anterior.ahora, secuencia: siguiente.secuencia }, { tipo: "pedido/estado", id: pago.pedido, estado: "aprobado" });
        siguiente = {
          ...siguiente,
          pedidos: siguiente.pedidos.map((p) => (p.id === pago.pedido ? { ...p, nota_interna: [p.nota_interna, `Pagó por transferencia (${pago.referencia}); lo validó ${quien}.`].filter(Boolean).join(" ") } : p)),
        };
      }
      return siguiente;
    }

    case "pago/rechazar":
      return { ...estado, pagos: estado.pagos.map((p) => (p.id === accion.id ? { ...p, estado: "rechazado", motivo_rechazo: accion.motivo } : p)) };

    case "reglas/guardar": {
      const nuevas: Auditoria[] = [];
      const reglas = estado.reglas.map((r) => {
        const cambio = accion.cambios[r.clave];
        if (!cambio || (cambio.valor === r.valor && cambio.dias === r.dias)) return r;
        const texto = cambio.valor !== r.valor
          ? `Cambió «${r.nombre}» de ${r.etiquetas[r.valor] ?? r.valor} a ${r.etiquetas[cambio.valor] ?? cambio.valor}`
          : `Cambió ${r.numero?.unidad === "%" ? "el umbral" : "los días"} de «${r.nombre}» de ${r.dias} a ${cambio.dias}${r.numero?.unidad === "%" ? " %" : ""}`;
        nuevas.push({ id: `a-${estado.secuencia}-${r.clave}`, fecha: estado.ahora, usuario: quien, texto });
        return { ...r, valor: cambio.valor, dias: cambio.dias };
      });
      return {
        ...estado,
        reglas,
        auditoria: [...nuevas, ...estado.auditoria],
        clientes: estado.clientes.map((c) => {
          if (!c.piloto) return c;
          const bloqueada = bloqueadaPorAtraso(c, reglas, estado.ahora);
          return { ...c, bloqueada, estado: bloqueada ? "bloqueado" : "activo" };
        }),
      };
    }

    case "transferencias":
      return {
        ...estado,
        transferencias: accion.config,
        auditoria: [{ id: `a-${estado.secuencia}-cuenta`, fecha: estado.ahora, usuario: quien, texto: "Actualizó la cuenta para transferencias" }, ...estado.auditoria],
      };

    case "mapa/clave":
      return {
        ...estado,
        auditoria: [
          { id: `a-${estado.auditoria.length}-mapa`, fecha: estado.ahora, usuario: quien, texto: accion.quitada ? "Quitó la API key del mapa" : "Cambió la API key del mapa" },
          ...estado.auditoria,
        ],
      };

    case "usuario/invitar":
      return { ...estado, usuarios: [...estado.usuarios, accion.usuario] };

    case "usuario/editar":
      return { ...estado, usuarios: estado.usuarios.map((u) => (u.id === accion.id ? { ...u, ...accion.cambios } : u)) };

    case "api/pedidos":
      return { ...estado, pedidos: accion.pedidos };

    case "api/reglas":
      return { ...estado, reglas: accion.reglas };

    case "reiniciar":
      return { ...inicial(), cuenta: estado.cuenta };
  }
}

interface ValorDemo {
  estado: EstadoDemo;
  enviar: (accion: Accion) => void;
}

const Contexto = createContext<ValorDemo | null>(null);

function desdeApi(p: Awaited<ReturnType<typeof api.pedidos>>[number], tiendas: Cliente[]): PedidoBO {
  const tienda = tiendas.find((c) => c.nombre === p.tienda);
  return {
    ...p,
    tienda_id: tienda?.id ?? p.tienda,
    motivo_espera: p.estado === "en_espera_de_credito" ? "sobre_limite" : null,
    borrador_sap: null,
    intentos_sap: p.orden_sap ? 1 : 0,
    error_sap: null,
    nota_interna: null,
    motivo_rechazo: null,
    tomado_por: null,
    descuento_pct: null,
    descuento_estado: null,
  };
}

export function ProveedorDemo({ children, usuarioInicial }: { children: ReactNode; usuarioInicial?: string | null }) {
  const [estado, enviarLocal] = useReducer(reductor, undefined, () => {
    const base = inicial();
    const cuenta = CUENTAS.find((c) => c.usuario === usuarioInicial);
    return cuenta ? { ...base, cuenta } : base;
  });

  useEffect(() => {
    if (FUENTE !== "api") return;
    let vivo = true;
    Promise.all([api.pedidos(), api.reglas()])
      .then(([pedidos, reglas]) => {
        if (!vivo) return;
        enviarLocal({ tipo: "api/pedidos", pedidos: pedidos.map((p) => desdeApi(p, estado.clientes)) });
        const locales = datosIniciales().reglas;
        enviarLocal({
          tipo: "api/reglas",
          reglas: reglas.map((r) => {
            const local = locales.find((l) => l.clave === r.clave);
            return {
              ...r,
              grupo: local?.grupo ?? "venta",
              por_defecto: local?.por_defecto ?? r.valor,
              etiquetas: local?.etiquetas ?? Object.fromEntries(r.opciones.map((o) => [o, o])),
              ayudas: local?.ayudas,
              numero: local?.numero,
            };
          }),
        });
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = useMemo<ValorDemo>(
    () => ({
      estado,
      enviar: (accion) => {
        enviarLocal(accion);
        if (FUENTE !== "api") return;
        if (accion.tipo === "pedido/estado") api.cambiarEstado(accion.id, accion.estado, accion.motivo).catch(() => undefined);
        if (accion.tipo === "reglas/guardar") {
          for (const [clave, cambio] of Object.entries(accion.cambios)) api.cambiarRegla(clave, cambio.valor).catch(() => undefined);
        }
      },
    }),
    [estado],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDemo() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useDemo debe usarse dentro de ProveedorDemo");
  return valor;
}

export function creditoDe(cliente: Cliente, ahora: string, reglas: ReglaBO[]) {
  const vencidas = cliente.facturas.filter((f) => f.saldo > 0 && f.estado === "vencida");
  const dias = diasRegla(reglas) ?? 60;
  const proximas = cliente.facturas
    .filter((f) => f.saldo > 0)
    .map((f) => ({ factura: f, edad: diasEntre(fechaAIso(f.fecha), ahora) }))
    .filter((x) => x.edad <= dias && x.edad >= dias - 4)
    .map((x) => ({ ...x, faltan: dias - x.edad }));
  return {
    contado: esContado(cliente),
    limite: cliente.limite,
    usado: cliente.usado,
    disponible: Math.max(0, cliente.limite - cliente.usado),
    vencido: vencidas.reduce((s, f) => s + f.saldo, 0),
    vencidas: vencidas.length,
    proximoBloqueo: proximas[0] ?? null,
    diasBloqueo: dias,
  };
}

export function usoConPedido(cliente: Cliente, pedido: PedidoBO) {
  if (esContado(cliente) || !cliente.limite) return null;
  return ((cliente.usado + pedido.total) / cliente.limite) * 100;
}

export function contadores(estado: EstadoDemo) {
  const hoy = estado.pedidos.filter((p) => diasEntre(p.recibido, estado.ahora) === 0);
  return {
    pedidos: hoy.length,
    aprobaciones: estado.pedidos.filter((p) => p.estado === "en_espera_de_credito").length,
    solicitudes: estado.solicitudes.filter((s) => s.estado === "pendiente").length,
    devoluciones: estado.devoluciones.filter((d) => d.estado === "recibida" || d.estado === "en_revision").length,
    pagos: estado.pagos.filter((p) => p.estado === "por_validar").length,
  };
}

export function resumenVendedores(estado: EstadoDemo) {
  const aPlanta = estado.reglas.find((r) => r.clave === "comision")?.valor === "planta";
  const delMes = estado.pedidos.filter((p) => p.estado !== "rechazado" && mismoMes(p.recibido, estado.ahora));
  return estado.vendedores.map((vendedor) => {
    const cartera = estado.clientes.filter((c) => c.vendedor === vendedor.nombre);
    const tomados = estado.pedidos.filter((p) => p.tomado_por === vendedor.nombre);
    const plataforma = delMes.filter((p) =>
      p.tomado_por ? p.tomado_por === vendedor.nombre : aPlanta ? vendedor.codigo === VENDEDOR_DE_PLANTA : cartera.some((c) => c.id === p.tienda_id),
    );
    const ventasPlataforma = plataforma.reduce((s, p) => s + p.total, 0);
    const ventas = vendedor.ventas_fuera + ventasPlataforma;
    return {
      vendedor,
      cartera,
      tomados,
      ventasPlataforma,
      ventas,
      avance: vendedor.meta_mes > 0 ? (ventas / vendedor.meta_mes) * 100 : null,
      comision: (ventas * vendedor.comision_pct) / 100,
      porAprobar: tomados.filter((p) => p.descuento_estado === "por_aprobar").length,
    };
  });
}

export type ResumenVendedor = ReturnType<typeof resumenVendedores>[number];

export function ventanaAnoche(ahora: string) {
  const inicio = inicioDelDia(ahora);
  return { desde: sumarMinutos(inicio, -5 * 60), hasta: sumarMinutos(inicio, 7 * 60) };
}

export function resumenDashboard(estado: EstadoDemo) {
  const { desde, hasta } = ventanaAnoche(estado.ahora);
  const vigentes = estado.pedidos.filter((p) => p.estado !== "rechazado");
  const hoy = vigentes.filter((p) => diasEntre(p.recibido, estado.ahora) === 0);
  const anoche = vigentes.filter((p) => p.recibido >= desde && p.recibido < hasta);
  const ventasHoy = hoy.reduce((s, p) => s + p.total, 0);
  const horaActual = horaLocal(estado.ahora);
  const semanaPasada = sumarMinutos(estado.ahora, -7 * 24 * 60);
  const mismoDiaPasado = vigentes.filter((p) => diasEntre(p.recibido, semanaPasada) === 0 && p.recibido <= semanaPasada);
  const ventasPasadas = mismoDiaPasado.reduce((s, p) => s + p.total, 0);
  const porCanal: Record<Canal, { total: number; fuera: number }> = {
    app: { total: 0, fuera: 0 },
    web: { total: 0, fuera: 0 },
    whatsapp: { total: 0, fuera: 0 },
  };
  for (const p of hoy) {
    porCanal[p.canal].total += 1;
    if (p.fuera_de_horario) porCanal[p.canal].fuera += 1;
  }
  const porHora = Array.from({ length: 24 }, (_, h) => ({
    hora: h,
    monto: hoy.filter((p) => horaLocal(p.recibido) === h).reduce((s, p) => s + p.total, 0),
    futura: h > horaActual,
  }));
  const espera = estado.pedidos.filter((p) => p.estado === "en_espera_de_credito");
  const semana = vigentes.filter((p) => diasEntre(p.recibido, estado.ahora) <= 6);
  const piloto = estado.clientes.filter((c) => c.piloto);
  return {
    ventasHoy,
    pedidosHoy: hoy.length,
    variacion: ventasPasadas > 0 ? ((ventasHoy - ventasPasadas) / ventasPasadas) * 100 : null,
    anoche,
    montoAnoche: anoche.reduce((s, p) => s + p.total, 0),
    espera,
    montoEspera: espera.reduce((s, p) => s + p.total, 0),
    devolucionesAbiertas: estado.devoluciones.filter((d) => d.estado === "recibida" || d.estado === "en_revision"),
    porCanal,
    porHora,
    tiendas: piloto.map((c) => ({ cliente: c, semana: semana.filter((p) => p.tienda_id === c.id).length })),
  };
}
