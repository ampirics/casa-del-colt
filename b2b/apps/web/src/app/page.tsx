"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { facturaPorBloquear, TarjetaCredito } from "@/components/cuenta/credito";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { comprasFrecuentes, LineaTiempo, TablaPedidos, TarjetaPieza, useRepetir } from "@/components/pedido/comunes";
import { Boton } from "@/components/ui/boton";
import { AvisoBloque, Cargando, ErrorCarga, Esqueleto, Titulo, Vacio } from "@/components/ui/piezas";
import { rd, saludo } from "@/lib/formato";
import { fuente, useDatos, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

function Acceso({ href, icono, texto, invertido, onClick, ocupado }: { href?: string; icono: NombreIcono; texto: string; invertido?: boolean; onClick?: () => void; ocupado?: boolean }) {
  const clase = cn(
    "group flex min-h-[120px] flex-col items-center justify-center gap-3 p-4 text-center font-semibold transition-colors",
    invertido ? "bg-tinta font-bold italic text-white hover:bg-[#2b2b2b]" : "bg-lienzo hover:bg-linea",
    ocupado && "opacity-60",
  );
  const contenido = (
    <>
      <Icono nombre={icono} className={cn("h-9 w-9", invertido && "text-white")} />
      <span>{texto}</span>
    </>
  );
  return href ? (
    <Link href={href} className={clase}>
      {contenido}
    </Link>
  ) : (
    <button type="button" onClick={onClick} disabled={ocupado} className={clase}>
      {contenido}
    </button>
  );
}

function Portada() {
  const router = useRouter();
  const { sesion } = usePortal();
  const [q, setQ] = useState("");
  const buscar = (e: FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/catalogo?q=${encodeURIComponent(q.trim())}` : "/catalogo");
  };
  return (
    <section className="relative overflow-hidden bg-menu px-4 py-8 text-white sm:px-8 lg:px-12 lg:py-10">
      <div className="relative grid gap-6 lg:grid-cols-[1fr_minmax(0,560px)] lg:items-end">
        <div className="min-w-0">
          <p className="text-lg text-menu-texto">{saludo(new Date().toISOString())},</p>
          <h1 className="titular mt-1 break-words text-4xl sm:text-5xl">{sesion?.tienda?.nombre}</h1>
          <p className="mt-2 text-menu-texto">{sesion?.usuario}</p>
        </div>
        <div className="min-w-0 space-y-3">
          <form onSubmit={buscar} role="search" className="flex h-14 overflow-hidden rounded-md bg-white">
            <label htmlFor="portada-q" className="sr-only">
              Buscar pieza
            </label>
            <div className="flex min-w-0 flex-1 items-center gap-2 pl-4">
              <Icono nombre="nav-buscar" className="h-6 w-6 text-tinta" />
              <input id="portada-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Código, referencia o pieza" className="h-full min-w-0 flex-1 text-base text-tinta outline-none placeholder:text-texto-3" />
            </div>
            <button type="submit" className="bg-rojo px-6 font-bold italic hover:bg-rojo-hover">
              Buscar
            </button>
          </form>
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton asChild tamano="lg" className="border-0 bg-white text-tinta">
              <Link href="/catalogo?vehiculo=elegir">
                <Icono nombre="nav-buscar-vehiculo" className="h-6 w-6" /> Buscar por vehículo
              </Link>
            </Boton>
            <Boton asChild tamano="lg" variante="rojo">
              <Link href="/pedido-rapido">
                <Icono nombre="nav-pedido-rapido" className="h-6 w-6 text-white" /> Pedido rápido
              </Link>
            </Boton>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Inicio() {
  const { esDueno, credito, carrito } = usePortal();
  const pedidos = useDatos(() => fuente.pedidos(), []);
  const facturas = useDatos(() => (esDueno ? fuente.facturas() : Promise.resolve([])), [esDueno]);
  const { repetir, ocupado } = useRepetir();
  const ahora = useMemo(() => new Date().toISOString(), []);

  const lista = pedidos.datos ?? [];
  const frecuentes = comprasFrecuentes(lista);
  const abierto = lista.find((p) => !["entregado", "rechazado"].includes(p.estado));
  const porBloquear = facturas.datos ? facturaPorBloquear(facturas.datos) : null;

  return (
    <div className="space-y-8">
      <Portada />

      {credito?.bloqueada && (
        <AvisoBloque
          titulo="Tu cuenta está bloqueada para pedir a crédito"
          icono={<Icono nombre="est-bloqueado" />}
          accion={
            <Boton asChild variante="primario">
              <Link href="/pagos">Pagar ahora</Link>
            </Boton>
          }
        >
          Tienes facturas de más de 60 días. Al pagarlas se desbloquea.
        </AvisoBloque>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(300px,420px)_1fr]">
        <div className="space-y-4">
          {esDueno && (credito ? <TarjetaCredito credito={credito} carrito={carrito} /> : <Esqueleto className="h-44" />)}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            <Acceso href="/pedido-rapido" icono="nav-pedido-rapido" texto="Pedido rápido" />
            <Acceso icono="est-recibido" texto="Repetir último pedido" invertido ocupado={!!ocupado || !lista[0]} onClick={() => lista[0] && repetir(lista[0])} />
            {esDueno ? (
              <>
                <Acceso href="/cuenta" icono="nav-facturas" texto="Mis facturas" />
                <Acceso href="/pagos" icono="nav-pagar" texto="Pagar" />
              </>
            ) : (
              <>
                <Acceso href="/pedidos" icono="nav-pedidos" texto="Mis pedidos" />
                <Acceso href="/devoluciones" icono="nav-devolucion" texto="Devoluciones" />
              </>
            )}
          </div>
        </div>

        <section className="min-w-0">
          <Titulo nivel={2}>Tus compras frecuentes</Titulo>
          <p className="mt-1 text-texto-2">Lo que más pides, listo para agregar.</p>
          <div className="mt-4">
            {pedidos.error ? (
              <ErrorCarga texto={pedidos.error} onReintentar={pedidos.reintentar} />
            ) : pedidos.cargando && !pedidos.datos ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Esqueleto key={i} className="h-80" />
                ))}
              </div>
            ) : frecuentes.length === 0 ? (
              <Vacio titulo="Todavía no hay compras frecuentes" texto="Cuando hagas tus primeros pedidos, aquí verás lo que más pides." />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
                {frecuentes.map((f) => (
                  <TarjetaPieza key={f.pieza.codigo} pieza={f.pieza} detalle={`Pedida ${f.veces} ${f.veces === 1 ? "vez" : "veces"}`} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
        <section className="min-w-0">
          <div className="flex items-center justify-between gap-4">
            <Titulo nivel={2}>Últimos pedidos</Titulo>
            <Link href="/pedidos" className="flex h-11 items-center font-bold hover:underline">
              Ver todos
            </Link>
          </div>
          <div className="mt-4">
            {pedidos.error ? null : pedidos.cargando && !pedidos.datos ? (
              <Cargando filas={4} />
            ) : lista.length === 0 ? (
              <Vacio
                titulo="Aún no tienes pedidos"
                texto="Busca en el catálogo o usa el pedido rápido por código."
                accion={
                  <Boton asChild variante="rojo">
                    <Link href="/catalogo">Ir al catálogo</Link>
                  </Boton>
                }
              />
            ) : (
              <TablaPedidos pedidos={lista.slice(0, 4)} ahora={ahora} />
            )}
          </div>
        </section>

        <aside className="space-y-4">
          {abierto && (
            <div className="tarjeta p-5">
              <div className="mb-5 flex items-start gap-3">
                <Icono nombre="est-en-preparacion" className="h-9 w-9" />
                <div className="min-w-0">
                  <Link href={`/pedidos/${encodeURIComponent(abierto.id)}`} className="font-semibold hover:underline">
                    {abierto.id}
                  </Link>
                  <p className="titular break-words text-lg">Almacén {abierto.almacen}</p>
                </div>
              </div>
              <LineaTiempo pedido={abierto} />
            </div>
          )}
          {porBloquear && (
            <AvisoBloque
              titulo={
                porBloquear.pasada
                  ? `Factura ${porBloquear.factura.numero} pasó los 60 días`
                  : `Factura ${porBloquear.factura.numero} cumple 60 días el ${porBloquear.cumple.toLowerCase()}`
              }
              icono={<Icono nombre="est-credito-espera" />}
              accion={
                <Boton asChild variante="primario">
                  <Link href="/pagos">Pagar</Link>
                </Boton>
              }
            >
              Paga {rd(porBloquear.factura.saldo)} para {porBloquear.pasada ? "desbloquear tu cuenta" : "evitar el bloqueo"}.
            </AvisoBloque>
          )}
        </aside>
      </div>
    </div>
  );
}
