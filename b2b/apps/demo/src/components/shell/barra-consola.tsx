"use client";

import { Avisos } from "./avisos";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import * as RM from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, MessageSquare, Users } from "lucide-react";
import { useAhora, useConsola } from "@/datos/consola";
import { diaSemana, hora } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { transicion } from "@/lib/movimiento";

export const PESTANAS = [
  { ruta: "/consola/mapa", texto: "Mapa del entorno" },
  { ruta: "/consola/control", texto: "Panel de control" },
  { ruta: "/consola/base-de-datos", texto: "Base de datos" },
  { ruta: "/consola/cola", texto: "Cola de pedidos" },
  { ruta: "/consola/correo", texto: "Correo" },
  { ruta: "/consola/pasarela", texto: "Pasarela de pago" },
  { ruta: "/consola/eventos", texto: "Eventos" },
];

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function textoReloj(iso: string) {
  const fecha = new Date(new Date(iso).getTime() - 4 * 3_600_000);
  return `${diaSemana(iso).slice(0, 3)} ${fecha.getUTCDate()} ${MESES[fecha.getUTCMonth()]} · ${hora(iso)}`;
}

export function SelectorTienda({ oscuro = true }: { oscuro?: boolean }) {
  const { estado, enviar } = useConsola();
  const pilotos = estado.clientes.filter((c) => c.piloto);
  const actual = pilotos.find((c) => c.id === estado.tienda);
  return (
    <RM.Root>
      <RM.Trigger
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-md border px-3.5 text-sm transition-colors",
          oscuro ? "border-white/20 text-white hover:border-white/50 data-[state=open]:border-white/60" : "border-linea-fuerte bg-white hover:border-tinta",
        )}
      >
        <span className={oscuro ? "text-white/60" : "text-texto-3"}>Tienda:</span>
        <span className="font-bold">{actual?.nombre}</span>
        <ChevronDown className="h-4 w-4" />
      </RM.Trigger>
      <RM.Portal>
        <RM.Content align="end" sideOffset={6} className="z-50 min-w-[280px] rounded-md border border-linea bg-white p-1 shadow-menu data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1">
          <RM.RadioGroup value={estado.tienda} onValueChange={(id) => enviar({ tipo: "tienda", id })}>
            {pilotos.map((c) => (
              <RM.RadioItem key={c.id} value={c.id} className="relative flex min-h-11 cursor-pointer select-none items-center rounded-[3px] py-2 pl-9 pr-3 outline-none data-[highlighted]:bg-lienzo">
                <RM.ItemIndicator className="absolute left-3">
                  <Check className="h-4 w-4 text-rojo" strokeWidth={3} />
                </RM.ItemIndicator>
                <span>
                  <span className="block text-sm font-semibold">{c.nombre}</span>
                  <span className="block text-xs text-texto-3">
                    {c.ciudad} · {c.bloqueada ? "bloqueada por atraso" : c.limite === 0 ? "sin crédito" : "con crédito"}
                  </span>
                </span>
              </RM.RadioItem>
            ))}
          </RM.RadioGroup>
        </RM.Content>
      </RM.Portal>
    </RM.Root>
  );
}

export function Reloj() {
  const ahora = useAhora();
  return (
    <div className="inline-flex h-11 items-center gap-2 rounded-md bg-rojo-fuerte px-4 text-sm font-bold text-white" aria-live="off">
      <span className="hidden sm:inline">Reloj de la demo ·</span>
      <span className="cifra whitespace-nowrap">{textoReloj(ahora)}</span>
    </div>
  );
}

export function BarraConsola() {
  const ruta = usePathname();
  const { estado } = useConsola();
  const sinLeer = estado.correos.filter((c) => c.tienda === estado.tienda && !c.leido).length;
  return (
    <header className="sticky top-0 z-30">
      <div className="zona-oscura flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 bg-black px-4 py-2.5 text-white md:px-6">
        <Link href="/" className="group flex items-center gap-3" aria-label="Volver al selector de cuentas">
          <span className="titular flex h-10 w-10 items-center justify-center rounded-[3px] bg-rojo-fuerte text-lg">D</span>
          <span className="leading-tight">
            <span className="titular block text-xl">Consola de la demo</span>
            <span className="block text-xs text-white/60">LCDC Autopartes · Ampirics</span>
          </span>
        </Link>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link href="/whatsapp" className="inline-flex h-11 items-center gap-2 rounded-md border border-white/15 px-3.5 text-sm font-semibold transition-colors hover:bg-white/10">
            <MessageSquare className="h-4 w-4" />
            WhatsApp
          </Link>
          <Link href="/" className="hidden h-11 items-center gap-2 rounded-md border border-white/15 px-3.5 text-sm font-semibold transition-colors hover:bg-white/10 md:inline-flex">
            <Users className="h-4 w-4" />
            Cuentas
          </Link>
          <SelectorTienda />
          <Reloj />
        </div>
      </div>
      <nav className="border-b border-linea bg-white" aria-label="Secciones de la consola">
        <ul className="flex gap-1 overflow-x-auto px-2 md:px-4">
          {PESTANAS.map((p) => {
            const activa = ruta === p.ruta;
            const cuenta = p.ruta.endsWith("cola") ? estado.cola.length : p.ruta.endsWith("correo") ? sinLeer : 0;
            return (
              <li key={p.ruta}>
                <Link
                  href={p.ruta}
                  aria-current={activa ? "page" : undefined}
                  className={cn("relative flex h-14 items-center gap-2 whitespace-nowrap px-3.5 text-base transition-colors", activa ? "font-bold text-tinta" : "font-medium text-texto-2 hover:text-tinta")}
                >
                  {p.texto}
                  {p.ruta.endsWith("eventos") && <span className="h-2 w-2 animate-latido rounded-full bg-rojo" aria-hidden="true" />}
                  {cuenta > 0 && <span className="cifra flex h-5 min-w-5 items-center justify-center rounded-full bg-rojo-fuerte px-1.5 text-xs font-bold text-white">{cuenta}</span>}
                  {activa && <motion.span layoutId="pestana-consola" className="absolute inset-x-2 bottom-0 h-[3px] bg-rojo" transition={transicion.resorte} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Avisos enCabecera />
    </header>
  );
}
