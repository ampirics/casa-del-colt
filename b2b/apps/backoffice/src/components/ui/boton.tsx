"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Rayas } from "@/components/marca/lineas";

export const estilosBoton = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-bold italic transition-[background-color,border-color,color,transform] duration-150 ease-pista active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variante: {
        primario: "bg-tinta text-white hover:bg-[#2b2b2b]",
        rojo: "bg-rojo-fuerte text-white hover:bg-rojo-oscuro",
        secundario: "border border-linea-fuerte bg-white text-tinta hover:border-tinta",
        peligro: "border border-linea-fuerte bg-white text-rojo-oscuro hover:border-rojo hover:bg-rojo-suave/60",
        fantasma: "text-tinta hover:bg-black/[0.05]",
        oscuro: "border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]",
      },
      tamano: {
        md: "h-11 rounded-md px-5 text-base",
        sm: "h-9 rounded-md px-3.5 text-sm after:absolute after:-inset-1 after:content-['']",
        lg: "h-12 rounded-md px-6 text-lg",
        icono: "h-11 w-11 rounded-md",
        "icono-sm": "h-9 w-9 rounded-md after:absolute after:-inset-1 after:content-['']",
      },
      ancho: { auto: "", completo: "w-full" },
    },
    defaultVariants: { variante: "secundario", tamano: "md", ancho: "auto" },
  },
);

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof estilosBoton> {
  asChild?: boolean;
  cargando?: boolean;
}

export const Boton = forwardRef<HTMLButtonElement, BotonProps>(function Boton(
  { className, variante, tamano, ancho, asChild, cargando, disabled, children, type, ...props },
  ref,
) {
  const Componente = asChild ? Slot : "button";
  return (
    <Componente
      ref={ref}
      type={asChild ? undefined : (type ?? "button")}
      className={cn(estilosBoton({ variante, tamano, ancho }), className)}
      disabled={asChild ? undefined : disabled || cargando}
      aria-busy={cargando || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          <span className={cn("inline-flex items-center gap-2 transition-opacity duration-150", cargando && "opacity-0")}>{children}</span>
          {cargando && (
            <span className="absolute inset-0 flex items-center justify-center">
              <Rayas className="h-3 w-6" />
            </span>
          )}
        </>
      )}
    </Componente>
  );
});
