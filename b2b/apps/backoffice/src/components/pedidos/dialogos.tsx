"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "@/lib/avisos";
import { Dialogo } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { BarraUso } from "@/components/ui/datos";
import { Casilla, OpcionesTarjeta, Texto, Etiqueta } from "@/components/ui/controles";
import { FotoPieza } from "@/components/ui/foto-pieza";
import { useDemo, usoConPedido } from "@/datos/demo";
import { descuentoVigente, totales } from "@/datos/semilla";
import { buscarPieza, categoria, nombreCorto } from "@/datos/catalogo";
import type { PedidoBO } from "@/lib/mayoreo";
import { cifra, porcentaje, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { NumeroAnimado } from "@/components/ui/datos";

const MOTIVOS_RECHAZO = [
  { valor: "limite", texto: "Sobre el límite", detalle: "Sin abono a lo vencido" },
  { valor: "atraso", texto: "Cliente con atraso", detalle: "Facturas de más de 60 días" },
  { valor: "otro", texto: "Otro motivo", detalle: "Se escribe abajo" },
] as const;

type MotivoRechazo = (typeof MOTIVOS_RECHAZO)[number]["valor"];

export function DialogoRechazar({ pedido, abierto, alCambiar }: { pedido: PedidoBO; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { enviar } = useDemo();
  const [motivo, setMotivo] = useState<MotivoRechazo | null>(null);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (abierto) {
      setMotivo(pedido.motivo_espera === "sobre_limite" ? "limite" : null);
      setNota("");
    }
  }, [abierto, pedido.motivo_espera]);

  const texto = motivo === "otro" ? nota.trim() : MOTIVOS_RECHAZO.find((m) => m.valor === motivo)?.texto ?? "";
  const listo = motivo !== null && (motivo !== "otro" || nota.trim().length >= 4);

  async function confirmar() {
    setEnviando(true);
    await esperar(550);
    enviar({ tipo: "pedido/estado", id: pedido.id, estado: "rechazado", motivo: [texto, motivo !== "otro" && nota.trim()].filter(Boolean).join(" · ") });
    setEnviando(false);
    alCambiar(false);
    toast(`${pedido.id} rechazado`, { description: `Se le avisa a ${pedido.tienda} por ${pedido.canal === "whatsapp" ? "WhatsApp" : "la app y el correo"}.` });
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Rechazar ${pedido.id}`}
      descripcion={`${pedido.tienda} · ${rd(pedido.total)}. La tienda recibe el motivo.`}
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="rojo" disabled={!listo} cargando={enviando} onClick={confirmar}>
            Rechazar pedido
          </Boton>
        </>
      }
    >
      <OpcionesTarjeta etiqueta="Motivo del rechazo" valor={motivo} alCambiar={setMotivo} opciones={MOTIVOS_RECHAZO.map((m) => ({ ...m, peligro: true }))} />
      <div className="mt-5">
        <Etiqueta htmlFor="nota-rechazo">{motivo === "otro" ? "Motivo" : "Nota para la tienda (opcional)"}</Etiqueta>
        <Texto id="nota-rechazo" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: puede volver a pedir cuando abone la B0100017904." />
      </div>
    </Dialogo>
  );
}

export function DialogoParcial({ pedido, abierto, alCambiar }: { pedido: PedidoBO; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { estado, enviar } = useDemo();
  const [quitar, setQuitar] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);

  useEffect(() => {
    if (abierto) setQuitar(pedido.lineas.filter((l) => l.por_confirmar).map((l) => l.pieza.codigo));
  }, [abierto, pedido.lineas]);

  const quedan = pedido.lineas.filter((l) => !quitar.includes(l.pieza.codigo));
  const descuento = descuentoVigente(pedido);
  const nuevo = useMemo(() => totales(quedan, descuento).total, [quedan, descuento]);
  const uso = cliente ? usoConPedido(cliente, { ...pedido, total: nuevo }) : null;

  async function confirmar() {
    setEnviando(true);
    await esperar(700);
    enviar({ tipo: "pedido/parcial", id: pedido.id, quitar });
    setEnviando(false);
    alCambiar(false);
    toast(`${pedido.id} aprobado con ${quedan.length} de ${pedido.lineas.length} líneas`, { description: `Nuevo total ${rd(nuevo)}. Entró a SAP como orden de venta.` });
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      ancho="lg"
      titulo="Aprobar parcial"
      descripcion="Quita las líneas que no van y aprueba el resto. La tienda ve el cambio en su pedido."
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" disabled={quedan.length === 0} cargando={enviando} onClick={confirmar}>
            Aprobar {quedan.length} línea{quedan.length === 1 ? "" : "s"}
          </Boton>
        </>
      }
    >
      <ul className="divide-y divide-linea-suave overflow-hidden rounded-md border border-linea">
        {pedido.lineas.map((l) => {
          const p = buscarPieza(l.pieza.codigo);
          const va = !quitar.includes(l.pieza.codigo);
          return (
            <li key={l.pieza.codigo} className={cn("flex items-center gap-3 px-3 py-2.5 transition-opacity duration-200", !va && "opacity-50")}>
              <Casilla
                marcada={va}
                etiqueta={`Incluir ${l.pieza.nombre}`}
                alCambiar={(v) => setQuitar((q) => (v ? q.filter((c) => c !== l.pieza.codigo) : [...q, l.pieza.codigo]))}
              />
              <FotoPieza src={l.pieza.foto} alt="" categoria={p ? categoria(p) : "cat-motor"} className="h-10 w-10" />
              <div className="min-w-0 flex-1">
                <div className={cn("font-semibold leading-tight", !va && "line-through decoration-rojo decoration-2")}>{p ? nombreCorto(p) : l.pieza.nombre}</div>
                <div className="text-xs text-texto-3">
                  {l.pieza.codigo} · {l.pieza.marca}
                  {l.por_confirmar && <span className="ml-1.5 font-semibold text-aviso">· sin existencia</span>}
                </div>
              </div>
              <div className="cifra text-right text-sm">
                <div className="font-bold">{cifra(l.subtotal)}</div>
                <div className="text-texto-3">{l.cantidad} × {cifra(l.pieza.precio)}</div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 grid gap-4 rounded-md bg-lienzo p-4 sm:grid-cols-2">
        <div>
          <div className="text-sm text-texto-3">Nuevo total con ITBIS</div>
          <NumeroAnimado valor={nuevo} formato={(n) => rd(n, "siempre")} className="cifra text-2xl font-extrabold" />
        </div>
        {cliente && uso !== null && (
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-texto-3">Uso del límite</span>
              <span className={cn("cifra font-bold", uso > 100 ? "text-rojo-oscuro" : "text-exito")}>{porcentaje(uso)}</span>
            </div>
            <BarraUso usado={cliente.usado} pedido={nuevo} limite={cliente.limite} className="mt-2" alto="sm" />
            <div className="mt-1.5 text-xs text-texto-3">{uso > 100 ? `Todavía pasa el límite por ${rd(cliente.usado + nuevo - cliente.limite)}` : "Ya cabe en el límite"}</div>
          </div>
        )}
      </div>
    </Dialogo>
  );
}

export function DialogoCorregir({ pedido, abierto, alCambiar }: { pedido: PedidoBO; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { enviar } = useDemo();
  const [enviando, setEnviando] = useState(false);
  const codigo = pedido.error_sap?.match(/[A-Z]{2}\d{6}/)?.[0] ?? null;
  const linea = pedido.lineas.find((l) => l.pieza.codigo === codigo);
  const p = codigo ? buscarPieza(codigo) : null;
  const quedan = pedido.lineas.filter((l) => l.pieza.codigo !== codigo);

  async function confirmar() {
    if (!codigo) return;
    setEnviando(true);
    await esperar(900);
    enviar({ tipo: "pedido/corregir", id: pedido.id, quitar: codigo });
    setEnviando(false);
    alCambiar(false);
    toast(`${pedido.id} reenviado a SAP`, { description: `Se quitó ${codigo} y entró como orden de venta. La tienda recibe el aviso del cambio.` });
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Corregir ${pedido.id}`}
      descripcion={pedido.error_sap ?? ""}
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" cargando={enviando} disabled={!linea} onClick={confirmar}>
            Quitar la línea y reenviar
          </Boton>
        </>
      }
    >
      {linea && p && (
        <div className="flex items-center gap-3 rounded-md border border-rojo-borde bg-rojo-suave/60 p-3">
          <FotoPieza src={linea.pieza.foto} alt="" categoria={categoria(p)} className="h-12 w-12" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{nombreCorto(p)}</div>
            <div className="text-sm text-texto-2">
              {p.codigo} · {p.marca} · {linea.cantidad} und.
            </div>
          </div>
          <div className="cifra font-bold">{cifra(linea.subtotal)}</div>
        </div>
      )}
      <p className="mt-4 text-base text-texto-2">
        SAP rechaza el artículo porque está inactivo. El pedido sigue con {quedan.length} línea{quedan.length === 1 ? "" : "s"} y un total de{" "}
        <strong className="cifra text-tinta">{rd(totales(quedan, descuentoVigente(pedido)).total)}</strong>. Si la pieza vuelve a estar activa, la tienda la puede pedir de nuevo.
      </p>
    </Dialogo>
  );
}
