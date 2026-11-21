"use client";

import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { LineasVelocidad } from "@/components/marca/lineas";
import { cn } from "@/lib/utils";

export function Dialogo({
  abierto,
  onCambio,
  titulo,
  descripcion,
  children,
  className,
}: {
  abierto: boolean;
  onCambio: (v: boolean) => void;
  titulo: string;
  descripcion?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <D.Root open={abierto} onOpenChange={onCambio}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <D.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto bg-white p-6 shadow-dialogo sm:p-8",
            className,
          )}
        >
          <LineasVelocidad />
          <D.Title className="titular mt-3 pr-10 text-2xl leading-tight">{titulo}</D.Title>
          {descripcion ? (
            <D.Description className="mt-3 text-texto-2">{descripcion}</D.Description>
          ) : (
            <D.Description className="sr-only">{titulo}</D.Description>
          )}
          {children}
          <D.Close aria-label="Cerrar" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center text-texto-2 hover:text-tinta">
            <X className="h-5 w-5" />
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
