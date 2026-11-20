"use client";

import { useEffect, useRef, useState, type ReactNode, type ThHTMLAttributes, type TdHTMLAttributes } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { LineasVelocidad } from "@/components/marca/lineas";

export function Tarjeta({ children, className, as: Etiqueta = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Etiqueta className={cn("rounded-md border border-linea bg-white shadow-tarjeta", className)}>{children}</Etiqueta>;
}

export function TituloSeccion({ children, accion, className, nivel = 2 }: { children: ReactNode; accion?: ReactNode; className?: string; nivel?: 2 | 3 }) {
  const Etiqueta = nivel === 2 ? "h2" : "h3";
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-4", className)}>
      <Etiqueta className={cn("titular flex min-w-0 items-center gap-3 leading-tight", nivel === 2 ? "text-[22px]" : "text-lg")}>
        {nivel === 2 && <LineasVelocidad className="h-3.5 w-8" />}
        <span className="min-w-0">{children}</span>
      </Etiqueta>
      {accion}
    </div>
  );
}

export function Tabla({ children, className, minimo = 720 }: { children: ReactNode; className?: string; minimo?: number }) {
  return (
    <div className={cn("relative overflow-x-auto rounded-md border border-linea bg-white", className)}>
      <table className="w-full border-collapse text-left" style={{ minWidth: minimo }}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, alinear, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { alinear?: "der" }) {
  return (
    <th
      scope="col"
      className={cn("etiqueta-tabla h-11 whitespace-nowrap border-b border-linea bg-[#F2F2F2] px-4 font-semibold first:pl-5 last:pr-5", alinear === "der" && "text-right", className)}
      {...props}
    />
  );
}

export function Td({ className, alinear, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { alinear?: "der" }) {
  return <td className={cn("border-b border-linea-suave px-4 py-3 align-middle first:pl-5 last:pr-5", alinear === "der" && "text-right", className)} {...props} />;
}

export function Esqueleto({ className }: { className?: string }) {
  return (
    <span className={cn("relative block overflow-hidden rounded-[3px] bg-[#ECECEC]", className)} aria-hidden="true">
      <span className="absolute inset-0 animate-brillo bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </span>
  );
}

export function Cargando({ texto = "Cargando…", className }: { texto?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-5 py-12", className)} role="status" aria-live="polite">
      <div className="relative h-8 w-36 overflow-hidden" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute left-0 h-[5px] animate-correr bg-rojo"
            style={{ top: i * 11 + 2, width: `${100 - i * 18}%`, animationDelay: `${i * 90}ms` }}
          />
        ))}
      </div>
      <p className="titular text-xl">{texto}</p>
    </div>
  );
}

export function EstadoVacio({
  icono,
  titulo,
  texto,
  accion,
  tono = "neutro",
  className,
}: {
  icono: NombreIcono;
  titulo: string;
  texto?: ReactNode;
  accion?: ReactNode;
  tono?: "neutro" | "alerta";
  className?: string;
}) {
  return (
    <div className={cn("entrar flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className={cn("mb-5 flex h-20 w-20 items-center justify-center rounded-full", tono === "alerta" ? "bg-rojo-suave" : "bg-[#EFEFEF]")}>
        <Icono nombre={icono} className="h-11 w-11" />
      </span>
      <h3 className="titular text-2xl">{titulo}</h3>
      {texto && <p className="mt-2 max-w-[440px] text-base text-texto-2">{texto}</p>}
      {accion && <div className="mt-6">{accion}</div>}
    </div>
  );
}

export function NumeroAnimado({ valor, formato, className }: { valor: number; formato: (n: number) => string; className?: string }) {
  const reducir = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const previo = useRef(valor);
  const [inicial] = useState(() => formato(valor));

  useEffect(() => {
    const nodo = ref.current;
    if (!nodo) return;
    const desde = previo.current;
    previo.current = valor;
    if (reducir || desde === valor) {
      nodo.textContent = formato(valor);
      return;
    }
    const control = animate(desde, valor, {
      duration: 0.7,
      ease: EASE_PISTA,
      onUpdate: (v) => {
        nodo.textContent = formato(v);
      },
    });
    return () => control.stop();
  }, [valor, formato, reducir]);

  return (
    <span ref={ref} className={className}>
      {inicial}
    </span>
  );
}

export function BarraUso({ usado, pedido = 0, limite, className, alto = "md" }: { usado: number; pedido?: number; limite: number; className?: string; alto?: "sm" | "md" }) {
  const total = Math.max(limite, usado + pedido);
  const a = limite > 0 ? (usado / total) * 100 : 0;
  const b = limite > 0 ? (pedido / total) * 100 : 0;
  const marcaLimite = total > limite && limite > 0 ? (limite / total) * 100 : null;
  return (
    <div className={cn("relative w-full overflow-hidden bg-[#E9E9E9]", alto === "md" ? "h-4" : "h-2.5", className)} aria-hidden="true">
      <span className="trazo absolute inset-y-0 left-0 bg-tinta transition-[width] duration-500 ease-pista" style={{ width: `${a}%`, animationDuration: "600ms" }} />
      {b > 0 && (
        <span
          className="trazo absolute inset-y-0 bg-rojo transition-[left,width] duration-500 ease-pista"
          style={{ left: `${a}%`, width: `${b}%`, animationDelay: "420ms", animationDuration: "460ms" }}
        />
      )}
      {marcaLimite !== null && <span className="absolute inset-y-0 w-[2px] bg-white" style={{ left: `${marcaLimite}%` }} />}
    </div>
  );
}

export function Dato({ etiqueta, children, className, alinear }: { etiqueta: ReactNode; children: ReactNode; className?: string; alinear?: "der" }) {
  return (
    <div className={cn("min-w-0", alinear === "der" && "text-right", className)}>
      <div className="text-sm text-texto-3">{etiqueta}</div>
      <div className="mt-0.5 font-semibold">{children}</div>
    </div>
  );
}

export function Fila({ etiqueta, children, className, fuerte }: { etiqueta: ReactNode; children: ReactNode; className?: string; fuerte?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5", className)}>
      <span className={cn("text-base", fuerte ? "font-bold text-tinta" : "text-texto-2")}>{etiqueta}</span>
      <span className={cn("cifra text-right", fuerte ? "text-xl font-extrabold" : "text-base font-bold")}>{children}</span>
    </div>
  );
}
