"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { LineasVelocidad } from "@/components/marca/lineas";
import { cerrarAviso, DURACION_AVISO_MS, useAvisos } from "@/lib/avisos";
import { cn } from "@/lib/utils";
import { EASE_PISTA, EASE_SALIDA } from "@/lib/movimiento";

export function Avisos({ enPanel = false, enCabecera = false }: { enPanel?: boolean; enCabecera?: boolean }) {
  const avisos = useAvisos();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(enCabecera ? "bg-lienzo px-4 md:px-6" : "sticky z-30", enPanel ? "top-0 px-4 md:px-6" : !enCabecera && "top-0")}
    >
      <AnimatePresence initial={false}>
        {avisos.map((a) => (
          <motion.div
            key={a.id}
            layout
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto", transition: { duration: 0.3, ease: EASE_PISTA } }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: EASE_SALIDA } }}
            className="overflow-hidden"
          >
            <div className={cn("relative flex items-start gap-3 overflow-hidden rounded-md bg-tinta px-4 py-3 text-white", enPanel || enCabecera ? "my-3" : "mb-4")}>
              <LineasVelocidad className="mt-1 h-3.5 w-8" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{a.titulo}</p>
                {a.descripcion && <p className="mt-0.5 text-sm leading-snug text-white/75">{a.descripcion}</p>}
              </div>
              {a.accion && (
                <button
                  type="button"
                  onClick={() => {
                    a.accion?.onClick();
                    cerrarAviso(a.id);
                  }}
                  className="relative shrink-0 rounded-[3px] bg-rojo-fuerte px-3 py-1.5 text-sm font-bold italic transition-colors hover:bg-rojo-oscuro after:absolute after:-inset-1.5 after:content-['']"
                >
                  {a.accion.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => cerrarAviso(a.id)}
                aria-label="Cerrar aviso"
                className="relative -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded text-white/70 transition-colors hover:bg-white/10 hover:text-white after:absolute after:-inset-1.5 after:content-['']"
              >
                <X className="h-4 w-4" />
              </button>
              <span
                className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-rojo/80 motion-reduce:hidden"
                style={{ animation: `vaciar ${DURACION_AVISO_MS}ms linear forwards` }}
                aria-hidden="true"
              />
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
