"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import * as RS from "@radix-ui/react-switch";
import * as RR from "@radix-ui/react-radio-group";
import * as RC from "@radix-ui/react-checkbox";
import * as RT from "@radix-ui/react-tabs";
import * as RM from "@radix-ui/react-dropdown-menu";
import * as RTip from "@radix-ui/react-tooltip";
import { motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { transicion } from "@/lib/movimiento";

export function Interruptor({
  activo,
  alCambiar,
  etiqueta,
  disabled,
}: {
  activo: boolean;
  alCambiar: (valor: boolean) => void;
  etiqueta: string;
  disabled?: boolean;
}) {
  return (
    <RS.Root
      checked={activo}
      onCheckedChange={alCambiar}
      disabled={disabled}
      aria-label={etiqueta}
      className={cn(
        "relative inline-flex h-[30px] w-[54px] shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-pista disabled:opacity-45",
        "after:absolute after:-inset-[9px] after:content-['']",
        activo ? "bg-rojo" : "bg-[#CFCFCF]",
      )}
    >
      <RS.Thumb asChild>
        <motion.span
          className="pointer-events-none flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)]"
          animate={{ x: activo ? 24 : 0 }}
          transition={transicion.resorte}
        />
      </RS.Thumb>
    </RS.Root>
  );
}

export function Segmentado<T extends string>({
  valor,
  opciones,
  alCambiar,
  etiqueta,
  className,
}: {
  valor: T;
  opciones: { valor: T; texto: string }[];
  alCambiar: (valor: T) => void;
  etiqueta: string;
  className?: string;
}) {
  const id = useId();
  return (
    <RR.Root
      value={valor}
      onValueChange={(v) => alCambiar(v as T)}
      aria-label={etiqueta}
      orientation="horizontal"
      className={cn("inline-flex shrink-0 rounded-md border border-tinta bg-white p-0.5", className)}
    >
      {opciones.map((o) => {
        const elegido = o.valor === valor;
        return (
          <RR.Item
            key={o.valor}
            value={o.valor}
            className={cn(
              "relative h-10 min-w-[96px] rounded-[3px] px-3.5 text-sm font-semibold transition-colors duration-150",
              elegido ? "text-white" : "text-tinta hover:bg-black/[0.05]",
            )}
          >
            {elegido && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[3px] bg-tinta" transition={transicion.resorte} />}
            <span className="relative">{o.texto}</span>
          </RR.Item>
        );
      })}
    </RR.Root>
  );
}

export function Casilla({ marcada, alCambiar, etiqueta, className }: { marcada: boolean; alCambiar: (v: boolean) => void; etiqueta: string; className?: string }) {
  return (
    <RC.Root
      checked={marcada}
      onCheckedChange={(v) => alCambiar(v === true)}
      aria-label={etiqueta}
      className={cn(
        "relative flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[3px] border-2 transition-colors duration-150 after:absolute after:-inset-[11px] after:content-['']",
        marcada ? "border-tinta bg-tinta text-white" : "border-[#B5B5B5] bg-white hover:border-tinta",
        className,
      )}
    >
      <RC.Indicator forceMount>
        <motion.span initial={false} animate={{ scale: marcada ? 1 : 0, opacity: marcada ? 1 : 0 }} transition={transicion.rapida} className="flex">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </motion.span>
      </RC.Indicator>
    </RC.Root>
  );
}

export function OpcionesTarjeta<T extends string>({
  valor,
  opciones,
  alCambiar,
  etiqueta,
  className,
}: {
  valor: T | null;
  opciones: { valor: T; texto: string; detalle?: string; peligro?: boolean }[];
  alCambiar: (v: T) => void;
  etiqueta: string;
  className?: string;
}) {
  return (
    <RR.Root value={valor ?? ""} onValueChange={(v) => alCambiar(v as T)} aria-label={etiqueta} className={cn("grid gap-2 sm:grid-cols-3", className)}>
      {opciones.map((o) => {
        const elegido = valor === o.valor;
        return (
          <RR.Item
            key={o.valor}
            value={o.valor}
            className={cn(
              "flex min-h-[52px] items-center gap-3 rounded-md border bg-white px-3.5 py-2 text-left transition-[border-color,box-shadow,background-color] duration-150",
              elegido ? (o.peligro ? "border-rojo shadow-[inset_0_0_0_1px_#ED1821]" : "border-tinta shadow-[inset_0_0_0_1px_#111]") : "border-linea-fuerte hover:border-[#8F8F8F]",
            )}
          >
            <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", elegido ? (o.peligro ? "border-rojo" : "border-tinta") : "border-[#A8A8A8]")}>
              <motion.span
                className={cn("h-2.5 w-2.5 rounded-full", o.peligro ? "bg-rojo" : "bg-tinta")}
                initial={false}
                animate={{ scale: elegido ? 1 : 0 }}
                transition={transicion.resorte}
              />
            </span>
            <span className="min-w-0">
              <span className={cn("block text-sm font-semibold", o.peligro && elegido && "text-rojo-oscuro")}>{o.texto}</span>
              {o.detalle && <span className="block text-xs text-texto-3">{o.detalle}</span>}
            </span>
          </RR.Item>
        );
      })}
    </RR.Root>
  );
}

export function Pestanas<T extends string>({
  valor,
  alCambiar,
  pestanas,
  children,
  className,
  claseLista,
}: {
  valor: T;
  alCambiar: (v: T) => void;
  pestanas: { valor: T; texto: string; cuenta?: number }[];
  children: ReactNode;
  className?: string;
  claseLista?: string;
}) {
  const id = useId();
  return (
    <RT.Root value={valor} onValueChange={(v) => alCambiar(v as T)} className={className}>
      <RT.List className={cn("flex gap-1 overflow-x-auto border-b border-linea", claseLista)} aria-label="Secciones">
        {pestanas.map((p) => (
          <RT.Trigger
            key={p.valor}
            value={p.valor}
            className={cn(
              "relative h-12 shrink-0 px-4 text-base transition-colors duration-150",
              valor === p.valor ? "font-bold text-tinta" : "font-medium text-texto-2 hover:text-tinta",
            )}
          >
            {p.texto}
            {p.cuenta !== undefined && <span className="cifra ml-1.5 text-texto-3">({p.cuenta})</span>}
            {valor === p.valor && (
              <motion.span layoutId={`pestana-${id}`} className="absolute inset-x-0 -bottom-px h-[3px] bg-rojo" transition={transicion.resorte} />
            )}
          </RT.Trigger>
        ))}
      </RT.List>
      {children}
    </RT.Root>
  );
}

export const ContenidoPestana = RT.Content;

export function Filtro<T extends string>({
  etiqueta,
  valor,
  opciones,
  alCambiar,
}: {
  etiqueta: string;
  valor: T;
  opciones: { valor: T; texto: string }[];
  alCambiar: (v: T) => void;
}) {
  const actual = opciones.find((o) => o.valor === valor);
  const activo = valor !== opciones[0]?.valor;
  return (
    <RM.Root>
      <RM.Trigger
        className={cn(
          "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors duration-150 data-[state=open]:border-tinta",
          activo ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-white text-tinta hover:border-tinta",
        )}
      >
        {etiqueta}: {actual?.texto}
        <ChevronDown className="h-4 w-4 transition-transform duration-200 [[data-state=open]>&]:rotate-180" />
      </RM.Trigger>
      <RM.Portal>
        <RM.Content
          align="start"
          sideOffset={6}
          className="z-50 min-w-[200px] overflow-hidden rounded-md border border-linea bg-white p-1 shadow-menu data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
        >
          <RM.RadioGroup value={valor} onValueChange={(v) => alCambiar(v as T)}>
            {opciones.map((o) => (
              <RM.RadioItem
                key={o.valor}
                value={o.valor}
                className="relative flex h-10 cursor-pointer select-none items-center rounded-[3px] pl-8 pr-3 text-sm font-medium outline-none data-[highlighted]:bg-lienzo data-[state=checked]:font-bold"
              >
                <RM.ItemIndicator className="absolute left-2.5">
                  <Check className="h-4 w-4 text-rojo" strokeWidth={3} />
                </RM.ItemIndicator>
                {o.texto}
              </RM.RadioItem>
            ))}
          </RM.RadioGroup>
        </RM.Content>
      </RM.Portal>
    </RM.Root>
  );
}

export function Chip({ activo, alCambiar, children, cuenta }: { activo: boolean; alCambiar: (v: boolean) => void; children: ReactNode; cuenta?: number }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={() => alCambiar(!activo)}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-md border px-3 text-sm font-semibold transition-[background-color,border-color,color] duration-150",
        activo ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-white text-tinta hover:border-tinta",
      )}
    >
      {children}
      {cuenta !== undefined && (
        <span className={cn("cifra rounded px-1.5 text-xs", activo ? "bg-white/15" : "bg-lienzo text-texto-2")}>{cuenta}</span>
      )}
    </button>
  );
}

export function Consejo({ texto, children }: { texto: ReactNode; children: ReactNode }) {
  return (
    <RTip.Root delayDuration={250}>
      <RTip.Trigger asChild>{children}</RTip.Trigger>
      <RTip.Portal>
        <RTip.Content
          sideOffset={6}
          className="z-[60] max-w-[260px] rounded-[3px] bg-tinta px-2.5 py-1.5 text-xs font-medium text-white shadow-menu data-[state=closed]:animate-out data-[state=delayed-open]:animate-in data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0"
        >
          {texto}
        </RTip.Content>
      </RTip.Portal>
    </RTip.Root>
  );
}

export const ProveedorConsejos = RTip.Provider;

export function Etiqueta({ htmlFor, children, className }: { htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("etiqueta-tabla mb-2 block", className)}>
      {children}
    </label>
  );
}

const estiloCampo =
  "h-12 w-full rounded-md border border-linea-fuerte bg-white px-4 text-base text-tinta placeholder:text-texto-3 transition-[border-color,box-shadow] duration-150 hover:border-[#8F8F8F] focus:border-tinta focus:outline-none focus:ring-2 focus:ring-tinta/10 disabled:bg-lienzo disabled:text-texto-3";

export const Campo = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Campo({ className, ...props }, ref) {
  return <input ref={ref} className={cn(estiloCampo, className)} {...props} />;
});

export const Selector = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Selector({ className, children, ...props }, ref) {
  return (
    <span className="relative block">
      <select ref={ref} className={cn(estiloCampo, "cursor-pointer appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-texto-2" />
    </span>
  );
});

export const Texto = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Texto({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(estiloCampo, "h-auto min-h-[96px] resize-y py-3 leading-relaxed", className)} {...props} />;
});
