"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Etiqueta, OpcionesTarjeta } from "@/components/ui/controles";
import { Insignia } from "@/components/ui/insignia";
import { Icono } from "@/components/marca/icono";
import { Rayas } from "@/components/marca/lineas";
import { creditoTienda, useAhora, useConsola, type PagoPasarela } from "@/datos/consola";
import { hora, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

const PRUEBAS = [
  { numero: "4510 0000 0000 2231", texto: "Aprobada" },
  { numero: "4510 0000 0000 0051", texto: "Rechazada" },
  { numero: "4510 0000 0000 3333", texto: "Verificación" },
];

function formatearTarjeta(valor: string) {
  return valor.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function Pasarela() {
  const { estado, enviar, ahora } = useConsola();
  const reloj = useAhora(5000);
  const tienda = estado.clientes.find((c) => c.id === estado.tienda)!;
  const credito = creditoTienda(tienda, reloj);

  const conceptos = useMemo(() => {
    const lista: { valor: string; texto: string; detalle: string; monto: number }[] = [];
    for (const p of estado.pedidos.filter((x) => x.tienda_id === tienda.id && x.motivo_espera === "pago_previo" && x.estado === "recibido")) {
      lista.push({ valor: `pedido-${p.id}`, texto: `Pedido ${p.id}`, detalle: `Pago previo · ${rd(p.total, "siempre")}`, monto: p.total });
    }
    if (credito.bloqueo > 0) lista.push({ valor: "bloqueo", texto: "Lo de más de 60 días", detalle: `Desbloquea la cuenta · ${rd(credito.bloqueo, "siempre")}`, monto: credito.bloqueo });
    if (credito.vencido > 0 && credito.vencido !== credito.bloqueo) lista.push({ valor: "vencido", texto: "Facturas vencidas", detalle: rd(credito.vencido, "siempre"), monto: credito.vencido });
    if (tienda.usado > 0) lista.push({ valor: "saldo", texto: "Todo el saldo", detalle: rd(tienda.usado, "siempre"), monto: tienda.usado });
    return lista.slice(0, 3);
  }, [estado.pedidos, tienda, credito.bloqueo, credito.vencido]);

  const [concepto, setConcepto] = useState<string | null>(null);
  const [tarjeta, setTarjeta] = useState("");
  const [vence, setVence] = useState("08/27");
  const [cvv, setCvv] = useState("123");
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState<PagoPasarela | null>(null);
  const [verificar, setVerificar] = useState(false);
  const [codigo, setCodigo] = useState("");

  useEffect(() => {
    setConcepto(null);
    setResultado(null);
  }, [tienda.id]);

  const elegido = conceptos.find((c) => c.valor === concepto) ?? conceptos[0];
  const digitos = tarjeta.replace(/\D/g, "");

  function registrar(aprobado: boolean) {
    const fecha = ahora();
    const n = estado.secuencia;
    const pago: PagoPasarela = {
      id: `PG-${String(95 + n).padStart(5, "0")}`,
      tienda: tienda.id,
      concepto: elegido.texto,
      monto: elegido.monto,
      tarjeta: digitos,
      resultado: aprobado ? "aprobado" : "rechazado",
      autorizacion: aprobado ? String(84512 + n * 37).padStart(6, "0") : null,
      rrn: `43251987${String(21 + n).padStart(4, "0")}`,
      motivo: aprobado ? null : "Código 51 · fondos insuficientes",
      fecha,
    };
    enviar({ tipo: "pago", pago });
    setResultado(pago);
    toast(aprobado ? `Pago aprobado · ${rd(pago.monto, "siempre")}` : "Pago rechazado", {
      description: aprobado ? `${tienda.nombre} · autorización ${pago.autorizacion}` : "La tienda puede intentar con otra tarjeta.",
    });
  }

  async function pagar() {
    if (!elegido) return;
    if (digitos.length !== 16) return setError("El número de tarjeta lleva 16 dígitos.");
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(vence)) return setError("La fecha de vencimiento va como MM/AA.");
    if (!/^\d{3}$/.test(cvv)) return setError("El CVV lleva 3 dígitos.");
    setError(null);
    setProcesando(true);
    await esperar(1300);
    setProcesando(false);
    if (digitos.endsWith("3333")) {
      setCodigo("");
      setVerificar(true);
      return;
    }
    registrar(!digitos.endsWith("0051"));
  }

  return (
    <>
      <Encabezado
        titulo="Pasarela de pago simulada"
        subtitulo="Imita la página de pago del banco sin usar sus logos. Tarjetas de prueba: termina en 2231 = aprobada · 0051 = rechazada · 3333 = pide verificación."
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,620px)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-[3px] border border-linea bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B2A55] px-5 py-3.5 text-white">
            <span className="text-sm font-bold tracking-[0.12em]">PASARELA DE PAGO · SIMULADA</span>
            <span className="text-sm text-white/70">Comercio: La Casa del Colt</span>
          </div>
          <div className="p-5 md:p-6">
            <AnimatePresence mode="wait" initial={false}>
              {resultado ? (
                <motion.div key="resultado" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.32, ease: EASE_PISTA }}>
                  <p className="text-sm text-texto-3">Total pagado</p>
                  <p className="cifra mt-1 text-[38px] font-extrabold leading-none">{rd(resultado.monto, "siempre")}</p>
                  <div className={cn("mt-6 flex items-center gap-4 rounded-[3px] px-5 py-5", resultado.resultado === "aprobado" ? "bg-exito-suave" : "bg-rojo-suave")}>
                    <motion.span initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
                      <Icono nombre={resultado.resultado === "aprobado" ? "est-aprobado" : "est-bloqueado"} className="h-12 w-12" />
                    </motion.span>
                    <div>
                      <p className={cn("titular text-2xl", resultado.resultado === "aprobado" ? "text-exito" : "text-rojo-oscuro")}>
                        Transacción {resultado.resultado === "aprobado" ? "aprobada" : "rechazada"}
                      </p>
                      <p className="cifra mt-1 text-sm text-texto-2">
                        {resultado.resultado === "aprobado" ? `Autorización ${resultado.autorizacion}` : resultado.motivo} · RRN {resultado.rrn}
                      </p>
                    </div>
                  </div>
                  <Boton
                    variante={resultado.resultado === "aprobado" ? "primario" : "rojo"}
                    ancho="completo"
                    className="mt-5"
                    onClick={() => {
                      setResultado(null);
                      if (resultado.resultado === "rechazado") setTarjeta("");
                    }}
                  >
                    {resultado.resultado === "aprobado" ? "Volver al comercio" : "Intentar otra tarjeta"}
                  </Boton>
                </motion.div>
              ) : (
                <motion.form
                  key="formulario"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    pagar();
                  }}
                >
                  {conceptos.length ? (
                    <>
                      <p className="etiqueta-tabla mb-2">Qué paga {tienda.nombre}</p>
                      <OpcionesTarjeta etiqueta="Qué paga" valor={elegido?.valor ?? null} alCambiar={setConcepto} opciones={conceptos} className={cn(conceptos.length === 1 && "sm:grid-cols-1", conceptos.length === 2 && "sm:grid-cols-2")} />
                      <p className="mt-5 text-sm text-texto-3">Total a pagar</p>
                      <p className="cifra mt-1 text-[38px] font-extrabold leading-none">{rd(elegido?.monto ?? 0, "siempre")}</p>
                      <div className="mt-6">
                        <Etiqueta htmlFor="tarjeta">Número de tarjeta</Etiqueta>
                        <Campo id="tarjeta" inputMode="numeric" autoComplete="off" className="cifra text-lg" placeholder="4510 0000 0000 2231" value={tarjeta} onChange={(e) => setTarjeta(formatearTarjeta(e.target.value))} />
                        <div className="mt-2 flex flex-wrap gap-2">
                          {PRUEBAS.map((p) => (
                            <button key={p.numero} type="button" onClick={() => setTarjeta(p.numero)} className="rounded-[3px] border border-linea-fuerte px-2.5 py-1.5 text-xs font-semibold transition-colors hover:border-tinta">
                              <span className="cifra">···· {p.numero.slice(-4)}</span> · {p.texto}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-5 grid grid-cols-2 gap-4">
                        <div>
                          <Etiqueta htmlFor="vence">Vence</Etiqueta>
                          <Campo id="vence" className="cifra text-lg" value={vence} onChange={(e) => setVence(e.target.value.slice(0, 5))} />
                        </div>
                        <div>
                          <Etiqueta htmlFor="cvv">CVV</Etiqueta>
                          <Campo id="cvv" inputMode="numeric" className="cifra text-lg" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 3))} />
                        </div>
                      </div>
                      <AnimatePresence>
                        {error && (
                          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-[3px] bg-rojo-suave px-3 py-2.5 text-sm font-semibold text-rojo-oscuro" role="alert">
                            {error}
                          </motion.p>
                        )}
                      </AnimatePresence>
                      <Boton type="submit" variante="primario" ancho="completo" tamano="lg" className="mt-6 bg-[#0B2A55] hover:bg-[#123a73]" disabled={procesando}>
                        {procesando ? (
                          <span className="inline-flex items-center gap-3">
                            <Rayas className="text-white" />
                            Conectando con el banco…
                          </span>
                        ) : (
                          `Pagar ${rd(elegido?.monto ?? 0, "siempre")}`
                        )}
                      </Boton>
                    </>
                  ) : (
                    <p className="py-6 text-center text-texto-2">{tienda.nombre} no tiene nada pendiente de pago ahora mismo.</p>
                  )}
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="h-fit rounded-[3px] border border-linea bg-white">
          <h2 className="titular border-b border-linea px-5 py-4 text-xl">Pagos de esta sesión</h2>
          {estado.pagos.length ? (
            <ul className="divide-y divide-linea-suave">
              <AnimatePresence initial={false}>
                {estado.pagos.map((p) => (
                  <motion.li key={p.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.3, ease: EASE_PISTA }} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{estado.clientes.find((c) => c.id === p.tienda)?.nombre}</p>
                      <p className="cifra text-sm text-texto-3">
                        {p.id} · {p.concepto} · ···· {p.tarjeta.slice(-4)} · {hora(p.fecha)}
                      </p>
                    </div>
                    <span className="cifra font-bold">{rd(p.monto, "siempre")}</span>
                    <Insignia tono={p.resultado === "aprobado" ? "exito" : "alerta"}>{p.resultado === "aprobado" ? "Aprobado" : "Rechazado"}</Insignia>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="px-5 py-8 text-center text-texto-2">Todavía no hay pagos en esta sesión. Elige qué paga la tienda y usa una tarjeta de prueba.</p>
          )}
        </section>
      </div>

      <Dialogo
        abierto={verificar}
        alCambiar={setVerificar}
        ancho="sm"
        titulo="Verificación del banco"
        descripcion={`El banco envió un código de 6 dígitos al teléfono de ${tienda.nombre}. Cualquier código de 6 dígitos funciona en la demo.`}
        pie={
          <>
            <Boton
              onClick={() => {
                setVerificar(false);
                registrar(false);
              }}
            >
              Cancelar pago
            </Boton>
            <Boton
              variante="primario"
              disabled={!/^\d{6}$/.test(codigo)}
              onClick={async () => {
                setVerificar(false);
                setProcesando(true);
                await esperar(800);
                setProcesando(false);
                registrar(true);
              }}
            >
              Verificar y pagar
            </Boton>
          </>
        }
      >
        <Etiqueta htmlFor="codigo-banco">Código</Etiqueta>
        <Campo id="codigo-banco" inputMode="numeric" autoFocus className="cifra text-center text-2xl tracking-[0.4em]" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      </Dialogo>
    </>
  );
}
