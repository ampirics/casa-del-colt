import { iconos, type NombreIcono } from "@/datos/generado/iconos";
import { cn } from "@/lib/utils";

export type { NombreIcono };

export function Icono({ nombre, className, titulo }: { nombre: NombreIcono; className?: string; titulo?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo}
      className={cn("icono-marca h-7 w-7 shrink-0", className)}
      dangerouslySetInnerHTML={{ __html: iconos[nombre] }}
    />
  );
}

export function Destello({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("icono-marca h-8 w-8 shrink-0", className)}>
      <g className="lineas" stroke="#ED1821" strokeWidth="1.6" strokeLinecap="round">
        <path d="M1 11h4.5M2.5 16h4M1 21h3" />
      </g>
      <g transform="translate(4.4 0) skewX(-9)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <path stroke="currentColor" d="M17 5c.9 5.3 3.7 8.1 9 9-5.3.9-8.1 3.7-9 9-.9-5.3-3.7-8.1-9-9 5.3-.9 8.1-3.7 9-9z" />
        <path stroke="#ED1821" d="M25.5 21.5v6M22.5 24.5h6" />
      </g>
    </svg>
  );
}
