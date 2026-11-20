"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import * as RM from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, ChevronsUpDown, RotateCcw } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Logotipo } from "@/components/marca/logotipo";
import { Destello, Icono } from "@/components/marca/icono";
import { Consejo } from "@/components/ui/controles";
import { useDemo, contadores } from "@/datos/demo";
import { CUENTAS } from "@/datos/semilla";
import { modulosDe, NOMBRE_ROL } from "@/lib/permisos";
import { cn, iniciales } from "@/lib/utils";
import { transicion } from "@/lib/movimiento";

const FUTUROS = ["CRM", "Inventario", "Contabilidad"];

const estiloMenu =
  "z-50 min-w-[260px] overflow-hidden rounded-md border border-[#2A2A2A] bg-[#111] p-1 text-white shadow-menu data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95";

function SelectorModulo() {
  return (
    <RM.Root>
      <RM.Trigger className="group flex h-14 w-full items-center gap-3 rounded-[3px] border border-[#2E2E2E] bg-[#0D0D0D] px-3 text-left transition-colors hover:border-[#4A4A4A] data-[state=open]:border-[#5A5A5A]">
        <span className="titular flex h-9 w-9 items-center justify-center rounded-[3px] bg-rojo-fuerte text-lg text-white">M</span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-menu-tenue">Módulo</span>
          <span className="titular block text-lg leading-tight">Mayoreo</span>
        </span>
        <ChevronsUpDown className="h-4 w-4 text-menu-tenue" />
      </RM.Trigger>
      <RM.Portal>
        <RM.Content align="start" sideOffset={6} className={estiloMenu}>
          <RM.Item className="flex h-11 items-center gap-3 rounded-[3px] px-3 text-sm font-semibold outline-none data-[highlighted]:bg-white/10">
            <span className="titular flex h-6 w-6 items-center justify-center rounded-[2px] bg-rojo-fuerte text-xs">M</span>
            Mayoreo
            <Check className="ml-auto h-4 w-4 text-rojo" strokeWidth={3} />
          </RM.Item>
          {FUTUROS.map((m) => (
            <RM.Item key={m} disabled className="flex h-11 items-center gap-3 rounded-[3px] px-3 text-sm text-white/45 outline-none">
              <span className="h-6 w-6 rounded-[2px] border border-white/20" />
              {m}
              <span className="ml-auto text-xs">Próximamente</span>
            </RM.Item>
          ))}
        </RM.Content>
      </RM.Portal>
    </RM.Root>
  );
}

function MenuCuenta() {
  const { estado, enviar } = useDemo();
  const { cuenta } = estado;
  return (
    <RM.Root>
      <RM.Trigger className="flex w-full items-center gap-3 rounded-[3px] p-2 text-left transition-colors hover:bg-white/[0.06] data-[state=open]:bg-white/[0.06]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rojo-fuerte text-sm font-bold">{iniciales(cuenta.nombre)}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold leading-tight">{cuenta.nombre}</span>
          <span className="block text-xs leading-snug text-menu-tenue">{cuenta.titulo}</span>
        </span>
      </RM.Trigger>
      <RM.Portal>
        <RM.Content side="top" align="start" sideOffset={8} className={estiloMenu}>
          <RM.Label className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-[0.06em] text-white/50">Entrar como</RM.Label>
          <RM.RadioGroup
            value={cuenta.usuario}
            onValueChange={(usuario) => {
              enviar({ tipo: "cuenta", usuario });
              const nueva = CUENTAS.find((c) => c.usuario === usuario);
              if (nueva) toast(`Ahora ves el módulo como ${nueva.nombre}`, { description: NOMBRE_ROL[nueva.rol] });
            }}
          >
            {CUENTAS.map((c) => (
              <RM.RadioItem key={c.usuario} value={c.usuario} className="flex h-12 cursor-pointer items-center gap-3 rounded-[3px] px-3 outline-none data-[highlighted]:bg-white/10">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-2xs font-bold">{iniciales(c.nombre)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight">{c.nombre}</span>
                  <span className="block text-xs text-white/55">{NOMBRE_ROL[c.rol]}</span>
                </span>
                <RM.ItemIndicator>
                  <Check className="h-4 w-4 text-rojo" strokeWidth={3} />
                </RM.ItemIndicator>
              </RM.RadioItem>
            ))}
          </RM.RadioGroup>
          <RM.Separator className="my-1 h-px bg-white/10" />
          <RM.Item
            onSelect={() => {
              enviar({ tipo: "reiniciar" });
              toast("Datos de la demo reiniciados", { description: "Todo volvió al viernes 20 de noviembre, 10:24 a.m." });
            }}
            className="flex h-11 cursor-pointer items-center gap-3 rounded-[3px] px-3 text-sm outline-none data-[highlighted]:bg-white/10"
          >
            <RotateCcw className="h-4 w-4 text-white/70" />
            Reiniciar datos de la demo
          </RM.Item>
        </RM.Content>
      </RM.Portal>
    </RM.Root>
  );
}

export function MenuLateral({ alNavegar }: { alNavegar?: () => void }) {
  const ruta = usePathname();
  const { estado } = useDemo();
  const cuentas = contadores(estado);
  const modulos = modulosDe(estado.cuenta.rol);
  const lista = useRef<HTMLElement>(null);
  const [masAbajo, setMasAbajo] = useState(false);

  useEffect(() => {
    const nodo = lista.current;
    if (!nodo) return;
    const medir = () => setMasAbajo(nodo.scrollHeight - nodo.scrollTop - nodo.clientHeight > 4);
    medir();
    nodo.addEventListener("scroll", medir, { passive: true });
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => {
      nodo.removeEventListener("scroll", medir);
      observador.disconnect();
    };
  }, [modulos.length]);

  return (
    <div className="zona-oscura flex h-full flex-col bg-menu text-white">
      <div className="px-6 pb-5 pt-6">
        <Logotipo />
      </div>
      <div className="px-4">
        <SelectorModulo />
      </div>
      <p className="mt-2.5 flex items-center gap-2 px-6 text-xs text-[#8A8A8A]">
        <span className="h-1.5 w-1.5 bg-[#4A4A4A]" aria-hidden="true" />
        {FUTUROS.join(" · ")} · próximamente
      </p>
      <div className="mx-4 my-3 h-px bg-menu-linea" />
      <div className="relative min-h-0 flex-1">
        <nav ref={lista} aria-label="Secciones de Mayoreo" className="h-full overflow-y-auto px-3 pb-2">
          <ul>
          {modulos.map((m) => {
            const activo = m.ruta === "/" ? ruta === "/" : ruta.startsWith(m.ruta);
            const cuenta = m.contador ? cuentas[m.contador] : 0;
            return (
              <li key={m.ruta}>
                <Link
                  href={m.ruta}
                  onClick={alNavegar}
                  data-activo={activo}
                  aria-current={activo ? "page" : undefined}
                  className={cn(
                    "group relative flex h-11 items-center gap-3 rounded-[3px] px-2.5 text-[14px] transition-colors duration-150",
                    activo ? "font-bold text-white" : "font-medium text-menu-texto hover:bg-menu-hover hover:text-white",
                  )}
                >
                  {activo && (
                    <motion.span layoutId="menu-activo" className="absolute inset-0 rounded-[3px] bg-menu-activo" transition={transicion.resorte}>
                      <span className="absolute inset-y-0 left-0 w-[3px] bg-rojo" />
                    </motion.span>
                  )}
                  <Icono nombre={m.icono} className="relative h-7 w-7 text-white" />
                  <span className="relative min-w-0 flex-1 leading-tight">{m.nombre}</span>
                  {cuenta > 0 && (
                    <motion.span
                      key={cuenta}
                      initial={{ scale: 1.35, opacity: 0.4 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={transicion.resorte}
                      className={cn(
                        "cifra relative flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold",
                        m.urgente ? "bg-rojo-fuerte text-white" : "bg-[#2B2B2B] text-white",
                      )}
                      aria-label={`${cuenta} pendientes`}
                    >
                      {cuenta}
                    </motion.span>
                  )}
                </Link>
              </li>
            );
          })}
          </ul>
        </nav>
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 flex h-12 items-end justify-center bg-gradient-to-t from-black via-black/80 to-transparent pb-1 transition-opacity duration-200",
            masAbajo ? "opacity-100" : "opacity-0",
          )}
          aria-hidden="true"
        >
          <ChevronDown className="h-4 w-4 text-white/60" />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-menu-linea p-3">
        <div className="min-w-0 flex-1">
          <MenuCuenta />
        </div>
        <Consejo texto="Asistente LCDC">
          <button
            type="button"
            onClick={() => {
              alNavegar?.();
              window.dispatchEvent(new Event("abrir-asistente"));
            }}
            aria-label="Abrir el asistente LCDC"
            className="group flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white text-tinta transition-[transform,background-color] duration-200 ease-pista hover:-translate-y-0.5 active:scale-95"
          >
            <Destello className="h-8 w-8" />
          </button>
        </Consejo>
      </div>
    </div>
  );
}
