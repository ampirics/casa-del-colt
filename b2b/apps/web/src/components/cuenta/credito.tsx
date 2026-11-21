"use client";

import type { Carrito, Credito, Factura } from "@/lib/contrato";
import { fechaAIso, fechaLarga, porcentaje, rd } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Barra de uso del límite: negro lo usado, rojo lo que suma el carrito. */
export function BarraCredito({ credito, carrito, className }: { credito: Credito; carrito?: Carrito | null; className?: string }) {
  const limite = Math.max(credito.limite, 1);
  const usado = Math.min(100, (credito.usado / limite) * 100);
  const extra = Math.min(100 - usado, ((carrito?.total ?? 0) / limite) * 100);
  return (
    <div
      className={cn("flex h-3 w-full overflow-hidden rounded-full bg-linea", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={credito.limite}
      aria-valuenow={credito.usado}
      aria-label={`Usado ${rd(credito.usado)} de ${rd(credito.limite)}`}
    >
      <span className="h-full bg-tinta" style={{ width: `${usado}%` }} />
      {extra > 0 && <span className="h-full bg-rojo" style={{ width: `${extra}%` }} />}
    </div>
  );
}

export function TarjetaCredito({ credito, carrito }: { credito: Credito; carrito: Carrito | null }) {
  if (credito.limite <= 0) {
    return (
      <div className="tarjeta p-5">
        <p className="font-semibold text-texto-2">Sin crédito</p>
        <p className="mt-2 text-texto-2">Tu tienda paga con tarjeta o transferencia antes del despacho.</p>
      </div>
    );
  }
  const pasa = (carrito?.pasa_del_disponible_por ?? 0) > 0;
  return (
    <div className="tarjeta p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-texto-2">Crédito disponible</p>
        <p className="text-sm text-texto-3">Plazo {credito.plazo_dias} días</p>
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className={cn("cifra text-4xl font-extrabold italic", credito.disponible < 0 && "text-rojo-oscuro")}>{rd(credito.disponible)}</span>
        <span className="cifra text-texto-2">de {rd(credito.limite)}</span>
      </p>
      <BarraCredito credito={credito} carrito={carrito} className="mt-4" />
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        <span className="cifra text-texto-2">
          Usado {rd(credito.usado)} · {porcentaje((credito.usado / credito.limite) * 100)}
        </span>
        {pasa && (
          <span className="flex items-center gap-1.5 font-semibold text-rojo-oscuro">
            <span className="h-2 w-2 bg-rojo" aria-hidden="true" /> Tu carrito pasa el disponible
          </span>
        )}
      </div>
    </div>
  );
}

const DIA = 86_400_000;

export function diasDesde(fecha: string, ahora = new Date()) {
  return Math.floor((ahora.getTime() - new Date(fechaAIso(fecha)).getTime()) / DIA);
}

/** La factura con saldo más vieja, si se acerca o pasa de los 60 días del bloqueo. */
export function facturaPorBloquear(facturas: Factura[], dias = 60) {
  const conSaldo = facturas.filter((f) => f.tipo === "factura" && f.saldo > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const vieja = conSaldo[0];
  if (!vieja) return null;
  const edad = diasDesde(vieja.fecha);
  if (edad < dias - 15) return null;
  const cumple = new Date(new Date(fechaAIso(vieja.fecha)).getTime() + dias * DIA).toISOString();
  return { factura: vieja, edad, pasada: edad >= dias, cumple: fechaLarga(cumple) };
}
