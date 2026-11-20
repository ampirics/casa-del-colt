"use client";

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import * as RR from "@radix-ui/react-radio-group";
import { ArrowUpRight, Check } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Selector } from "@/components/ui/controles";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { avisarApi, BACKOFFICE_URL, creditoTienda, lineasNocturnas, useAhora, useConsola, type AccionApi } from "@/datos/consola";
import { totales, construirLineas } from "@/datos/semilla";
import { textoReloj } from "@/components/shell/barra-consola";
import { hora, horaLocal, inicioDelDia, rd, sumarMinutos } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA, transicion } from "@/lib/movimiento";

function Tarjeta({
  icono,
  titulo,
  texto,
  negra,
  hecho,
  children,
}: {
  icono: NombreIcono;
  titulo: string;
  texto: ReactNode;
  negra?: boolean;
  hecho?: string | null;
  children: ReactNode;
}) {
  return (
    <motion.section
      layout
      transition={transicion.normal}
      className={cn(
        "relative flex min-h-[236px] flex-col rounded-[3px] border p-5 transition-colors duration-300",
        negra ? "zona-oscura border-black bg-black text-white" : "border-linea bg-white",
      )}
    >
      <Icono nombre={icono} className={cn("h-10 w-10", negra ? "text-white" : "text-tinta")} />
      <h2 className="titular mt-4 text-[22px] leading-tight">{titulo}</h2>
      <div className={cn("mt-2 text-base", negra ? "text-white/70" : "text-texto-2")}>{texto}</div>
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">{children}</div>
      <AnimatePresence>
        {hecho && (
          <motion.span
            key={hecho}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_PISTA }}
            className={cn("absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-[3px] px-2 py-1 text-xs font-semibold", negra ? "bg-white/10 text-white" : "bg-exito-suave text-exito")}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            {hecho}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

export function PanelControl() {
  const { estado, enviar, ahora } = useConsola();
  const reloj = useAhora();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [hechos, setHechos] = useState<Record<string, string>>({});
  const [reiniciar, setReiniciar] = useState(false);
  const [ultimoPedido, setUltimoPedido] = useState<string | null>(null);
  const avisoApi = useRef(false);
  const vecesNocturno = useRef<Record<string, number>>({});
  const [pedidoFactura, setPedidoFactura] = useState("");
  const [devolucion, setDevolucion] = useState("");

  const tienda = estado.clientes.find((c) => c.id === estado.tienda)!;
  const caido = estado.sap.estado === "caido";
  const facturables = estado.pedidos.filter((p) => p.tienda_id === tienda.id && (p.estado === "aprobado" || p.estado === "en_preparacion") && !p.factura);
  const devoluciones = estado.devoluciones.filter((d) => d.tienda_id === tienda.id && (d.estado === "recibida" || d.estado === "en_revision"));
  const elegidoFactura = facturables.find((p) => p.id === pedidoFactura) ?? facturables[0];
  const elegidaDevolucion = devoluciones.find((d) => d.id === devolucion) ?? devoluciones[0];
  const vez = vecesNocturno.current[tienda.id] ?? 0;
  const lineas = lineasNocturnas(tienda.id, vez);
  const totalNocturno = totales(construirLineas(lineas)).total;
  const h = horaLocal(reloj);
  const destinoReloj = sumarMinutos(inicioDelDia(reloj), (h >= 7 ? 24 * 60 : 0) + 7 * 60);

  async function ejecutar(clave: string, api: AccionApi, accion: () => string | void, mensaje: string, detalle?: string) {
    setOcupado(clave);
    const respuesta = avisarApi(api, estado.tienda);
    await esperar(650);
    const extra = accion();
    setOcupado(null);
    setHechos((h) => ({ ...h, [clave]: `Hecho · ${hora(ahora())}` }));
    toast(mensaje, { description: extra || detalle });
    const ok = await respuesta;
    if (!ok && !avisoApi.current) {
      avisoApi.current = true;
      toast("La API del 4100 no respondió", { description: "El cambio quedó solo en la consola. Levanta el entorno con docker compose up." });
    }
  }

  return (
    <>
      <Encabezado titulo="Panel de control" subtitulo="Botones para provocar cada momento de la historia de la demo." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <motion.div layout className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            <Tarjeta
              icono="est-bloqueado"
              titulo="Simular caída de SAP"
              negra={!caido}
              hecho={hechos.tumbar}
              texto={caido ? `SAP está caído desde las ${hora(estado.sap.desde ?? reloj)}. Los pedidos nuevos esperan en la cola.` : "El servidor puente deja de responder. Los pedidos nuevos se quedan en la cola."}
            >
              <Boton
                variante={caido ? "secundario" : "rojo"}
                disabled={caido}
                cargando={ocupado === "tumbar"}
                onClick={() => ejecutar("tumbar", "tumbar_sap", () => enviar({ tipo: "sap/tumbar", ahora: ahora() }), "SAP simulado fuera de línea", "Los pedidos nuevos entran a la cola con reintentos.")}
              >
                {caido ? "Ya está caído" : "Ejecutar"}
              </Boton>
            </Tarjeta>

            <Tarjeta
              icono="est-aprobado"
              titulo="Restaurar SAP"
              negra={caido}
              hecho={hechos.restaurar}
              texto={estado.cola.length ? `SAP vuelve y los ${estado.cola.length} pedidos de la cola entran en orden.` : "SAP vuelve y la cola se vacía sola, con reintentos."}
            >
              <Boton
                variante={caido ? "rojo" : "primario"}
                disabled={!caido && !estado.cola.length}
                cargando={ocupado === "restaurar"}
                onClick={() =>
                  ejecutar("restaurar", "restaurar_sap", () => {
                    const n = estado.cola.length;
                    enviar({ tipo: "sap/restaurar", ahora: ahora() });
                    return n ? `${n} pedido${n === 1 ? "" : "s"} salieron de la cola.` : "La cola estaba vacía.";
                  }, "SAP en línea")
                }
              >
                Ejecutar
              </Boton>
            </Tarjeta>

            <Tarjeta
              icono="nav-pedido-rapido"
              titulo="Enviar pedido nocturno de prueba"
              hecho={hechos.nocturno}
              texto={
                <>
                  {tienda.nombre} pide {lineas.length} líneas por <span className="cifra whitespace-nowrap font-semibold text-tinta">{rd(totalNocturno, "siempre")}</span> desde la app.
                  {tienda.bloqueada && <span className="mt-1 block text-sm text-rojo-oscuro">Está bloqueada por atraso: el pedido no se crea.</span>}
                  {tienda.limite === 0 && <span className="mt-1 block text-sm text-aviso">Sin crédito: queda con pago pendiente.</span>}
                </>
              }
            >
              <Boton
                variante="primario"
                cargando={ocupado === "nocturno"}
                onClick={() =>
                  ejecutar("nocturno", "pedido_nocturno", () => {
                    const historia = tienda.id === "rap" && vez === 0;
                    enviar({ tipo: "pedido/crear", ahora: ahora(), tienda: tienda.id, canal: "app", lineas, historia });
                    vecesNocturno.current[tienda.id] = vez + 1;
                    if (tienda.bloqueada) return "La regla de bloqueo por atraso no dejó crear el pedido.";
                    return undefined;
                  }, tienda.bloqueada ? `${tienda.nombre} está bloqueada` : `Pedido nocturno de ${tienda.nombre} enviado`)
                }
              >
                Ejecutar
              </Boton>
              {!tienda.bloqueada && estado.pedidos[0]?.tienda_id === tienda.id && hechos.nocturno && (
                <a
                  href={`${BACKOFFICE_URL}/pedidos?pedido=${estado.pedidos[0].id}&cuenta=credito@lcdc.demo`}
                  className="inline-flex items-center gap-1 text-sm font-bold text-tinta underline-offset-4 hover:underline"
                  onClick={() => setUltimoPedido(estado.pedidos[0].id)}
                >
                  Ver {ultimoPedido === estado.pedidos[0].id ? "de nuevo" : estado.pedidos[0].id} en el backoffice
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
            </Tarjeta>

            <Tarjeta icono="est-credito-espera" titulo="Adelantar reloj al día siguiente" hecho={hechos.reloj} texto={`El reloj salta a ${textoReloj(destinoReloj)}: llegan los pedidos de la noche y crédito y almacén empiezan a trabajar.`}>
              <Boton
                variante="primario"
                cargando={ocupado === "reloj"}
                onClick={() =>
                  ejecutar("reloj", "adelantar_reloj", () => {
                    enviar({ tipo: "reloj/adelantar", ahora: ahora(), epoch: Date.now() });
                  }, "Reloj adelantado", `Ahora es ${textoReloj(destinoReloj)}.`)
                }
              >
                Ejecutar
              </Boton>
            </Tarjeta>

            <Tarjeta icono="nav-facturas" titulo="Generar factura del pedido" hecho={hechos.factura} texto="SAP crea la entrega y la factura B01 del pedido elegido, y el correo sale a la tienda.">
              {facturables.length ? (
                <>
                  <label className="sr-only" htmlFor="pedido-factura">Pedido a facturar</label>
                  <Selector id="pedido-factura" className="h-11 w-auto min-w-[200px] text-sm" value={elegidoFactura?.id} onChange={(e) => setPedidoFactura(e.target.value)}>
                    {facturables.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} · {rd(p.total)}
                      </option>
                    ))}
                  </Selector>
                  <Boton
                    variante="primario"
                    cargando={ocupado === "factura"}
                    onClick={() =>
                      elegidoFactura &&
                      ejecutar("factura", "generar_factura", () => {
                        enviar({ tipo: "factura", ahora: ahora(), pedido: elegidoFactura.id });
                      }, `Factura de ${elegidoFactura.id} creada`, "La tienda recibió el correo con el PDF.")
                    }
                  >
                    Ejecutar
                  </Boton>
                </>
              ) : (
                <span className="text-sm text-texto-3">{tienda.nombre} no tiene pedidos aprobados sin factura.</span>
              )}
            </Tarjeta>

            <Tarjeta
              icono="nav-devolucion"
              titulo="Emitir nota de crédito"
              hecho={hechos.nota}
              texto={elegidaDevolucion ? `Aplica la devolución ${elegidaDevolucion.id} (${elegidaDevolucion.cantidad} × ${elegidaDevolucion.nombre_pieza}) y envía el correo.` : "Aplica una devolución abierta de la tienda y envía el correo."}
            >
              {devoluciones.length ? (
                <>
                  {devoluciones.length > 1 && (
                    <>
                      <label className="sr-only" htmlFor="devolucion">Devolución</label>
                      <Selector id="devolucion" className="h-11 w-auto min-w-[160px] text-sm" value={elegidaDevolucion?.id} onChange={(e) => setDevolucion(e.target.value)}>
                        {devoluciones.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.id}
                          </option>
                        ))}
                      </Selector>
                    </>
                  )}
                  <Boton
                    variante="primario"
                    cargando={ocupado === "nota"}
                    onClick={() =>
                      elegidaDevolucion &&
                      ejecutar("nota", "emitir_nota_credito", () => {
                        enviar({ tipo: "nota", ahora: ahora(), devolucion: elegidaDevolucion.id });
                      }, `Nota de crédito de ${elegidaDevolucion.id} emitida`, "SAP la aplicó a la factura y la tienda recibió el correo.")
                    }
                  >
                    Ejecutar
                  </Boton>
                </>
              ) : (
                <span className="text-sm text-texto-3">{tienda.nombre} no tiene devoluciones abiertas.</span>
              )}
            </Tarjeta>
          </motion.div>

          <section className="flex flex-wrap items-center gap-4 rounded-[3px] border border-rojo bg-white p-5">
            <Icono nombre="est-bloqueado" className="h-9 w-9" />
            <div className="min-w-[240px] flex-1">
              <h2 className="titular text-[22px] leading-tight">Reiniciar datos de la demo</h2>
              <p className="mt-1 text-base text-texto-2">
                Vuelve todo al jueves 19 de noviembre a las 11:41 p.m.: las 4 tiendas del piloto, los pedidos de la semilla, SAP en línea y cola vacía.
              </p>
            </div>
            <Boton variante="rojo" onClick={() => setReiniciar(true)}>
              Reiniciar
            </Boton>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-[3px] border border-linea bg-white p-5">
            <h2 className="titular text-[22px]">Tienda de la demo</h2>
            <RR.Root value={estado.tienda} onValueChange={(id) => enviar({ tipo: "tienda", id })} className="mt-4 space-y-2" aria-label="Tienda de la demo">
              {estado.clientes
                .filter((c) => c.piloto)
                .map((c) => {
                  const elegida = c.id === estado.tienda;
                  const credito = creditoTienda(c, reloj);
                  return (
                    <RR.Item
                      key={c.id}
                      value={c.id}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-[3px] border px-3.5 py-3 text-left transition-[border-color,box-shadow] duration-150",
                        elegida ? "border-rojo shadow-[inset_0_0_0_1px_#ED1821]" : "border-linea-fuerte hover:border-[#8F8F8F]",
                      )}
                    >
                      <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", elegida ? "border-rojo" : "border-[#A8A8A8]")}>
                        {elegida && <motion.span layoutId="tienda-elegida" className="h-2.5 w-2.5 rounded-full bg-rojo" transition={transicion.resorte} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold leading-tight">
                          {c.nombre} · {c.ciudad}
                        </span>
                        <span className={cn("block text-sm", c.bloqueada ? "text-rojo-oscuro" : "text-texto-3")}>
                          {c.bloqueada ? `Bloqueada · ${rd(credito.bloqueo)} con más de 60 días` : c.limite === 0 ? "Sin crédito · paga antes del despacho" : `Disponible ${rd(credito.disponible)} de ${rd(c.limite)}`}
                        </span>
                      </span>
                    </RR.Item>
                  );
                })}
            </RR.Root>
          </section>

          <section className="zona-oscura rounded-[3px] bg-black p-5 text-white">
            <h2 className="font-bold">Estado actual</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              {[
                ["SAP", caido ? `No responde · desde ${hora(estado.sap.desde ?? reloj)}` : estado.sap.estado === "lento" ? `Lento · ${estado.sap.respuesta_s} s` : `En línea · ${estado.sap.respuesta_s} s`],
                ["Cola", estado.cola.length ? `${estado.cola.length} pedido${estado.cola.length === 1 ? "" : "s"}${estado.colaPausada ? " · pausada" : ""}` : "Vacía"],
                ["Reloj", textoReloj(reloj)],
                ["Último evento", estado.eventos[0]?.texto ?? "Sin eventos"],
              ].map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-white/60">{etiqueta}</dt>
                  <dd className={cn("text-right font-bold", etiqueta === "SAP" && caido && "text-[#FF6B71]")}>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={valor} className="block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
                        {valor}
                      </motion.span>
                    </AnimatePresence>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>

      <Dialogo
        abierto={reiniciar}
        alCambiar={setReiniciar}
        titulo="¿Reiniciar la demo?"
        descripcion="Se borran los pedidos, correos, pagos y eventos creados en esta sesión, en todas las pestañas abiertas."
        ancho="sm"
        pie={
          <>
            <Boton onClick={() => setReiniciar(false)}>Cancelar</Boton>
            <Boton
              variante="rojo"
              cargando={ocupado === "reiniciar"}
              onClick={async () => {
                setOcupado("reiniciar");
                const respuesta = avisarApi("reiniciar_datos", null);
                await esperar(700);
                enviar({ tipo: "reiniciar", epoch: Date.now() });
                vecesNocturno.current = {};
                setHechos({});
                setOcupado(null);
                setReiniciar(false);
                toast("Demo reiniciada", { description: "Jueves 19 de noviembre, 11:41 p.m. SAP en línea y cola vacía." });
                await respuesta;
              }}
            >
              Reiniciar datos
            </Boton>
          </>
        }
      >
        <p className="text-base text-texto-2">El backoffice tiene sus propios datos de demo y se reinicia desde su menú de cuenta.</p>
      </Dialogo>
    </>
  );
}
