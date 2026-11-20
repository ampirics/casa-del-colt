"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Encabezado } from "@/components/shell/encabezado";
import { Chip } from "@/components/ui/controles";
import { useConsola, type Evento, type TipoEvento } from "@/datos/consola";
import { horaExacta } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

const COLOR: Record<TipoEvento, string> = {
  APP: "text-[#7EE2A8]",
  PEDIDO: "text-white",
  REGLA: "text-[#F5B544]",
  SAP: "text-[#7EE2A8]",
  WHATSAPP: "text-[#7EE2A8]",
  CORREO: "text-[#7EE2A8]",
  CREDITO: "text-white",
  ALMACEN: "text-white",
  PAGO: "text-[#9CC8FF]",
  RELOJ: "text-[#BDBDBD]",
};

const NOMBRE: Record<TipoEvento, string> = {
  APP: "APP",
  PEDIDO: "PEDIDO",
  REGLA: "REGLA",
  SAP: "SAP",
  WHATSAPP: "WHATSAPP",
  CORREO: "CORREO",
  CREDITO: "CRÉDITO",
  ALMACEN: "ALMACÉN",
  PAGO: "PAGO",
  RELOJ: "RELOJ",
};

type Filtro = "todos" | "pedidos" | "sap" | "correo" | "whatsapp" | "pagos";

const GRUPOS: Record<Exclude<Filtro, "todos">, TipoEvento[]> = {
  pedidos: ["PEDIDO", "REGLA", "APP", "CREDITO", "ALMACEN"],
  sap: ["SAP"],
  correo: ["CORREO"],
  whatsapp: ["WHATSAPP"],
  pagos: ["PAGO"],
};

export function EnVivo() {
  return (
    <span className="inline-flex h-10 items-center gap-2.5 rounded-md bg-black px-3.5 text-sm font-extrabold tracking-[0.08em] text-white">
      <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
        <span className="absolute inset-0 animate-ping rounded-full bg-rojo opacity-70" />
        <span className="relative h-2.5 w-2.5 rounded-full bg-rojo" />
      </span>
      EN VIVO
    </span>
  );
}

export function ListaEventos({ eventos, compacta = false, limite = 120 }: { eventos: Evento[]; compacta?: boolean; limite?: number }) {
  const conocidos = useRef<Set<string> | null>(null);
  if (conocidos.current === null) conocidos.current = new Set(eventos.map((e) => e.id));
  const [nuevos, setNuevos] = useState<string[]>([]);
  const temporizadores = useRef<number[]>([]);

  useEffect(() => {
    const recien = eventos.filter((e) => !conocidos.current!.has(e.id)).map((e) => e.id);
    if (!recien.length) return;
    for (const id of recien) conocidos.current!.add(id);
    setNuevos((previos) => [...previos, ...recien]);
    temporizadores.current.push(window.setTimeout(() => setNuevos((previos) => previos.filter((id) => !recien.includes(id))), 2600));
  }, [eventos]);

  useEffect(() => () => temporizadores.current.forEach((t) => window.clearTimeout(t)), []);

  return (
    <ol className={cn("zona-oscura rounded-[3px] bg-[#0D0D0D] font-cifras text-white", compacta ? "p-2" : "p-3 md:p-4")} aria-live="polite" aria-relevant="additions">
      <AnimatePresence initial={false}>
        {eventos.slice(0, limite).map((e) => (
          <motion.li
            key={e.id}
            layout="position"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: EASE_PISTA }}
            className={cn(
              "grid items-baseline gap-x-4 rounded-[3px] px-3",
              compacta ? "grid-cols-[64px_minmax(0,1fr)] py-2" : "grid-cols-[76px_96px_minmax(0,1fr)] py-2.5",
              nuevos.includes(e.id) && "resalte",
              e.error && "bg-rojo/10",
            )}
          >
            <span className="text-sm text-white/45">{horaExacta(e.fecha)}</span>
            {!compacta && <span className={cn("text-sm font-bold tracking-[0.04em]", e.error ? "text-[#FF6B71]" : COLOR[e.tipo])}>{NOMBRE[e.tipo]}</span>}
            <span className={cn("text-[15px] leading-snug", e.error ? "text-[#FFB3B6]" : "text-white/90")}>
              {compacta && <span className={cn("mr-2 text-xs font-bold", e.error ? "text-[#FF6B71]" : COLOR[e.tipo])}>{NOMBRE[e.tipo]}</span>}
              {e.texto}
            </span>
          </motion.li>
        ))}
      </AnimatePresence>
      {eventos.length === 0 && <li className="px-3 py-6 text-center text-sm text-white/55">Todavía no hay eventos. Ejecuta una acción del panel de control.</li>}
    </ol>
  );
}

export function RegistroEventos() {
  const { estado } = useConsola();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const visibles = filtro === "todos" ? estado.eventos : estado.eventos.filter((e) => GRUPOS[filtro].includes(e.tipo));
  const opciones: { valor: Filtro; texto: string }[] = [
    { valor: "todos", texto: "Todos" },
    { valor: "pedidos", texto: "Pedidos" },
    { valor: "sap", texto: "SAP" },
    { valor: "correo", texto: "Correo" },
    { valor: "whatsapp", texto: "WhatsApp" },
    { valor: "pagos", texto: "Pagos" },
  ];
  return (
    <>
      <Encabezado
        titulo="Registro de eventos"
        subtitulo="Todo lo que pasa en la demo, en vivo. Lo nuevo entra arriba."
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {opciones.map((o) => (
              <Chip key={o.valor} activo={filtro === o.valor} alCambiar={() => setFiltro(o.valor)} cuenta={o.valor === "todos" ? undefined : estado.eventos.filter((e) => GRUPOS[o.valor as Exclude<Filtro, "todos">].includes(e.tipo)).length}>
                {o.texto}
              </Chip>
            ))}
            <EnVivo />
          </div>
        }
      />
      <ListaEventos key={filtro} eventos={visibles} />
    </>
  );
}
