"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { Icono } from "@/components/marca/icono";
import { Logotipo } from "@/components/marca/logotipo";
import type { Categoria } from "@/lib/contrato";
import { rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

const NOMBRE_ROL: Record<string, string> = { "tienda-dueno": "Dueño", "tienda-comprador": "Comprador" };

function Buscador() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [categoria, setCategoria] = useState(params.get("categoria") ?? "");
  const [categorias, setCategorias] = useState<Categoria[]>([]);

  useEffect(() => {
    fuente.categorias().then(setCategorias, () => setCategorias([]));
  }, []);

  useEffect(() => {
    setQ(params.get("q") ?? "");
    setCategoria(params.get("categoria") ?? "");
  }, [params]);

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    const s = new URLSearchParams();
    if (q.trim()) s.set("q", q.trim());
    if (categoria) s.set("categoria", categoria);
    router.push(`/catalogo${s.toString() ? `?${s}` : ""}`);
  };

  return (
    <form role="search" onSubmit={buscar} className="flex h-12 min-w-0 flex-1 overflow-hidden rounded-md bg-white">
      <label className="sr-only" htmlFor="buscar-categoria">
        Categoría
      </label>
      <select
        id="buscar-categoria"
        value={categoria}
        onChange={(e) => setCategoria(e.target.value)}
        className="hidden w-32 shrink-0 cursor-pointer border-r border-linea bg-lienzo px-3 text-sm font-semibold text-tinta outline-none md:block"
      >
        <option value="">Todo</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-3">
        <Icono nombre="nav-buscar" className="h-6 w-6 text-tinta" />
        <label className="sr-only" htmlFor="buscar-q">
          Buscar pieza
        </label>
        <input
          id="buscar-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Código, referencia o pieza"
          className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta outline-none placeholder:text-texto-3"
        />
      </div>
      <button type="submit" className="shrink-0 bg-rojo px-4 text-base font-bold italic text-white hover:bg-rojo-hover sm:px-6">
        Buscar
      </button>
    </form>
  );
}

function MenuCuenta() {
  const { sesion, salir } = usePortal();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (!sesion) return null;
  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-expanded={abierto}
        aria-haspopup="menu"
        onClick={() => setAbierto((v) => !v)}
        className="flex h-12 items-center gap-2 rounded-md px-2 text-left hover:bg-white/[0.08]"
      >
        <Icono nombre="nav-cuenta" className="h-7 w-7 text-white lg:hidden" />
        <span className="hidden min-w-0 lg:block">
          <span className="block max-w-[180px] truncate text-xs text-menu-texto">Hola, {sesion.tienda?.nombre}</span>
          <span className="flex items-center gap-1 text-base font-bold text-white">
            Mi cuenta <ChevronDown className="h-4 w-4" />
          </span>
        </span>
      </button>
      {abierto && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-72 border border-linea bg-white p-2 text-tinta shadow-menu">
          <div className="border-b border-linea px-3 pb-3 pt-2">
            <p className="font-bold">{sesion.tienda?.nombre}</p>
            <p className="truncate text-sm text-texto-2">{sesion.usuario}</p>
            <p className="text-sm text-texto-3">{NOMBRE_ROL[sesion.rol] ?? sesion.rol}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={salir}
            className="mt-1 flex h-11 w-full items-center gap-2 rounded px-3 text-left font-semibold hover:bg-lienzo"
          >
            <LogOut className="h-4 w-4" /> Salir
          </button>
        </div>
      )}
    </div>
  );
}

export function Encabezado() {
  const { carrito, credito, esDueno } = usePortal();
  const lineas = carrito?.lineas.length ?? 0;
  return (
    <header className="bg-menu text-white">
      <div className="contenedor flex flex-wrap items-center gap-x-4 gap-y-3 py-3 lg:flex-nowrap lg:gap-x-6 lg:py-4">
        <Link href="/" aria-label="Inicio" className="shrink-0">
          <Logotipo className="scale-90 sm:scale-100" />
        </Link>
        <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1">
          <Suspense fallback={<div className="h-12 rounded-md bg-white" />}>
            <Buscador />
          </Suspense>
        </div>
        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-4">
          {esDueno && credito && (
            <Link href="/cuenta" className="hidden rounded-md px-2 py-1 hover:bg-white/[0.08] xl:block">
              <span className="block text-xs text-menu-texto">Crédito disponible</span>
              <span className={cn("cifra block text-lg font-bold", credito.disponible < 0 && "text-rojo")}>{rd(credito.disponible)}</span>
            </Link>
          )}
          <MenuCuenta />
          <Link href="/carrito" className="flex h-12 items-center gap-2 rounded-md px-2 hover:bg-white/[0.08]" aria-label={`Carrito, ${lineas} líneas`}>
            <span className="relative">
              <Icono nombre="nav-carrito" className="h-7 w-7 text-white" />
              {lineas > 0 && (
                <span className="cifra absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-rojo px-1 text-2xs font-bold">
                  {lineas}
                </span>
              )}
            </span>
            <span className="hidden sm:block">
              <span className="block text-xs text-menu-texto">Carrito</span>
              <span className="cifra block text-lg font-bold">{rd(carrito?.total ?? 0)}</span>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

const SECCIONES = [
  { href: "/", texto: "Inicio", soloDueno: false },
  { href: "/catalogo", texto: "Catálogo", soloDueno: false },
  { href: "/pedido-rapido", texto: "Pedido rápido", soloDueno: false },
  { href: "/pedidos", texto: "Mis pedidos", soloDueno: false },
  { href: "/cuenta", texto: "Estado de cuenta", soloDueno: true },
  { href: "/pagos", texto: "Pagos", soloDueno: true },
  { href: "/devoluciones", texto: "Devoluciones", soloDueno: false },
];

export function Navegacion() {
  const ruta = usePathname();
  const { esDueno } = usePortal();
  return (
    <nav aria-label="Secciones" className="border-b border-linea bg-white">
      <div className="contenedor">
        <ul className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] lg:gap-4">
          {SECCIONES.filter((s) => esDueno || !s.soloDueno).map((s) => {
            const activa = s.href === "/" ? ruta === "/" : ruta.startsWith(s.href);
            return (
              <li key={s.href} className="shrink-0">
                <Link
                  href={s.href}
                  aria-current={activa ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center border-b-[3px] px-2 text-base transition-colors",
                    activa ? "border-rojo font-bold text-tinta" : "border-transparent text-texto-2 hover:text-tinta",
                  )}
                >
                  {s.texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
