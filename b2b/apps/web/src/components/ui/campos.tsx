import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Campo({ etiqueta, htmlFor, ayuda, children, className }: { etiqueta: string; htmlFor: string; ayuda?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={htmlFor} className="etiqueta-tabla mb-2 block">
        {etiqueta}
      </label>
      {children}
      {ayuda && <p className="mt-1.5 text-sm text-texto-3">{ayuda}</p>}
    </div>
  );
}

const base = "w-full rounded-md border border-linea-fuerte bg-white px-4 text-base text-tinta outline-none transition-colors placeholder:text-texto-3 focus:border-rojo focus:ring-1 focus:ring-rojo disabled:bg-lienzo";

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Entrada({ className, ...props }, ref) {
  return <input ref={ref} className={cn(base, "h-12", className)} {...props} />;
});

export const Selector = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Selector({ className, ...props }, ref) {
  return <select ref={ref} className={cn(base, "h-12 cursor-pointer pr-8", className)} {...props} />;
});

export const AreaTexto = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function AreaTexto({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(base, "min-h-24 py-3", className)} {...props} />;
});

/** Opción grande para radio (entrega, forma de pago, método). */
export function Opcion({
  nombre,
  valor,
  elegido,
  onElegir,
  titulo,
  texto,
  extra,
  deshabilitado,
  icono,
}: {
  nombre: string;
  valor: string;
  elegido: boolean;
  onElegir: (v: string) => void;
  titulo: string;
  texto?: ReactNode;
  extra?: ReactNode;
  deshabilitado?: boolean;
  icono?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-w-0 cursor-pointer gap-4 border-2 bg-white p-4 transition-colors sm:p-5",
        elegido ? "border-rojo" : "border-linea hover:border-linea-fuerte",
        deshabilitado && "cursor-not-allowed opacity-50",
      )}
    >
      <input type="radio" name={nombre} value={valor} checked={elegido} disabled={deshabilitado} onChange={() => onElegir(valor)} className="mt-1 h-5 w-5 shrink-0 accent-[#ED1821]" />
      {icono}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-bold">{titulo}</span>
          {extra && <span className="text-sm font-semibold">{extra}</span>}
        </span>
        {texto && <span className="mt-1 block text-sm text-texto-2">{texto}</span>}
      </span>
    </label>
  );
}
