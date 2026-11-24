import Link from "next/link";
import { ArrowRight } from "lucide-react";
import cuentasJson from "@/datos/generado/cuentas.json";
import { Logotipo } from "@/components/marca/logotipo";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { Punto } from "@/components/ui/insignia";
import { cn } from "@/lib/utils";

const BACKOFFICE = process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? "http://localhost:4120";
const PORTAL = process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:4110";

const DETALLE: Record<string, { titulo: string; persona: string; texto: string; icono: NombreIcono }> = {
  "tienda-dueno": { titulo: "Tienda · dueño", persona: "Ramón Rodríguez · Repuestos Rap", texto: "App, portal y WhatsApp: pedir, pagar, estado de cuenta, devoluciones y usuarios de la tienda.", icono: "nav-cuenta" },
  "tienda-comprador": { titulo: "Tienda · comprador", persona: "Yokasta Pérez · Repuestos Rap", texto: "Solo pedidos y seguimiento. No ve el estado de cuenta ni puede pagar.", icono: "nav-carrito" },
  "lcdc-ventas": { titulo: "LCDC · ventas", persona: "Marleny Cruz", texto: "Bandeja de pedidos, clientes, catálogo y demanda no atendida.", icono: "nav-pedidos" },
  "lcdc-credito": { titulo: "LCDC · crédito", persona: "Wilson Batista", texto: "Aprobaciones de crédito, pagos por validar y bloqueos.", icono: "est-credito-espera" },
  "lcdc-almacen": { titulo: "LCDC · almacén", persona: "Julio Abreu", texto: "Pedidos aprobados, preparación en la Duarte y líneas por confirmar.", icono: "est-en-preparacion" },
  "lcdc-gerencia": { titulo: "LCDC · gerencia", persona: "Carolina Peña", texto: "Dashboard, reportes, reglas y todo el módulo Mayoreo.", icono: "nav-facturas" },
  "ampirics-admin": { titulo: "Ampirics · administrador", persona: "Soporte Ampirics", texto: "Usuarios y roles, bitácora SAP, consola de la demo y simuladores.", icono: "nav-vendedor" },
};

function destino(usuario: string, rol: string) {
  if (rol.startsWith("tienda")) return { href: PORTAL, externo: true, nota: "Abre el portal web" };
  if (rol === "ampirics-admin") return { href: "/consola/control", externo: false, nota: "Abre la consola" };
  const ruta = rol === "lcdc-almacen" ? "/pedidos" : "/";
  return { href: `${BACKOFFICE}${ruta}?cuenta=${encodeURIComponent(usuario)}`, externo: true, nota: "Abre el backoffice" };
}

export default function SelectorCuenta() {
  return (
    <main className="zona-oscura relative min-h-dvh overflow-hidden bg-black text-white">
      <svg viewBox="0 0 720 300" className="pointer-events-none absolute -right-10 top-[150px] hidden w-[46vw] max-w-[760px] text-rojo lg:block" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${i * 26} ${i * 44}h${720 - i * 26}v8H${i * 26 - 4}z`} fill="currentColor" className="trazo" style={{ animationDelay: `${120 + i * 45}ms`, animationDuration: "700ms" }} />
        ))}
      </svg>
      <div className="relative mx-auto max-w-[1440px] px-4 pb-16 pt-8 md:px-10 md:pt-12">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <Logotipo className="scale-[1.35] origin-top-left" />
          <div className="inline-flex items-center gap-3 rounded-md border border-white/20 px-4 py-2.5 text-sm font-semibold">
            <Punto tipo="ok" />
            Demo local · SAP B1 9.3 simulado · datos del 20 nov 2026
          </div>
          <Link href="/guion" className="inline-flex items-center gap-2 rounded-md bg-rojo-fuerte px-4 py-2.5 text-sm font-bold italic text-white hover:bg-rojo-oscuro">
            Guion de la presentación
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <h1 className="titular entrar mt-16 max-w-[900px] text-[40px] leading-[1.02] md:mt-24 md:text-[64px]">¿Con qué cuenta entras a la demo?</h1>
        <p className="entrar mt-5 max-w-[720px] text-lg text-white/75" style={{ animationDelay: "60ms" }}>
          Cada cuenta ve solo lo que le toca. Puedes cambiar de cuenta en cualquier momento desde la consola o desde el menú del backoffice.
        </p>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cuentasJson.cuentas.map((c, i) => {
            const d = DETALLE[c.rol];
            const ir = destino(c.usuario, c.rol);
            if (!d) return null;
            return (
              <li key={c.usuario} className="aparecer" style={{ ["--i" as string]: i + 2 }}>
                <Link
                  href={ir.href}
                  className={cn(
                    "group relative flex h-full min-h-[236px] flex-col rounded-[3px] border border-[#262626] bg-[#121212] p-6 transition-[background-color,border-color,transform,color] duration-200 ease-pista",
                    "hover:-translate-y-0.5 hover:border-rojo hover:bg-white hover:text-tinta focus-visible:border-rojo focus-visible:bg-white focus-visible:text-tinta",
                  )}
                >
                  <Icono nombre={d.icono} className="h-10 w-10 text-white transition-colors duration-200 group-hover:text-tinta group-focus-visible:text-tinta" />
                  <h2 className="titular mt-5 text-[26px] leading-tight">{d.titulo}</h2>
                  <p className="mt-1.5 font-bold text-white/85 transition-colors group-hover:text-rojo group-focus-visible:text-rojo">{d.persona}</p>
                  <p className="mt-2 text-base text-white/65 transition-colors group-hover:text-texto-2 group-focus-visible:text-texto-2">{d.texto}</p>
                  <p className="mt-1 text-xs text-white/45 transition-colors group-hover:text-texto-3 group-focus-visible:text-texto-3">{c.usuario}</p>
                  <span className="mt-auto inline-flex items-center gap-2 pt-5 font-bold italic transition-colors group-hover:text-rojo group-focus-visible:text-rojo">
                    Entrar
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    <span className="ml-2 text-xs font-medium not-italic text-white/45 group-hover:text-texto-3">{ir.nota}</span>
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="aparecer" style={{ ["--i" as string]: 9 }}>
            <Link
              href="/whatsapp"
              className="group flex h-full min-h-[236px] flex-col rounded-[3px] border border-dashed border-white/25 p-6 transition-colors duration-200 hover:border-white hover:bg-white/[0.04]"
            >
              <Icono nombre="nav-chat" className="h-10 w-10 text-white" />
              <h2 className="titular mt-5 text-[26px] leading-tight">WhatsApp simulado</h2>
              <p className="mt-2 text-base text-white/65">El bot de pedidos con menús y botones, sin IA. Lo que pasa por detrás se ve en vivo al lado.</p>
              <span className="mt-auto inline-flex items-center gap-2 pt-5 font-bold italic">
                Abrir el chat
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        </ul>

        <p className="mt-10 text-sm text-white/55">
          Clave de demo para el portal y la app: <span className="cifra font-bold text-white">{cuentasJson.clave_demo}</span>. No son credenciales reales.
        </p>
      </div>
    </main>
  );
}
