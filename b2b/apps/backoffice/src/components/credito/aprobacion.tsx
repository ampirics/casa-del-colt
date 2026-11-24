"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "@/lib/avisos";
import { Boton } from "@/components/ui/boton";
import { BarraUso } from "@/components/ui/datos";
import { Icono } from "@/components/marca/icono";
import { usePaneles } from "@/components/shell/paneles";
import { DialogoParcial, DialogoRechazar } from "@/components/pedidos/dialogos";
import { CANALES } from "@/components/pedidos/estado";
import { TEXTO_CONTADO, useDemo, creditoDe, usoConPedido } from "@/datos/demo";
import type { PedidoBO } from "@/lib/mayoreo";
import { cuando, porcentaje, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA, EASE_SALIDA } from "@/lib/movimiento";

export const salidaTarjeta = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_PISTA } },
  exit: { opacity: 0, x: 48, transition: { duration: 0.26, ease: EASE_SALIDA } },
};

function useAprobar(pedido: PedidoBO) {
  const { estado, enviar } = useDemo();
  const [aprobando, setAprobando] = useState(false);
  async function aprobar() {
    setAprobando(true);
    await esperar(750);
    enviar({ tipo: "pedido/estado", id: pedido.id, estado: "aprobado" });
    toast(`${pedido.id} aprobado`, {
      description: estado.sap.estado === "caido" ? "SAP no responde: quedó en la cola." : `El borrador ${pedido.borrador_sap ?? ""} pasó a orden de venta en SAP.`,
    });
  }
  return { aprobando, aprobar };
}

export function AprobacionCompacta({ pedido }: { pedido: PedidoBO }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const { aprobando, aprobar } = useAprobar(pedido);
  const [rechazar, setRechazar] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);
  const uso = cliente ? usoConPedido(cliente, pedido) : null;
  return (
    <motion.li layout {...salidaTarjeta} className="rounded-md border border-linea bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => abrir("pedido", pedido.id)} className="min-w-0 text-left">
          <span className="block font-bold leading-tight underline-offset-4 hover:underline">{pedido.tienda}</span>
          <span className="block text-sm text-texto-3">
            {pedido.id} · {CANALES[pedido.canal]}
          </span>
        </button>
        <span className="cifra whitespace-nowrap text-lg font-extrabold">{rd(pedido.total)}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-bold text-rojo-oscuro">{uso !== null ? `Uso del límite ${porcentaje(uso)}` : TEXTO_CONTADO}</span>
        <span className="flex gap-2">
          <Boton tamano="sm" variante="peligro" onClick={() => setRechazar(true)}>
            Rechazar
          </Boton>
          <Boton tamano="sm" variante="primario" cargando={aprobando} onClick={aprobar}>
            Aprobar
          </Boton>
        </span>
      </div>
      <DialogoRechazar pedido={pedido} abierto={rechazar} alCambiar={setRechazar} />
    </motion.li>
  );
}

export function AprobacionCompleta({ pedido, enfocada }: { pedido: PedidoBO; enfocada?: boolean }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const { aprobando, aprobar } = useAprobar(pedido);
  const [rechazar, setRechazar] = useState(false);
  const [parcial, setParcial] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);
  if (!cliente) return null;
  const credito = creditoDe(cliente, estado.ahora, estado.reglas);
  const uso = usoConPedido(cliente, pedido) ?? 0;
  const cabe = uso <= 100;

  return (
    <motion.li
      layout
      {...salidaTarjeta}
      className={cn(
        "grid gap-6 rounded-md border bg-white p-5 transition-[border-color,box-shadow] duration-200 md:p-6 xl:grid-cols-[260px_minmax(0,1fr)_220px]",
        enfocada ? "border-tinta shadow-[inset_0_0_0_1px_#111]" : "border-linea",
      )}
    >
      <div className="min-w-0">
        <h3 className="titular text-2xl leading-tight">{pedido.tienda}</h3>
        <p className="mt-1 text-base text-texto-2">
          {cliente.ciudad} · {cliente.vendedor}
        </p>
        <button type="button" onClick={() => abrir("pedido", pedido.id)} className="mt-1 text-left text-sm font-bold underline-offset-4 hover:underline">
          {pedido.id} · {CANALES[pedido.canal]} · {cuando(pedido.recibido, estado.ahora)}
        </button>
        <div className="cifra mt-3 text-[34px] font-extrabold leading-none">{rd(pedido.total, "siempre")}</div>
      </div>

      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-texto-2">Uso del límite con este pedido</span>
          <span className={cn("cifra text-lg font-extrabold", cabe ? "text-exito" : "text-rojo-oscuro")}>{porcentaje(uso)}</span>
        </div>
        <BarraUso usado={cliente.usado} pedido={pedido.total} limite={cliente.limite} className="mt-2" />
        <div className="mt-3 grid grid-cols-3 gap-4">
          <div>
            <div className="text-sm text-texto-3">Límite</div>
            <div className="cifra font-bold">{rd(cliente.limite)}</div>
          </div>
          <div>
            <div className="text-sm text-texto-3">Saldo</div>
            <div className="cifra font-bold">{rd(cliente.usado)}</div>
          </div>
          <div>
            <div className="text-sm text-texto-3">Vencidas</div>
            <div className={cn("font-bold", credito.vencidas ? "text-rojo-oscuro" : "text-tinta")}>
              {credito.vencidas ? `${credito.vencidas} · ${rd(credito.vencido)}` : "Ninguna"}
            </div>
          </div>
        </div>
        {credito.proximoBloqueo && (
          <div className="mt-4 flex gap-3 rounded-[3px] bg-rojo-suave px-4 py-3">
            <Icono nombre="est-credito-espera" className="h-7 w-7" />
            <div>
              <div className="font-bold text-rojo-oscuro">
                {credito.proximoBloqueo.factura.numero} cumple {credito.diasBloqueo} días en {credito.proximoBloqueo.faltan} día{credito.proximoBloqueo.faltan === 1 ? "" : "s"}
              </div>
              <div className="text-sm text-texto-2">Se bloquea si no se paga antes.</div>
            </div>
          </div>
        )}
        {cabe && (
          <p className="mt-4 rounded-[3px] bg-exito-suave px-4 py-3 text-sm font-semibold text-exito">
            Ya cabe en el límite: el pago que entró liberó crédito.
          </p>
        )}
        {pedido.nota_interna && <p className="mt-3 text-sm text-texto-2">Nota: {pedido.nota_interna}</p>}
      </div>

      <div className="flex flex-col gap-2.5">
        <Boton variante="primario" ancho="completo" cargando={aprobando} onClick={aprobar}>
          Aprobar
        </Boton>
        <Boton ancho="completo" onClick={() => setParcial(true)}>
          Aprobar parcial
        </Boton>
        <Boton variante="peligro" ancho="completo" onClick={() => setRechazar(true)}>
          Rechazar
        </Boton>
      </div>
      <DialogoRechazar pedido={pedido} abierto={rechazar} alCambiar={setRechazar} />
      <DialogoParcial pedido={pedido} abierto={parcial} alCambiar={setParcial} />
    </motion.li>
  );
}
