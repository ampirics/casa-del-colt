"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { EstadoPedido } from "@/lib/contrato";
import type { PedidoBO } from "@/lib/mayoreo";
import { CANALES, ESTADOS } from "./estado";
import { cuando } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EASE_PISTA, transicion } from "@/lib/movimiento";

const MOTIVOS: Record<string, string> = {
  sobre_limite: "regla «pedido sobre el límite»",
  todo_el_stock: "regla «se lleva todo el stock»",
  pago_previo: "paga antes del despacho",
};

export function LineaTiempo({ pedido, ahora }: { pedido: PedidoBO; ahora: string }) {
  const tuvoEspera = pedido.historial.some((h) => h.estado === "en_espera_de_credito");
  const camino: EstadoPedido[] =
    pedido.estado === "rechazado"
      ? ["recibido", ...(tuvoEspera ? (["en_espera_de_credito"] as EstadoPedido[]) : []), "rechazado"]
      : ["recibido", ...(tuvoEspera ? (["en_espera_de_credito"] as EstadoPedido[]) : []), "aprobado", "en_preparacion", "despachado", "entregado"];
  const actual = camino.indexOf(pedido.estado);

  return (
    <ol className="relative">
      {camino.map((paso, i) => {
        const hecho = i < actual || (i === actual && ["entregado", "rechazado"].includes(paso));
        const esActual = i === actual && !hecho;
        const registro = [...pedido.historial].reverse().find((h) => h.estado === paso);
        const ultimo = i === camino.length - 1;
        const rojo = esActual && (paso === "en_espera_de_credito" || paso === "recibido");
        let detalle = registro ? cuando(registro.fecha, ahora) : null;
        if (paso === "recibido" && registro) detalle = `${detalle} · ${CANALES[pedido.canal]}`;
        if (paso === "en_espera_de_credito" && pedido.motivo_espera) detalle = `${detalle} · ${MOTIVOS[pedido.motivo_espera]}`;
        if (paso === "recibido" && esActual && pedido.motivo_espera) detalle = `${detalle} · ${MOTIVOS[pedido.motivo_espera]}`;
        if (paso === "aprobado" && registro && pedido.orden_sap) detalle = `${detalle} · OV ${pedido.orden_sap}`;
        if (paso === "en_preparacion" && registro) detalle = `${detalle} · almacén ${pedido.almacen}`;
        if (paso === "despachado" && registro && pedido.factura) detalle = `${detalle} · factura ${pedido.factura}`;
        if (paso === "rechazado" && pedido.motivo_rechazo) detalle = `${detalle} · ${pedido.motivo_rechazo}`;
        return (
          <li key={paso} className="relative flex gap-4 pb-6 last:pb-0">
            {!ultimo && (
              <span className="absolute left-[13px] top-7 h-[calc(100%-28px)] w-[2px] bg-[#E1E1E1]" aria-hidden="true">
                <motion.span
                  className="absolute inset-0 origin-top bg-tinta"
                  initial={false}
                  animate={{ scaleY: i < actual ? 1 : 0 }}
                  transition={{ duration: 0.5, ease: EASE_PISTA, delay: 0.1 }}
                />
              </span>
            )}
            <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center">
              <motion.span
                initial={false}
                animate={{
                  backgroundColor: hecho ? (paso === "rechazado" ? "#ED1821" : "#111111") : "#FFFFFF",
                  borderColor: hecho ? (paso === "rechazado" ? "#ED1821" : "#111111") : esActual ? "#ED1821" : "#C9C9C9",
                  scale: esActual ? [1, 1.12, 1] : 1,
                }}
                transition={{ duration: 0.4, ease: EASE_PISTA }}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2"
              >
                {hecho && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={transicion.resorte}>
                    <Check className="h-3.5 w-3.5 text-white" strokeWidth={3.2} />
                  </motion.span>
                )}
                {esActual && <motion.span layoutId={`actual-${pedido.id}`} className="h-2.5 w-2.5 rounded-full bg-rojo" transition={transicion.resorte} />}
              </motion.span>
            </span>
            <div className="min-w-0 pt-0.5">
              <div
                className={cn(
                  "text-base leading-tight",
                  hecho && "font-bold",
                  esActual && "titular text-lg",
                  !hecho && !esActual && "text-texto-3",
                )}
              >
                {ESTADOS[paso].texto}
              </div>
              {detalle && <div className={cn("mt-1 text-sm", rojo ? "text-rojo-oscuro" : "text-texto-3")}>{detalle}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
