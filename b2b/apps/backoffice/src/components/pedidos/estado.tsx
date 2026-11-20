"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Canal, EstadoPedido } from "@/lib/contrato";
import type { EstadoSAP, PedidoBO } from "@/lib/mayoreo";
import { Insignia, Punto, type Tono } from "@/components/ui/insignia";
import { transicion } from "@/lib/movimiento";

export const ESTADOS: Record<EstadoPedido, { texto: string; tono: Tono }> = {
  recibido: { texto: "Recibido", tono: "neutro" },
  en_espera_de_credito: { texto: "En espera de crédito", tono: "alerta" },
  aprobado: { texto: "Aprobado", tono: "exito" },
  en_preparacion: { texto: "En preparación", tono: "solido" },
  despachado: { texto: "Despachado", tono: "info" },
  entregado: { texto: "Entregado", tono: "exito" },
  rechazado: { texto: "Rechazado", tono: "alerta" },
};

export const CANALES: Record<Canal, string> = { app: "App", web: "Web", whatsapp: "WhatsApp" };

export function etiquetaEstado(p: PedidoBO): { texto: string; tono: Tono } {
  if (p.estado === "recibido" && p.motivo_espera === "pago_previo") return { texto: "Pago pendiente", tono: "aviso" };
  if (p.estado === "recibido" && p.motivo_espera === "todo_el_stock") return { texto: "Aprobación de gerencia", tono: "aviso" };
  if (p.estado === "recibido" && p.error_sap) return { texto: "Error en SAP", tono: "alerta" };
  return ESTADOS[p.estado];
}

export function EstadoPedidoInsignia({ pedido }: { pedido: PedidoBO }) {
  const { texto, tono } = etiquetaEstado(pedido);
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={texto}
        initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
        transition={transicion.normal}
        className="inline-flex"
      >
        <Insignia tono={tono}>{texto}</Insignia>
      </motion.span>
    </AnimatePresence>
  );
}

export function estadoSAPDe(p: PedidoBO): { tipo: "ok" | "aviso" | "error" | "neutro"; texto: string } {
  const porConfirmar = p.lineas.filter((l) => l.por_confirmar).length;
  if (p.estado === "rechazado") return { tipo: "error", texto: p.borrador_sap ? `Borrador ${p.borrador_sap} anulado` : "Anulado en SAP" };
  if (p.error_sap) return { tipo: "error", texto: `Error · intento ${p.intentos_sap}/5` };
  if (p.en_cola) return { tipo: "aviso", texto: `En cola · reintento ${p.intentos_sap}` };
  if (p.borrador_sap && !p.orden_sap) return { tipo: "neutro", texto: `Borrador ${p.borrador_sap} · aprobación` };
  if (p.motivo_espera === "pago_previo") return { tipo: "neutro", texto: "Espera el pago" };
  if (p.motivo_espera === "todo_el_stock") return { tipo: "neutro", texto: "Espera a gerencia" };
  if (p.orden_sap) return { tipo: "ok", texto: `OV ${p.orden_sap}${porConfirmar ? ` · ${porConfirmar} por confirmar` : ""}` };
  return { tipo: "neutro", texto: "Sin enviar" };
}

export function EstadoSAPCelda({ pedido }: { pedido: PedidoBO }) {
  const { tipo, texto } = estadoSAPDe(pedido);
  return (
    <span className="inline-flex items-start gap-2 text-sm font-medium">
      <Punto tipo={tipo} className="mt-[5px]" />
      {texto}
    </span>
  );
}

export const TEXTO_SAP: Record<EstadoSAP, string> = {
  en_linea: "SAP en línea",
  lento: "SAP lento",
  caido: "SAP no responde",
};
