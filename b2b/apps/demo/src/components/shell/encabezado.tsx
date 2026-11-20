import type { ReactNode } from "react";
import { LineasVelocidad } from "@/components/marca/lineas";
import { cn } from "@/lib/utils";

export function Encabezado({ titulo, subtitulo, acciones, className }: { titulo: ReactNode; subtitulo?: ReactNode; acciones?: ReactNode; className?: string }) {
  return (
    <header className={cn("mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0">
        <h1 className="titular flex items-center gap-3 text-[32px] leading-[1.05] md:text-[38px]">
          <LineasVelocidad className="h-5 w-11" />
          <span className="min-w-0">{titulo}</span>
        </h1>
        {subtitulo && <p className="mt-2 text-base text-texto-2 md:pl-14">{subtitulo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-3">{acciones}</div>}
    </header>
  );
}
