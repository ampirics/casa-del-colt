"use client";

import { Icono } from "@/components/marca/icono";
import { BarraCredito } from "@/components/cuenta/credito";
import { AvisoBloque } from "@/components/ui/piezas";
import type { Carrito } from "@/lib/contrato";
import { porcentaje, rd } from "@/lib/formato";
import { usePortal } from "@/lib/portal";

export function Totales({ carrito }: { carrito: Carrito }) {
  const { credito, esDueno } = usePortal();
  const unidades = carrito.lineas.reduce((a, l) => a + l.cantidad, 0);
  const conCredito = esDueno && credito && credito.limite > 0;
  return (
    <>
      <dl className="space-y-3">
        <div className="flex justify-between gap-4">
          <dt className="text-texto-2">Subtotal ({unidades} und.)</dt>
          <dd className="cifra font-bold">{rd(carrito.subtotal, "siempre")}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-texto-2">ITBIS 18 %</dt>
          <dd className="cifra font-bold">{rd(carrito.itbis, "siempre")}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-linea pt-3">
          <dt className="titular text-2xl">Total</dt>
          <dd className="cifra text-3xl font-bold">{rd(carrito.total, "siempre")}</dd>
        </div>
      </dl>
      {conCredito && (
        <div className="mt-4">
          <BarraCredito credito={credito} carrito={carrito} />
          <p className="mt-2 text-sm font-semibold text-texto-2">
            Uso del límite después del pedido: {porcentaje(((credito.usado + carrito.total) / credito.limite) * 100)}
          </p>
        </div>
      )}
      {carrito.pasa_del_disponible_por > 0 && (
        <div className="mt-4">
          <AvisoBloque titulo={`Este pedido pasa tu disponible por ${rd(carrito.pasa_del_disponible_por, "siempre")}`} icono={<Icono nombre="est-credito-espera" />}>
            Quedará en espera de aprobación de crédito.
          </AvisoBloque>
        </div>
      )}
    </>
  );
}
