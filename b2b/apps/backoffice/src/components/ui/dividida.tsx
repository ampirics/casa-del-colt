"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PanelLateral } from "./dialogo";
import { cn } from "@/lib/utils";
import { EASE_PISTA, transicion } from "@/lib/movimiento";

export function useAncho(minimo = 1024) {
  const [ancho, setAncho] = useState(true);
  useEffect(() => {
    const consulta = window.matchMedia(`(min-width: ${minimo}px)`);
    const actualizar = () => setAncho(consulta.matches);
    actualizar();
    consulta.addEventListener("change", actualizar);
    return () => consulta.removeEventListener("change", actualizar);
  }, [minimo]);
  return ancho;
}

export function VistaDividida({
  lista,
  detalle,
  clave,
  tituloPanel,
  alCerrar,
  className,
  columnas = "lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.6fr)]",
}: {
  lista: ReactNode;
  detalle: ReactNode;
  clave: string | null;
  tituloPanel: string;
  alCerrar: () => void;
  className?: string;
  columnas?: string;
}) {
  const ancho = useAncho();
  return (
    <div className={cn("grid items-start gap-5", columnas, className)}>
      <div className="min-w-0">{lista}</div>
      {ancho ? (
        <div className="sticky top-6 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={clave ?? "vacio"}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_PISTA } }}
              exit={{ opacity: 0, x: -8, transition: { duration: 0.12 } }}
            >
              {detalle}
            </motion.div>
          </AnimatePresence>
        </div>
      ) : (
        <PanelLateral abierto={Boolean(clave)} alCambiar={(v) => !v && alCerrar()} titulo={tituloPanel} ancho="md">
          <div className="p-4">{detalle}</div>
        </PanelLateral>
      )}
    </div>
  );
}

export function ItemLista({
  activo,
  alElegir,
  children,
  grupo,
  i = 0,
}: {
  activo: boolean;
  alElegir: () => void;
  children: ReactNode;
  grupo: string;
  i?: number;
}) {
  return (
    <motion.li layout="position" exit={{ opacity: 0, x: 40, transition: { duration: 0.22 } }} className="aparecer" style={{ ["--i" as string]: i }}>
      <button
        type="button"
        onClick={alElegir}
        aria-current={activo || undefined}
        className={cn(
          "group relative flex w-full items-start gap-3 rounded-md border bg-white px-4 py-4 text-left transition-[border-color,background-color] duration-150",
          activo ? "border-tinta" : "border-linea hover:border-[#BDBDBD]",
        )}
      >
        {activo && <motion.span layoutId={`item-${grupo}`} className="absolute inset-0 rounded-md shadow-[inset_0_0_0_1px_#111]" transition={transicion.resorte} />}
        {children}
      </button>
    </motion.li>
  );
}
