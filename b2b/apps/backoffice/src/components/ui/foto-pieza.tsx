"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icono, type NombreIcono } from "@/components/marca/icono";

export function FotoPieza({
  src,
  alt,
  categoria,
  className,
}: {
  src: string | null;
  alt: string;
  categoria: NombreIcono;
  className?: string;
}) {
  const [fallo, setFallo] = useState(false);
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-linea-suave bg-[#F4F4F4]", className)}>
      {src && !fallo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFallo(true)} className="h-full w-full object-cover" />
      ) : (
        <Icono nombre={categoria} className="h-1/2 w-1/2 opacity-80" />
      )}
    </span>
  );
}
