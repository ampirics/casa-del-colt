"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ZoomIn } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Chip, Etiqueta, OpcionesTarjeta, Texto } from "@/components/ui/controles";
import { EstadoVacio, Tarjeta } from "@/components/ui/datos";
import { FotoPieza } from "@/components/ui/foto-pieza";
import { Insignia, type Tono } from "@/components/ui/insignia";
import { ItemLista, VistaDividida } from "@/components/ui/dividida";
import { useDemo } from "@/datos/demo";
import { buscarPieza, categoria } from "@/datos/catalogo";
import type { DevolucionBO } from "@/lib/mayoreo";
import { cifra, cuandoDia, fechaAIso, fechaCorta, rd } from "@/lib/formato";
import { esperar } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

type Decision = "nota" | "cambio" | "rechazar";

const ESTADO_DEV: Record<DevolucionBO["estado"], { texto: string; tono: Tono }> = {
  recibida: { texto: "Recibida", tono: "neutro" },
  en_revision: { texto: "En revisión", tono: "info" },
  nota_emitida: { texto: "Nota emitida", tono: "exito" },
  cambio_enviado: { texto: "Cambio enviado", tono: "exito" },
  rechazada: { texto: "Rechazada", tono: "alerta" },
};

const abierta = (d: DevolucionBO) => d.estado === "recibida" || d.estado === "en_revision";

function Detalle({ dev, alResolver }: { dev: DevolucionBO; alResolver: () => void }) {
  const { estado, enviar } = useDemo();
  const [decision, setDecision] = useState<Decision | null>("nota");
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const tienda = estado.clientes.find((c) => c.id === dev.tienda_id);
  const p = buscarPieza(dev.codigo);
  const nota = Math.round(dev.precio * dev.cantidad * 1.18 * 100) / 100;
  const resuelta = !abierta(dev);

  async function confirmar() {
    if (!decision) return;
    setOcupado("confirmar");
    await esperar(800);
    enviar({ tipo: "devolucion/resolver", id: dev.id, decision, motivo });
    setOcupado(null);
    alResolver();
    const textos: Record<Decision, [string, string]> = {
      nota: [`Nota de crédito emitida para ${dev.id}`, `${rd(nota, "siempre")} aplicados a ${dev.factura}. Le llega el correo a la tienda.`],
      cambio: [`Cambio de pieza para ${dev.id}`, "Almacén Duarte prepara la pieza nueva; sale en la próxima ruta."],
      rechazar: [`${dev.id} rechazada`, "La tienda recibe el motivo en su seguimiento."],
    };
    toast(textos[decision][0], { description: textos[decision][1] });
  }

  return (
    <Tarjeta className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="titular text-[32px] leading-tight">
          {dev.id} · {tienda?.nombre}
        </h2>
        <Insignia tono={ESTADO_DEV[dev.estado].tono}>{ESTADO_DEV[dev.estado].texto}</Insignia>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
        <button
          type="button"
          onClick={() => dev.foto && setZoom(true)}
          disabled={!dev.foto}
          className="group relative aspect-[4/3] overflow-hidden rounded-md border border-linea bg-[#F4F4F4] disabled:cursor-default"
          aria-label={dev.foto ? "Ampliar la foto de la devolución" : "La tienda no subió foto"}
        >
          <FotoPieza src={dev.foto} alt={`Foto de ${dev.nombre_pieza}`} categoria={p ? categoria(p) : "cat-motor"} className="h-full w-full border-0 bg-transparent" />
          {dev.foto ? (
            <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-md bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <ZoomIn className="h-4 w-4" />
            </span>
          ) : (
            <span className="absolute inset-x-0 bottom-0 bg-white/85 px-3 py-2 text-xs font-semibold text-texto-2">Sin foto de la tienda</span>
          )}
        </button>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-6 gap-y-2.5 text-base">
          <dt className="text-texto-3">Factura</dt>
          <dd className="font-semibold">
            {dev.factura} · {fechaCorta(fechaAIso(dev.fecha_factura))}
          </dd>
          <dt className="text-texto-3">Pieza</dt>
          <dd className="font-semibold">
            {dev.nombre_pieza} {p?.marca} {p?.referencia}
          </dd>
          <dt className="text-texto-3">Cantidad</dt>
          <dd className="font-semibold">
            {dev.cantidad} de {dev.cantidad_facturada}
          </dd>
          <dt className="text-texto-3">Motivo</dt>
          <dd className="font-semibold">{dev.motivo}</dd>
          <dt className="text-texto-3">Comentario</dt>
          <dd className="font-semibold">{dev.comentario}</dd>
        </dl>
      </div>

      {resuelta ? (
        <p className="mt-6 rounded-md bg-lienzo px-4 py-3 text-base">
          {dev.estado === "nota_emitida" && `Se emitió la nota de crédito ${dev.nota_credito} por ${rd(nota, "siempre")}, aplicada a ${dev.factura}.`}
          {dev.estado === "cambio_enviado" && "Se envía la pieza nueva en la próxima ruta."}
          {dev.estado === "rechazada" && `Rechazada${dev.motivo_rechazo ? `: ${dev.motivo_rechazo}` : "."}`}
        </p>
      ) : (
        <>
          <h3 className="mt-6 text-lg font-bold">Decisión</h3>
          <OpcionesTarjeta
            className="mt-2"
            etiqueta="Decisión sobre la devolución"
            valor={decision}
            alCambiar={setDecision}
            opciones={[
              { valor: "nota", texto: "Aceptar · nota de crédito" },
              { valor: "cambio", texto: "Aceptar · cambio de pieza" },
              { valor: "rechazar", texto: "Rechazar", peligro: true },
            ]}
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={decision}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.24, ease: EASE_PISTA }}
              className="mt-4"
            >
              {decision === "nota" && (
                <div className="flex items-start gap-3 rounded-md bg-[#EDEDED] px-4 py-3.5">
                  <Icono nombre="nav-facturas" className="h-8 w-8" />
                  <div>
                    <div className="font-bold">Nota de crédito a emitir en SAP</div>
                    <div className="cifra text-sm text-texto-2">
                      {dev.cantidad} × {rd(dev.precio)} + ITBIS = {rd(nota, "siempre")} · se aplica a {dev.factura}
                    </div>
                  </div>
                </div>
              )}
              {decision === "cambio" && (
                <div className="flex items-start gap-3 rounded-md bg-[#EDEDED] px-4 py-3.5">
                  <Icono nombre="est-despachado" className="h-8 w-8" />
                  <div>
                    <div className="font-bold">Salida de almacén sin cargo</div>
                    <div className="text-sm text-texto-2">
                      {dev.cantidad} × {dev.nombre_pieza} desde la Duarte; la pieza devuelta entra a revisión.
                    </div>
                  </div>
                </div>
              )}
              {decision === "rechazar" && (
                <div>
                  <Etiqueta htmlFor={`motivo-${dev.id}`}>Motivo para la tienda</Etiqueta>
                  <Texto id={`motivo-${dev.id}`} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: la pieza tiene uso; no aplica devolución." />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          {dev.fotos_pedidas && <p className="mt-3 text-sm font-semibold text-info">Se pidieron más fotos a la tienda; puedes decidir igual.</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Boton
              cargando={ocupado === "fotos"}
              disabled={dev.fotos_pedidas}
              onClick={async () => {
                setOcupado("fotos");
                await esperar(500);
                enviar({ tipo: "devolucion/resolver", id: dev.id, decision: "fotos" });
                setOcupado(null);
                toast("Se pidieron más fotos", { description: `${tienda?.nombre} recibe la solicitud en su seguimiento.` });
              }}
            >
              Pedir más fotos
            </Boton>
            <Boton
              variante={decision === "rechazar" ? "rojo" : "primario"}
              cargando={ocupado === "confirmar"}
              disabled={!decision || (decision === "rechazar" && motivo.trim().length < 4)}
              onClick={confirmar}
            >
              {decision === "nota" ? "Confirmar y emitir nota" : decision === "cambio" ? "Confirmar cambio" : "Rechazar devolución"}
            </Boton>
          </div>
        </>
      )}

      <Dialogo abierto={zoom} alCambiar={setZoom} titulo={`Foto de ${dev.id}`} descripcion={`${dev.nombre_pieza} · ${tienda?.nombre}`} ancho="lg">
        {dev.foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dev.foto} alt={`Foto de ${dev.nombre_pieza}`} className="mx-auto max-h-[60vh] w-auto rounded-md object-contain" />
        )}
      </Dialogo>
    </Tarjeta>
  );
}

export function Devoluciones() {
  const { estado } = useDemo();
  const [vista, setVista] = useState<"abiertas" | "resueltas">("abiertas");
  const lista = estado.devoluciones.filter((d) => (vista === "abiertas" ? abierta(d) : !abierta(d)));
  const [elegida, setElegida] = useState<string | null>(null);
  const actual = estado.devoluciones.find((d) => d.id === elegida) ?? null;
  const abiertas = estado.devoluciones.filter(abierta);

  useEffect(() => {
    if (!elegida && lista[0] && window.matchMedia("(min-width: 1024px)").matches) setElegida(lista[0].id);
  }, [elegida, lista]);

  function siguiente() {
    const resto = estado.devoluciones.filter((d) => abierta(d) && d.id !== elegida);
    setElegida(resto[0]?.id ?? null);
  }

  return (
    <>
      <Encabezado titulo="Devoluciones" subtitulo={`${abiertas.length} abiertas · ${abiertas.filter((d) => d.foto).length} con foto por revisar`} />
      <div className="mb-4 flex gap-2">
        <Chip activo={vista === "abiertas"} alCambiar={() => (setVista("abiertas"), setElegida(null))} cuenta={abiertas.length}>
          Abiertas
        </Chip>
        <Chip activo={vista === "resueltas"} alCambiar={() => (setVista("resueltas"), setElegida(null))} cuenta={estado.devoluciones.length - abiertas.length}>
          Resueltas
        </Chip>
      </div>
      {lista.length === 0 ? (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio
            icono="nav-devolucion"
            titulo={vista === "abiertas" ? "No hay devoluciones abiertas" : "Todavía no se resuelve ninguna"}
            texto={vista === "abiertas" ? "Las solicitudes que las tiendas hagan desde sus facturas aparecen aquí." : "Las devoluciones que decidas pasan a esta lista."}
          />
        </div>
      ) : (
        <VistaDividida
          clave={actual?.id ?? null}
          tituloPanel={actual?.id ?? "Devolución"}
          alCerrar={() => setElegida(null)}
          lista={
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {lista.map((d, i) => {
                  const tienda = estado.clientes.find((c) => c.id === d.tienda_id);
                  return (
                    <ItemLista key={d.id} grupo="devolucion" activo={d.id === elegida} alElegir={() => setElegida(d.id)} i={i}>
                      <Icono nombre="nav-devolucion" className="relative mt-0.5 h-8 w-8" />
                      <span className="relative min-w-0">
                        <span className="block font-bold">{d.id}</span>
                        <span className="block text-base leading-snug">
                          {tienda?.nombre} · {d.nombre_pieza} × {d.cantidad}
                        </span>
                        <span className="block text-sm text-texto-3">
                          {d.motivo} · {cuandoDia(d.recibida, estado.ahora).toLowerCase()}
                          {d.foto ? " · con foto" : ""}
                        </span>
                      </span>
                      <span className="cifra relative ml-auto shrink-0 text-sm font-bold">{cifra(d.precio * d.cantidad)}</span>
                    </ItemLista>
                  );
                })}
              </AnimatePresence>
            </ul>
          }
          detalle={actual ? <Detalle key={actual.id} dev={actual} alResolver={siguiente} /> : <div className="rounded-md border border-dashed border-linea-fuerte bg-white px-6 py-16 text-center text-texto-2">Elige una devolución.</div>}
        />
      )}
    </>
  );
}
