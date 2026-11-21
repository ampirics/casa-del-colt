"use client";

import * as D from "@radix-ui/react-dialog";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { Destello } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { EtiquetaExistencia, Foto } from "@/components/ui/piezas";
import type { PreguntaAsistente, RespuestaAsistente } from "@/lib/contrato";
import { rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

interface Turno {
  pregunta: PreguntaAsistente;
  respuesta: RespuestaAsistente | null;
  error?: string;
}

function Accion({ accion, piezas, cerrar }: { accion: string | null; piezas: RespuestaAsistente["piezas"]; cerrar: () => void }) {
  const { agregar } = usePortal();
  const [ocupado, setOcupado] = useState(false);
  if (!accion) return null;
  if (accion === "agregar_todo_al_carrito" && piezas.length > 0) {
    return (
      <Boton
        variante="primario"
        tamano="sm"
        cargando={ocupado}
        onClick={async () => {
          setOcupado(true);
          for (const p of piezas) await agregar(p.codigo, 1, p.nombre);
          setOcupado(false);
        }}
      >
        Agregar todo al carrito
      </Boton>
    );
  }
  if (accion.startsWith("ver_pedido:")) {
    return (
      <Boton asChild variante="secundario" tamano="sm">
        <Link href={`/pedidos/${encodeURIComponent(accion.slice(11))}`} onClick={cerrar}>
          Ver el pedido
        </Link>
      </Boton>
    );
  }
  if (accion === "ir_a_pagos") {
    return (
      <Boton asChild variante="secundario" tamano="sm">
        <Link href="/pagos" onClick={cerrar}>
          Ir a pagar
        </Link>
      </Boton>
    );
  }
  return null;
}

function Panel() {
  const { agregar, setAsistenteAbierto } = usePortal();
  const [preguntas, setPreguntas] = useState<PreguntaAsistente[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const cerrar = () => setAsistenteAbierto(false);

  useEffect(() => {
    fuente.preguntas().then(setPreguntas, (e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turnos]);

  const preguntar = async (p: PreguntaAsistente) => {
    setTurnos((t) => [...t, { pregunta: p, respuesta: null }]);
    try {
      const r = await fuente.responder(p.id);
      setTurnos((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, respuesta: r } : x)));
    } catch (e) {
      setTurnos((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: (e as Error).message } : x)));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {turnos.length === 0 && (
          <p className="text-texto-2">Elige una pregunta. Las respuestas salen de tus datos y del catálogo; el asistente no crea pedidos ni cambia precios.</p>
        )}
        {turnos.map((t, i) => (
          <div key={i} className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] bg-tinta px-4 py-3 text-white">{t.pregunta.texto}</p>
            {t.error ? (
              <p className="bg-rojo-suave px-4 py-3 text-rojo-oscuro">{t.error}</p>
            ) : !t.respuesta ? (
              <p className="w-fit bg-lienzo px-4 py-3 text-texto-2" role="status">
                Buscando en tus datos…
              </p>
            ) : (
              <div className="space-y-3">
                <p className="bg-lienzo px-4 py-3">{t.respuesta.texto}</p>
                {t.respuesta.piezas.length > 0 && (
                  <ul className="divide-y divide-linea border border-linea">
                    {t.respuesta.piezas.map((p) => (
                      <li key={p.codigo} className="flex gap-3 p-3">
                        <Foto src={p.foto} alt={p.nombre} className="h-16 w-16" />
                        <div className="min-w-0 flex-1">
                          <Link href={`/catalogo/${encodeURIComponent(p.codigo)}`} onClick={cerrar} className="block break-words font-bold hover:underline">
                            {p.nombre}
                          </Link>
                          <p className="text-sm text-texto-3">
                            {p.marca} {p.referencia} · {p.codigo}
                          </p>
                          <EtiquetaExistencia existencia={p.existencia} className="text-xs" />
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <span className="cifra font-bold">{rd(p.precio)}</span>
                          <Boton variante="rojo" tamano="sm" onClick={() => agregar(p.codigo, 1, p.nombre)}>
                            Agregar
                          </Boton>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Accion accion={t.respuesta.accion} piezas={t.respuesta.piezas} cerrar={cerrar} />
              </div>
            )}
          </div>
        ))}
        <div ref={fin} />
      </div>
      <div className="border-t border-linea p-4 sm:px-6">
        <p className="etiqueta-tabla mb-2">Preguntas</p>
        {error ? (
          <p className="text-sm text-rojo-oscuro">{error}</p>
        ) : !preguntas ? (
          <p className="text-sm text-texto-3" role="status">
            Cargando preguntas…
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {preguntas.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => preguntar(p)}
                className="min-h-11 rounded-md border border-linea-fuerte bg-white px-3 py-2 text-left text-sm font-semibold hover:border-tinta"
              >
                {p.texto}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Asistente() {
  const { asistenteAbierto, setAsistenteAbierto } = usePortal();
  return (
    <D.Root open={asistenteAbierto} onOpenChange={setAsistenteAbierto}>
      <D.Trigger
        aria-label="Abrir el asistente"
        className="fixed bottom-4 right-4 z-30 flex h-14 w-14 items-center justify-center border border-linea bg-white text-tinta shadow-flotante transition-transform hover:-translate-y-0.5 lg:bottom-6 lg:right-6"
      >
        <Destello className="h-8 w-8" />
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <D.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] flex-col bg-white shadow-panel">
          <div className="flex items-center gap-3 bg-menu px-4 py-3 text-white sm:px-6">
            <Destello className="h-8 w-8 text-white" />
            <div className="min-w-0 flex-1">
              <D.Title className="titular text-xl">Asistente LCDC</D.Title>
              <D.Description className="text-sm text-menu-texto">Respuestas con tus datos · sin IA</D.Description>
            </div>
            <D.Close aria-label="Cerrar el asistente" className="flex h-11 w-11 items-center justify-center hover:bg-white/10">
              <X className="h-5 w-5" />
            </D.Close>
          </div>
          <Panel />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

const ICONO_AVISO = { exito: CheckCircle2, error: XCircle, info: Info };

/** Avisos encima del botón del asistente, nunca debajo. */
export function Avisos() {
  const { avisos, cerrarAviso } = usePortal();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-24 right-4 z-40 flex w-[calc(100vw-32px)] max-w-sm flex-col gap-2 lg:bottom-28 lg:right-6">
      {avisos.map((a) => {
        const I = ICONO_AVISO[a.tono];
        return (
          <div
            key={a.id}
            className={cn(
              "entrar pointer-events-auto flex items-start gap-3 border border-linea bg-white p-4 shadow-flotante",
              a.tono === "error" && "border-l-4 border-l-rojo",
              a.tono === "exito" && "border-l-4 border-l-exito-punto",
            )}
          >
            <I className={cn("mt-0.5 h-5 w-5 shrink-0", a.tono === "exito" ? "text-exito" : a.tono === "error" ? "text-rojo" : "text-info")} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{a.titulo}</p>
              {a.texto && <p className="break-words text-sm text-texto-2">{a.texto}</p>}
            </div>
            <button type="button" aria-label="Cerrar aviso" onClick={() => cerrarAviso(a.id)} className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center text-texto-3 hover:text-tinta">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
