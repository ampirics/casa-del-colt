"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Icono } from "@/components/marca/icono";
import { API_URL, BACKOFFICE_URL, MAILPIT_URL, PORTAL_URL, useConsola } from "@/datos/consola";
import { FOTOS_URL } from "@/datos/catalogo";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

type Salud = "ok" | "lento" | "caido" | "apagado";

const TEXTO: Record<Salud, string> = { ok: "OK", lento: "Lento", caido: "Caído", apagado: "Sin levantar" };
const COLOR: Record<Salud, string> = { ok: "bg-exito-punto", lento: "bg-aviso-punto", caido: "bg-rojo", apagado: "border-2 border-[#A3A3A3] bg-transparent" };
const TEXTO_COLOR: Record<Salud, string> = { ok: "text-exito", lento: "text-aviso", caido: "text-rojo-oscuro", apagado: "text-texto-3" };

interface Medicion {
  salud: Salud;
  ms: number | null;
}

async function medir(url: string, cors: boolean): Promise<Medicion> {
  const inicio = performance.now();
  try {
    await fetch(url, { mode: cors ? "cors" : "no-cors", cache: "no-store", signal: AbortSignal.timeout(3500) });
    const ms = Math.round(performance.now() - inicio);
    return { salud: ms > 1200 ? "lento" : "ok", ms };
  } catch {
    return { salud: "apagado", ms: null };
  }
}

function Nodo({ nombre, detalle, salud, medido, indice }: { nombre: string; detalle: string; salud: Salud; medido?: boolean; indice: number }) {
  return (
    <div
      className={cn(
        "aparecer relative rounded-[3px] border bg-white px-4 py-3.5 transition-[border-color,box-shadow] duration-300",
        salud === "caido" ? "border-rojo shadow-[inset_0_0_0_1px_#ED1821]" : "border-linea",
      )}
      style={{ ["--i" as string]: indice }}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("h-3 w-3 shrink-0 rounded-full transition-colors duration-300", COLOR[salud])} aria-hidden="true" />
        <span className="min-w-0 flex-1 font-bold leading-tight">
          {nombre}
          {medido && <span className="ml-1 text-texto-3" title="Se mide en vivo desde este navegador">*</span>}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={salud}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className={cn("shrink-0 text-xs font-extrabold uppercase tracking-[0.08em]", TEXTO_COLOR[salud])}
          >
            {TEXTO[salud]}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className="mt-1.5 text-sm text-texto-2">{detalle}</p>
    </div>
  );
}

function Tunel({ cortado }: { cortado: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-2 py-6 lg:py-0">
      <span className={cn("titular text-sm tracking-[0.08em]", cortado && "text-rojo-oscuro")}>{cortado ? "SIN RESPUESTA DE SAP" : "TÚNEL CIFRADO"}</span>
      <div className="relative flex w-full items-center">
        <div className="relative h-[3px] flex-1 overflow-hidden bg-[#D9D9D9]">
          {!cortado && <span className="flujo absolute inset-0" />}
          {cortado && <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,#ED1821_0_8px,transparent_8px_14px)]" />}
        </div>
        <motion.span
          animate={{ backgroundColor: cortado ? "#ED1821" : "#000000", scale: cortado ? [1, 1.12, 1] : 1 }}
          transition={{ duration: 0.4, ease: EASE_PISTA }}
          className="mx-2 flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
        >
          <Icono nombre="est-bloqueado" className="h-8 w-8 text-white" />
        </motion.span>
        <div className="relative h-[3px] flex-1 overflow-hidden bg-[#D9D9D9]">
          {!cortado && <span className="flujo absolute inset-0" style={{ animationDelay: "-0.6s" }} />}
        </div>
      </div>
      <span className="cifra whitespace-nowrap text-xs text-texto-2">WireGuard · 10.20.0.0/24 · {cortado ? "sin respuesta" : "38 ms"}</span>
    </div>
  );
}

export function MapaEntorno() {
  const { estado } = useConsola();
  const [medidas, setMedidas] = useState<Record<string, Medicion>>({});
  const [midiendo, setMidiendo] = useState(false);

  const medirTodo = useCallback(async () => {
    setMidiendo(true);
    const [api, backoffice, portal, correo, fotos] = await Promise.all([
      medir(`${API_URL}/v1/catalogo/categorias`, true),
      medir(BACKOFFICE_URL, false),
      medir(PORTAL_URL, false),
      medir(MAILPIT_URL, false),
      medir(`${FOTOS_URL}/productos.json`, false),
    ]);
    setMedidas({ api, backoffice, portal, correo, fotos });
    setMidiendo(false);
  }, []);

  useEffect(() => {
    medirTodo();
    const t = window.setInterval(medirTodo, 15000);
    return () => window.clearInterval(t);
  }, [medirTodo]);

  const sap = estado.sap.estado;
  const saludSAP: Salud = sap === "caido" ? "caido" : sap === "lento" ? "lento" : "ok";
  const cola = estado.cola.length;
  const m = (clave: string): Medicion => medidas[clave] ?? { salud: "ok", ms: null };
  const detalleMedido = (clave: string, base: string) => (medidas[clave] ? (m(clave).ms !== null ? `${base} · ${m(clave).ms} ms` : `${base} · no responde`) : `${base} · midiendo…`);
  const chats = estado.eventos.filter((e) => e.tipo === "WHATSAPP").length;

  return (
    <>
      <Encabezado
        titulo="Mapa del entorno"
        subtitulo="Todo corre en local para la demo. El túnel cifrado une el servidor puente del Colt con la API de Ampirics."
        acciones={
          <>
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-label="Leyenda">
              {(["ok", "lento", "caido", "apagado"] as Salud[]).map((s) => (
                <li key={s} className="inline-flex items-center gap-2">
                  <span className={cn("h-3 w-3 rounded-full", COLOR[s])} aria-hidden="true" />
                  {TEXTO[s]}
                </li>
              ))}
            </ul>
            <Boton tamano="sm" onClick={medirTodo} cargando={midiendo}>
              <RefreshCw className="h-4 w-4" />
              Volver a medir
            </Boton>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_200px_minmax(0,1.25fr)] lg:items-center">
        <section className="rounded-[3px] border-2 border-dashed border-tinta bg-[#E9E9E9] p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="titular bg-tinta px-3 py-1.5 text-sm tracking-[0.08em] text-white">ENTORNO DEL COLT</span>
            <span className="text-sm text-texto-2">simulado · red local del cliente</span>
          </div>
          <div className="space-y-3">
            <Nodo indice={0} nombre="SAP Business One 9.3" salud={saludSAP} detalle={sap === "caido" ? "Servidor SAPSQL01 · empresa SBO_LACASADELCOLT · no responde (30 s)" : `Servidor SAPSQL01 · empresa SBO_LACASADELCOLT · responde en ${estado.sap.respuesta_s} s`} />
            <Nodo indice={1} nombre="SQL Server 2016" salud="ok" detalle={`SAPSQL01\\SBO · 641 artículos · ${estado.clientes.length} socios de negocio en la demo`} />
            <Nodo indice={2} nombre="Servidor puente · DI API" salud={sap === "caido" ? "lento" : saludSAP} detalle={`BRIDGE01 · servicio lcdc-bridge 1.4.2 · cola local ${cola}`} />
          </div>
        </section>

        <Tunel cortado={sap === "caido"} />

        <section className="rounded-[3px] border-2 border-rojo bg-white p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="titular bg-rojo-fuerte px-3 py-1.5 text-sm tracking-[0.08em] text-white">ENTORNO DE AMPIRICS</span>
            <span className="text-sm text-texto-2">plataforma B2B</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Nodo indice={3} medido nombre="API de la plataforma" salud={m("api").salud} detalle={detalleMedido("api", "localhost:4100 · contrato 0.1.0")} />
            <Nodo indice={4} nombre="Base de datos" salud="ok" detalle="PostgreSQL 16 · localhost:4170" />
            <Nodo indice={5} nombre="Cola de pedidos" salud={cola ? "lento" : "ok"} detalle={cola ? `${cola} pedido${cola === 1 ? "" : "s"} esperando a SAP${estado.colaPausada ? " · pausada" : ""}` : "Vacía · reintento exponencial 1, 2, 4, 8 y 16 min"} />
            <Nodo indice={6} nombre="WhatsApp (bot)" salud="ok" detalle={`Simulador local · sin IA · ${chats} mensajes en la sesión`} />
            <Nodo indice={7} medido nombre="Backoffice Mayoreo" salud={m("backoffice").salud} detalle={detalleMedido("backoffice", "localhost:4120")} />
            <Nodo indice={8} medido nombre="Portal web" salud={m("portal").salud} detalle={detalleMedido("portal", "localhost:4110")} />
            <Nodo indice={9} medido nombre="Correo simulado" salud={m("correo").salud} detalle={detalleMedido("correo", "Mailpit · localhost:4160")} />
            <Nodo indice={10} medido nombre="Fotos del catálogo" salud={m("fotos").salud} detalle={detalleMedido("fotos", "694 fotos · localhost:4180")} />
          </div>
        </section>
      </div>
      <p className="mt-4 text-sm text-texto-3">* Se mide en vivo desde este navegador cada 15 s. El entorno del Colt, la base de datos y el bot reflejan el estado de la simulación.</p>
    </>
  );
}
