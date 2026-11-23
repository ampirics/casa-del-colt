"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as RD from "@radix-ui/react-dialog";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { Menu } from "lucide-react";
import { MenuLateral } from "./menu-lateral";
import { Asistente } from "./asistente";
import { Avisos } from "./avisos";
import { ProveedorPaneles } from "./paneles";
import { Logotipo } from "@/components/marca/logotipo";
import { Destello } from "@/components/marca/icono";
import { ProveedorConsejos } from "@/components/ui/controles";
import { EstadoVacio } from "@/components/ui/datos";
import { Boton } from "@/components/ui/boton";
import { PanelPedido } from "@/components/pedidos/panel-pedido";
import { PanelCliente } from "@/components/clientes/panel-cliente";
import { useDemo } from "@/datos/demo";
import { modulosDe, NOMBRE_ROL, puedeVer } from "@/lib/permisos";
import { EASE_PISTA, EASE_SALIDA } from "@/lib/movimiento";

function LeerCuenta() {
  const params = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const { enviar } = useDemo();
  const cuenta = params.get("cuenta");
  const aplicada = useRef<string | null>(null);
  useEffect(() => {
    if (!cuenta || aplicada.current === cuenta) return;
    aplicada.current = cuenta;
    enviar({ tipo: "cuenta", usuario: cuenta });
    const resto = new URLSearchParams(params.toString());
    resto.delete("cuenta");
    const consulta = resto.toString();
    router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false });
  }, [cuenta, enviar, params, router, ruta]);
  return null;
}

function Cajon({ abierto, alCambiar }: { abierto: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <RD.Root open={abierto} onOpenChange={alCambiar}>
      <AnimatePresence>
        {abierto && (
          <RD.Portal forceMount>
            <RD.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </RD.Overlay>
            <RD.Content asChild forceMount>
              <motion.div
                className="fixed inset-y-0 left-0 z-50 w-[288px] max-w-[85vw] lg:hidden"
                initial={{ x: "-100%" }}
                animate={{ x: 0, transition: { duration: 0.36, ease: EASE_PISTA } }}
                exit={{ x: "-100%", transition: { duration: 0.22, ease: EASE_SALIDA } }}
              >
                <RD.Title className="sr-only">Menú del módulo Mayoreo</RD.Title>
                <RD.Description className="sr-only">Secciones del backoffice</RD.Description>
                <MenuLateral alNavegar={() => alCambiar(false)} />
              </motion.div>
            </RD.Content>
          </RD.Portal>
        )}
      </AnimatePresence>
    </RD.Root>
  );
}

function SinAcceso() {
  const { estado } = useDemo();
  const primero = modulosDe(estado.cuenta.rol)[0];
  return (
    <EstadoVacio
      icono="est-bloqueado"
      titulo="Este módulo no es de tu rol"
      texto={`Entraste como ${estado.cuenta.nombre} (${NOMBRE_ROL[estado.cuenta.rol]}). Cada cuenta ve solo lo que le toca; cambia de cuenta en el menú o ve a tu primera sección.`}
      accion={
        primero && (
          <Boton asChild variante="primario">
            <Link href={primero.ruta}>Ir a {primero.nombre}</Link>
          </Boton>
        )
      }
    />
  );
}

export function Marco({ children }: { children: ReactNode }) {
  const [cajon, setCajon] = useState(false);
  const ruta = usePathname();
  const { estado } = useDemo();
  const permitido = puedeVer(estado.cuenta.rol, ruta);

  return (
    <MotionConfig reducedMotion="user">
      <ProveedorConsejos>
        <ProveedorPaneles>
          <a
            href="#contenido"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-tinta focus:px-4 focus:py-3 focus:text-white"
          >
            Saltar al contenido
          </a>
          <aside className="fixed inset-y-0 left-0 z-30 hidden w-[280px] lg:block" aria-label="Menú">
            <MenuLateral />
          </aside>
          <div className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-black px-4 lg:hidden">
            <button
              type="button"
              onClick={() => setCajon(true)}
              className="flex h-11 w-11 items-center justify-center rounded-md text-white transition-colors hover:bg-white/10"
              aria-label="Abrir el menú"
            >
              <Menu className="h-6 w-6" />
            </button>
            <Logotipo compacto />
            <span className="titular ml-auto text-white">Mayoreo</span>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("abrir-asistente"))}
              aria-label="Abrir el asistente LCDC"
              className="flex h-11 w-11 items-center justify-center rounded-md bg-white text-tinta transition-transform duration-150 active:scale-95"
            >
              <Destello className="h-7 w-7" />
            </button>
          </div>
          <Cajon abierto={cajon} alCambiar={setCajon} />
          <main id="contenido" className="lg:pl-[280px]">
            <div className="mx-auto w-full max-w-[1680px] px-4 pb-16 pt-6 md:px-6 md:pt-8">
              <Avisos />
              {permitido ? children : <SinAcceso />}
            </div>
          </main>
          <Asistente />
          <PanelPedido />
          <PanelCliente />
          <Suspense fallback={null}>
            <LeerCuenta />
          </Suspense>
        </ProveedorPaneles>
      </ProveedorConsejos>
    </MotionConfig>
  );
}
