"use client";

import type { ReactNode } from "react";
import * as RD from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE_PISTA, EASE_SALIDA } from "@/lib/movimiento";
import { LineasVelocidad } from "@/components/marca/lineas";
import { Avisos } from "@/components/shell/avisos";

interface BaseProps {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
  titulo: ReactNode;
  descripcion?: ReactNode;
  children?: ReactNode;
  pie?: ReactNode;
  className?: string;
}

function Fondo({ claro = false }: { claro?: boolean }) {
  return (
    <RD.Overlay asChild forceMount>
      <motion.div
        className={cn("fixed inset-0 z-40", claro ? "bg-black/30" : "bg-black/50")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.24, ease: EASE_PISTA } }}
        exit={{ opacity: 0, transition: { duration: 0.18, ease: EASE_SALIDA } }}
      />
    </RD.Overlay>
  );
}

function Cerrar({ oscuro = false }: { oscuro?: boolean }) {
  return (
    <RD.Close
      className={cn(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors after:absolute after:-inset-1 after:content-['']",
        oscuro ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-texto-2 hover:bg-black/[0.06] hover:text-tinta",
      )}
      aria-label="Cerrar"
    >
      <X className="h-5 w-5" strokeWidth={2.2} />
    </RD.Close>
  );
}

export function Dialogo({ abierto, alCambiar, titulo, descripcion, children, pie, className, ancho = "md" }: BaseProps & { ancho?: "sm" | "md" | "lg" }) {
  const reducir = useReducedMotion();
  return (
    <RD.Root open={abierto} onOpenChange={alCambiar}>
      <AnimatePresence>
        {abierto && (
          <RD.Portal forceMount>
            <Fondo />
            <RD.Content asChild forceMount>
              <motion.div
                className={cn(
                  "fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] flex-col overflow-hidden rounded-md bg-white shadow-dialogo focus:outline-none",
                  ancho === "sm" && "max-w-[440px]",
                  ancho === "md" && "max-w-[560px]",
                  ancho === "lg" && "max-w-[760px]",
                  className,
                )}
                initial={reducir ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: EASE_PISTA } }}
                exit={reducir ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16, ease: EASE_SALIDA } }}
              >
                <div className="flex items-start gap-3 px-6 pb-2 pt-5">
                  <div className="min-w-0 flex-1 pt-1.5">
                    <RD.Title className="titular flex items-center gap-2.5 text-2xl leading-tight">
                      <LineasVelocidad className="h-3.5 w-8" />
                      <span className="min-w-0">{titulo}</span>
                    </RD.Title>
                    {descripcion ? (
                      <RD.Description className="mt-1.5 text-base text-texto-2">{descripcion}</RD.Description>
                    ) : (
                      <RD.Description className="sr-only">Diálogo</RD.Description>
                    )}
                  </div>
                  <Cerrar />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
                {pie && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-linea-suave bg-[#FAFAFA] px-6 py-4">{pie}</div>}
              </motion.div>
            </RD.Content>
          </RD.Portal>
        )}
      </AnimatePresence>
    </RD.Root>
  );
}

export function PanelLateral({
  abierto,
  alCambiar,
  titulo,
  descripcion,
  children,
  pie,
  className,
  acciones,
  encabezado,
  oscuro = false,
  ancho = "xl",
}: BaseProps & { acciones?: ReactNode; encabezado?: ReactNode; oscuro?: boolean; ancho?: "md" | "xl" }) {
  const reducir = useReducedMotion();
  return (
    <RD.Root open={abierto} onOpenChange={alCambiar}>
      <AnimatePresence>
        {abierto && (
          <RD.Portal forceMount>
            <Fondo claro />
            <RD.Content
              asChild
              forceMount
              tabIndex={-1}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
              }}
            >
              <motion.aside
                className={cn(
                  "fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-lienzo shadow-panel focus:outline-none",
                  ancho === "xl" ? "md:w-[min(1120px,calc(100vw-120px))]" : "md:w-[480px]",
                  className,
                )}
                initial={reducir ? { opacity: 0 } : { x: "100%" }}
                animate={reducir ? { opacity: 1 } : { x: 0, transition: { duration: 0.38, ease: EASE_PISTA } }}
                exit={reducir ? { opacity: 0 } : { x: "100%", transition: { duration: 0.24, ease: EASE_SALIDA } }}
              >
                <header className={cn("shrink-0 border-b px-4 py-4 md:px-6", oscuro ? "zona-oscura border-black bg-black text-white" : "border-linea bg-white")}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <RD.Title className={cn("titular flex items-center gap-3 text-[22px] leading-tight md:text-[32px]", oscuro && "text-white")}>
                        <LineasVelocidad className="h-4 w-9" />
                        <span className="min-w-0 break-words">{titulo}</span>
                      </RD.Title>
                      {descripcion ? (
                        <RD.Description className={cn("mt-1 text-base", oscuro ? "text-white/70" : "text-texto-2")}>{descripcion}</RD.Description>
                      ) : (
                        <RD.Description className="sr-only">Panel de detalle</RD.Description>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {acciones}
                      <Cerrar oscuro={oscuro} />
                    </div>
                  </div>
                  {encabezado}
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <Avisos enPanel />
                  {children}
                </div>
                {pie && <footer className="shrink-0 border-t border-linea bg-white px-4 py-3 md:px-6">{pie}</footer>}
              </motion.aside>
            </RD.Content>
          </RD.Portal>
        )}
      </AnimatePresence>
    </RD.Root>
  );
}
