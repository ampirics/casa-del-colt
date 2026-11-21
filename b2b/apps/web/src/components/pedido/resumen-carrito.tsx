"use client";

import Link from "next/link";
import { Icono } from "@/components/marca/icono";
import { BarraCredito } from "@/components/cuenta/credito";
import { Boton } from "@/components/ui/boton";
import { Cantidad, Foto, Insignia } from "@/components/ui/piezas";
import type { LineaCarrito } from "@/lib/contrato";
import { monto, rd } from "@/lib/formato";
import { usePortal } from "@/lib/portal";
import { useLineaCarrito } from "./comunes";

function Linea({ linea }: { linea: LineaCarrito }) {
  const { cambiar, ocupado } = useLineaCarrito(linea.pieza.codigo);
  return (
    <li className="flex gap-3 py-3">
      <Foto src={linea.pieza.foto} alt={linea.pieza.nombre} className="h-12 w-12" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 break-words text-sm font-semibold">{linea.pieza.nombre}</p>
          <p className="cifra shrink-0 font-bold">{monto(linea.subtotal)}</p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Cantidad compacto valor={linea.cantidad} onCambio={cambiar} deshabilitado={ocupado} etiqueta={`Cantidad de ${linea.pieza.nombre}`} />
          {linea.por_confirmar && <Insignia clase="bg-aviso-suave text-aviso">Por confirmar</Insignia>}
        </div>
      </div>
    </li>
  );
}

/** Carrito al lado del catálogo. */
export function ResumenCarrito() {
  const { carrito, credito, esDueno } = usePortal();
  const lineas = carrito?.lineas ?? [];
  return (
    <div className="tarjeta p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="titular flex items-center gap-2 text-xl">
          <Icono nombre="nav-carrito" className="h-7 w-7" /> Tu carrito
        </h2>
        <span className="cifra flex h-7 min-w-7 items-center justify-center rounded-full bg-rojo px-2 text-sm font-bold text-white">{lineas.length}</span>
      </div>
      {lineas.length === 0 ? (
        <p className="mt-4 text-texto-2">Vacío. Agrega piezas desde la lista.</p>
      ) : (
        <>
          <ul className="mt-2 max-h-[420px] divide-y divide-linea overflow-y-auto">
            {lineas.map((l) => (
              <Linea key={l.pieza.codigo} linea={l} />
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-linea pt-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-texto-2">Subtotal</dt>
              <dd className="cifra font-semibold">{rd(carrito!.subtotal, "siempre")}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-texto-2">ITBIS 18 %</dt>
              <dd className="cifra font-semibold">{rd(carrito!.itbis, "siempre")}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-1 text-base">
              <dt className="font-bold">Total</dt>
              <dd className="cifra text-lg font-bold">{rd(carrito!.total, "siempre")}</dd>
            </div>
          </dl>
          {esDueno && credito && credito.limite > 0 && <BarraCredito credito={credito} carrito={carrito} className="mt-3" />}
          {carrito!.pasa_del_disponible_por > 0 && (
            <p className="mt-2 text-sm font-semibold text-rojo-oscuro">
              Pasa tu disponible por {rd(carrito!.pasa_del_disponible_por, "siempre")}; quedará en espera de aprobación.
            </p>
          )}
          <div className="mt-4 space-y-2">
            <Boton asChild variante="rojo" ancho="completo">
              <Link href="/checkout">Continuar al pedido</Link>
            </Boton>
            <Boton asChild ancho="completo">
              <Link href="/carrito">Ir al carrito</Link>
            </Boton>
          </div>
        </>
      )}
    </div>
  );
}
