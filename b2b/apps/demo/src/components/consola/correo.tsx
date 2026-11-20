"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Paperclip } from "lucide-react";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { PanelLateral } from "@/components/ui/dialogo";
import { EstadoVacio } from "@/components/ui/datos";
import { MAILPIT_URL, useConsola, type Correo } from "@/datos/consola";
import { cuandoDia, hora, fechaCorta, diasEntre } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

const REMITENTE = "LCDC Autopartes <facturas@lcdcautopartes.demo>";

function Lectura({ correo, tienda, ahora }: { correo: Correo; tienda: string; ahora: string }) {
  return (
    <article>
      <h2 className="titular text-[26px] leading-tight md:text-[30px]">{correo.asunto}</h2>
      <p className="mt-2 text-sm text-texto-3">
        De: {REMITENTE} · Para: {correo.para} · {cuandoDia(correo.fecha, ahora)} {hora(correo.fecha)}
      </p>
      <div className="mt-5 rounded-[3px] bg-[#EFEFEF] p-4 md:p-6">
        <div className="mx-auto max-w-[620px] rounded-[3px] bg-white p-6 md:p-8">
          <img src="/marca/logo-casa-del-colt.png" alt="Repuestos La Casa del Colt" className="h-14 w-auto" />
          <p className="mt-5 font-bold">Hola, {tienda}:</p>
          <p className="mt-3 leading-relaxed text-texto-2">{correo.cuerpo}</p>
          {correo.detalle.length > 0 && (
            <dl className="mt-5 space-y-2 rounded-[3px] border border-linea px-4 py-3.5">
              {correo.detalle.map((d) => (
                <div key={d.etiqueta} className="flex items-baseline justify-between gap-4">
                  <dt className="text-texto-2">{d.etiqueta}</dt>
                  <dd className="cifra text-right font-bold">{d.valor}</dd>
                </div>
              ))}
            </dl>
          )}
          {correo.adjunto && (
            <span className="mt-5 inline-flex items-center gap-2 rounded-[3px] border border-tinta px-3.5 py-2.5 text-sm font-bold">
              <Paperclip className="h-4 w-4 text-rojo" />
              {correo.adjunto}
            </span>
          )}
          {correo.boton && (
            <div className="mt-5">
              <span className="inline-flex h-11 items-center rounded-md bg-rojo-fuerte px-5 font-bold italic text-white">{correo.boton}</span>
            </div>
          )}
          <p className="mt-6 text-xs text-texto-3">Correo de la demo · no se envía a nadie real.</p>
        </div>
      </div>
    </article>
  );
}

export function BandejaCorreo() {
  const { estado, enviar } = useConsola();
  const tienda = estado.clientes.find((c) => c.id === estado.tienda)!;
  const correos = estado.correos.filter((c) => c.tienda === tienda.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [elegido, setElegido] = useState<string | null>(null);
  const [movil, setMovil] = useState<string | null>(null);
  const actual = correos.find((c) => c.id === elegido) ?? correos[0];

  useEffect(() => {
    setElegido(null);
  }, [tienda.id]);

  function abrir(c: Correo) {
    setElegido(c.id);
    if (!c.leido) enviar({ tipo: "correo/leer", id: c.id });
    if (window.matchMedia("(max-width: 1023px)").matches) setMovil(c.id);
  }

  const enMovil = correos.find((c) => c.id === movil);

  return (
    <>
      <Encabezado
        titulo="Bandeja de correo simulada"
        subtitulo={`${tienda.correo} · lo que recibe ${tienda.nombre}`}
        acciones={
          <Boton asChild>
            <a href={MAILPIT_URL} target="_blank" rel="noreferrer">
              Abrir Mailpit
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </Boton>
        }
      />
      {correos.length === 0 ? (
        <div className="rounded-[3px] border border-linea bg-white">
          <EstadoVacio icono="nav-notificaciones" titulo="Sin correos para esta tienda" texto="Las facturas, notas de crédito y avisos de pedidos aparecen aquí cuando ocurren en la demo." />
        </div>
      ) : (
        <div className="grid overflow-hidden rounded-[3px] border border-linea bg-white lg:grid-cols-[380px_minmax(0,1fr)]">
          <ul className="max-h-[calc(100dvh-260px)] min-h-[320px] overflow-y-auto border-linea lg:border-r" aria-label="Correos">
            <AnimatePresence initial={false}>
              {correos.map((c) => {
                const activo = actual?.id === c.id;
                return (
                  <motion.li
                    key={c.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    transition={{ duration: 0.32, ease: EASE_PISTA }}
                    className="border-b border-linea-suave"
                  >
                    <button
                      type="button"
                      onClick={() => abrir(c)}
                      aria-current={activo ? "true" : undefined}
                      className={cn(
                        "block w-full px-5 py-4 text-left transition-colors",
                        activo ? "bg-rojo-suave/60 shadow-[inset_3px_0_0_#ED1821]" : "hover:bg-[#FAFAFA]",
                        !c.leido && "resalte",
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={cn("text-sm", c.leido ? "font-semibold" : "font-extrabold")}>
                          {!c.leido && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-rojo align-middle" aria-label="Sin leer" />}
                          LCDC Autopartes
                        </span>
                        <span className="cifra shrink-0 text-xs text-texto-3">{diasEntre(c.fecha, estado.reloj.base) === 0 ? hora(c.fecha) : fechaCorta(c.fecha)}</span>
                      </span>
                      <span className={cn("mt-1 block", c.leido ? "font-medium" : "font-bold")}>{c.asunto}</span>
                      <span className="mt-1 line-clamp-2 block text-sm text-texto-3">{c.resumen}</span>
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <div className="hidden min-w-0 p-6 lg:block">
            <AnimatePresence mode="wait" initial={false}>
              {actual && (
                <motion.div
                  key={actual.id}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.3, ease: EASE_PISTA }}
                >
                  <Lectura correo={actual} tienda={tienda.nombre} ahora={estado.reloj.base} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
      <PanelLateral abierto={Boolean(enMovil)} alCambiar={(v) => !v && setMovil(null)} titulo="Correo" ancho="md" descripcion={enMovil?.para}>
        <div className="p-4">{enMovil && <Lectura correo={enMovil} tienda={tienda.nombre} ahora={estado.reloj.base} />}</div>
      </PanelLateral>
    </>
  );
}
