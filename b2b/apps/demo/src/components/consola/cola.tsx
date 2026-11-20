"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { EstadoVacio } from "@/components/ui/datos";
import { Icono } from "@/components/marca/icono";
import { avisarApi, useAhora, useConsola } from "@/datos/consola";
import { hora, horaExacta } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

function duracion(segundos: number) {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function textoEspera(segundos: number) {
  if (segundos < 60) return `${segundos} s`;
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

function GraficaTiempos({ valores }: { valores: number[] }) {
  const maximo = Math.max(60, ...valores);
  const [foco, setFoco] = useState<number | null>(null);
  return (
    <section className="rounded-[3px] border border-linea bg-white p-5">
      <h2 className="titular text-xl">Tiempos de la cola · últimas 24 h</h2>
      <p className="mt-1 text-sm text-texto-2">Espera más larga por hora antes de entrar a SAP.</p>
      <div className="relative mt-6" role="img" aria-label="Espera más larga en la cola por hora del día">
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-linea" aria-hidden="true" />
        <span className="cifra absolute -top-5 right-0 text-xs text-texto-3">{textoEspera(maximo)}</span>
        <div className="grid h-40 items-end gap-[2px]" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>
          {valores.map((v, h) => (
            <button
              key={h}
              type="button"
              onMouseEnter={() => setFoco(h)}
              onMouseLeave={() => setFoco(null)}
              onFocus={() => setFoco(h)}
              onBlur={() => setFoco(null)}
              aria-label={`${h}:00 · ${v ? textoEspera(v) : "sin espera"}`}
              className="group relative flex h-full items-end justify-center focus:outline-none"
            >
              {v > 0 ? (
                <span
                  className={cn("crecer block w-full max-w-6 rounded-t-[4px] bg-rojo transition-opacity", foco !== null && foco !== h && "opacity-40")}
                  style={{ height: `${Math.max(4, (v / maximo) * 100)}%`, animationDelay: `${h * 18}ms` }}
                />
              ) : (
                <span className="block h-[3px] w-full max-w-6 bg-[#E3E3E3]" />
              )}
              <AnimatePresence>
                {foco === h && (
                  <motion.span
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-[3px] bg-tinta px-2.5 py-1.5 text-xs font-semibold text-white shadow-menu"
                  >
                    {h}:00 · {v ? textoEspera(v) : "sin espera"}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          ))}
        </div>
        <div className="mt-2 grid text-center" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }} aria-hidden="true">
          {valores.map((_, h) => (
            <span key={h} className={cn("cifra text-[11px] text-texto-3", h % 3 !== 0 && "hidden sm:inline")}>
              {h}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Espera más larga en la cola por hora</caption>
        <tbody>
          {valores.map((v, h) => (
            <tr key={h}>
              <th scope="row">{h}:00</th>
              <td>{v ? textoEspera(v) : "sin espera"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ColaPedidos() {
  const { estado, enviar, ahora } = useConsola();
  const reloj = useAhora(1000);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const caido = estado.sap.estado === "caido";
  const relojMs = new Date(reloj).getTime();

  async function reintentar() {
    setOcupado("reintentar");
    await esperar(700);
    const n = estado.cola.length;
    enviar({ tipo: "cola/reintentar", ahora: ahora() });
    setOcupado(null);
    toast(caido ? "SAP sigue sin responder" : `${n} pedido${n === 1 ? "" : "s"} entraron a SAP`, {
      description: caido ? "Cada pedido sumó un intento; se vuelve a probar solo." : "La cola quedó vacía.",
    });
  }

  async function restaurar() {
    setOcupado("restaurar");
    const api = avisarApi("restaurar_sap", null);
    await esperar(700);
    enviar({ tipo: "sap/restaurar", ahora: ahora() });
    setOcupado(null);
    toast("SAP en línea", { description: "Los pedidos de la cola entraron en orden." });
    await api;
  }

  return (
    <>
      <Encabezado
        titulo="Cola de pedidos"
        subtitulo="Pedidos esperando que SAP vuelva. Reintento exponencial: 1, 2, 4, 8 y 16 min."
        acciones={
          <>
            <Boton variante="primario" disabled={!estado.cola.length} cargando={ocupado === "reintentar"} onClick={reintentar}>
              Reintentar ahora
            </Boton>
            <Boton disabled={!estado.cola.length && !estado.colaPausada} onClick={() => enviar({ tipo: "cola/pausar" })}>
              {estado.colaPausada ? "Reanudar cola" : "Pausar cola"}
            </Boton>
          </>
        }
      />

      <AnimatePresence initial={false}>
        {caido && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.32, ease: EASE_PISTA }}
            className="overflow-hidden"
          >
            <div className="zona-oscura mb-5 flex flex-wrap items-center gap-4 rounded-[3px] bg-black px-5 py-4 text-white">
              <Icono nombre="est-bloqueado" className="h-9 w-9 text-white" />
              <div className="min-w-[240px] flex-1">
                <p className="font-bold">SAP no responde desde las {hora(estado.sap.desde ?? reloj)} (simulado)</p>
                <p className="mt-0.5 text-sm text-white/70">El servidor puente devuelve tiempo de espera agotado. Los pedidos no se pierden: quedan en la cola y entran a SAP en orden.</p>
              </div>
              <Boton variante="rojo" cargando={ocupado === "restaurar"} onClick={restaurar}>
                Restaurar SAP
              </Boton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {estado.colaPausada && estado.cola.length > 0 && (
        <p className="mb-4 rounded-[3px] bg-aviso-suave px-4 py-3 text-sm font-semibold text-aviso">Cola pausada: no se reintenta sola hasta que la reanudes.</p>
      )}

      {estado.cola.length ? (
        <div className="overflow-x-auto rounded-[3px] border border-linea bg-white">
          <table className="w-full min-w-[920px] text-left">
            <thead>
              <tr>
                {["Pedido", "Tienda", "Entró a la cola", "Intentos", "Próximo intento", "Espera", "Último error"].map((c, i) => (
                  <th key={c} className={cn("etiqueta-tabla h-11 border-b border-linea bg-[#F2F2F2] px-4", (i === 3 || i === 5) && "text-right")}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {estado.cola.map((e, i) => {
                  const falta = (new Date(e.proximo).getTime() - relojMs) / 1000;
                  const espera = Math.max(0, Math.round((relojMs - new Date(e.entro).getTime()) / 1000));
                  return (
                    <motion.tr
                      key={e.pedido}
                      layout
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 32, transition: { duration: 0.28, delay: i * 0.12 } }}
                      transition={{ duration: 0.32, ease: EASE_PISTA }}
                      className="border-b border-linea-suave last:border-0"
                    >
                      <td className="cifra px-4 py-3.5 font-bold">{e.pedido}</td>
                      <td className="px-4 py-3.5">{e.tienda}</td>
                      <td className="cifra px-4 py-3.5">{horaExacta(e.entro)}</td>
                      <td className="px-4 py-3.5 text-right">
                        <span key={e.intentos} className="resalte inline-flex items-center gap-2 rounded-[3px] px-1.5">
                          <span className="flex gap-0.5" aria-hidden="true">
                            {[0, 1, 2, 3, 4].map((n) => (
                              <span key={n} className={cn("h-2.5 w-1.5 -skew-x-[18deg]", n < e.intentos ? "bg-rojo" : "bg-[#DADADA]")} />
                            ))}
                          </span>
                          <span className="cifra font-bold">{e.intentos} / 5</span>
                        </span>
                      </td>
                      <td className="cifra whitespace-nowrap px-4 py-3.5">
                        {estado.colaPausada ? (
                          <span className="text-texto-3">En pausa</span>
                        ) : (
                          <>
                            {horaExacta(e.proximo)} · <span className={cn("font-bold", falta <= 10 && "text-rojo-oscuro")}>en {duracion(falta)}</span>
                          </>
                        )}
                      </td>
                      <td className="cifra px-4 py-3.5 text-right">{textoEspera(espera)}</td>
                      <td className="px-4 py-3.5 text-rojo-oscuro">{e.error ?? "—"}</td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-[3px] border border-linea bg-white">
          <EstadoVacio
            icono="est-aprobado"
            titulo="La cola está vacía"
            texto={caido ? "SAP no responde, pero todavía no ha llegado ningún pedido. Envía uno desde el panel de control." : `SAP responde en ${estado.sap.respuesta_s} s. Simula una caída en el panel de control para ver cómo se guardan los pedidos.`}
            accion={
              <Boton asChild variante="primario">
                <Link href="/consola/control">Ir al panel de control</Link>
              </Boton>
            }
          />
        </div>
      )}

      <div className="mt-6">
        <GraficaTiempos valores={estado.tiemposCola} />
      </div>
    </>
  );
}
