"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Asistente, Avisos } from "./asistente";
import { Encabezado, Navegacion } from "./encabezado";
import { Rayas } from "@/components/marca/lineas";
import { usePortal } from "@/lib/portal";

const PUBLICAS = ["/entrar", "/registro"];

export function Marco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const router = useRouter();
  const { sesion, lista } = usePortal();
  const publica = PUBLICAS.some((p) => ruta.startsWith(p));

  useEffect(() => {
    if (!lista) return;
    if (!sesion && !publica) router.replace(`/entrar?volver=${encodeURIComponent(ruta)}`);
    if (sesion && publica) router.replace("/");
  }, [lista, sesion, publica, ruta, router]);

  if (publica) return <>{children}</>;

  if (!lista || !sesion) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-menu text-rojo" role="status" aria-label="Cargando">
        <Rayas className="h-4 w-8" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">
        Ir al contenido
      </a>
      <Encabezado />
      <Navegacion />
      <main id="contenido" className="contenedor flex-1 pb-28 pt-6 lg:pr-24 lg:pt-8">
        {children}
      </main>
      <Avisos />
      <Asistente />
    </div>
  );
}
