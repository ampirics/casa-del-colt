"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { Boton } from "@/components/ui/boton";
import { Campo, Selector } from "@/components/ui/campos";
import { Cantidad, Cargando, ErrorCarga, Foto, Insignia, Titulo, Vacio } from "@/components/ui/piezas";
import type { Devolucion, PiezaResumen } from "@/lib/contrato";
import { fechaCorta } from "@/lib/formato";
import { fuente, useDatos, usePortal } from "@/lib/portal";

const MOTIVOS = ["Pieza equivocada", "No es compatible con el vehículo", "Defecto de fábrica", "Llegó dañada", "Pedí de más"];

const ESTADO: Record<Devolucion["estado"], { texto: string; clase: string }> = {
  recibida: { texto: "Recibida", clase: "bg-linea-suave text-tinta" },
  en_revision: { texto: "En revisión", clase: "bg-info-suave text-info" },
  nota_emitida: { texto: "Nota de crédito emitida", clase: "bg-exito-suave text-exito" },
  rechazada: { texto: "Rechazada", clase: "bg-rojo-suave text-rojo-oscuro" },
};

function Formulario({ onCreada }: { onCreada: (d: Devolucion) => void }) {
  const { avisar } = usePortal();
  const pedidos = useDatos(() => fuente.pedidos(), []);
  const facturados = (pedidos.datos ?? []).filter((p) => p.factura);
  const [factura, setFactura] = useState("");
  const [codigo, setCodigo] = useState("");
  const [cantidad, setCantidad] = useState(1);
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const pedido = facturados.find((p) => p.factura === factura);
  const linea = pedido?.lineas.find((l) => l.pieza.codigo === codigo);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!factura || !linea) return;
    setEnviando(true);
    try {
      // foto_url queda vacío hasta que el contrato tenga subida de archivos (CONTRATO-PROPUESTO.md).
      const d = await fuente.pedirDevolucion({ factura, codigo, cantidad, motivo, foto_url: null });
      onCreada(d);
      avisar({ tono: "exito", titulo: `Solicitud ${d.id} enviada`, texto: "El almacén la revisa y te avisa." });
      setCodigo("");
      setCantidad(1);
      setFoto(null);
    } catch (err) {
      avisar({ tono: "error", titulo: "No se pudo enviar la solicitud", texto: (err as Error).message });
    } finally {
      setEnviando(false);
    }
  };

  if (pedidos.error) return <ErrorCarga texto={pedidos.error} onReintentar={pedidos.reintentar} />;
  if (pedidos.cargando && !pedidos.datos) return <Cargando filas={3} />;
  if (!facturados.length) return <p className="text-texto-2">Todavía no tienes pedidos facturados. Las devoluciones se piden desde una factura.</p>;

  return (
    <form onSubmit={enviar} className="space-y-5">
      <Campo etiqueta="Factura" htmlFor="dev-factura">
        <Selector
          id="dev-factura"
          value={factura}
          onChange={(e) => {
            setFactura(e.target.value);
            setCodigo("");
            setCantidad(1);
          }}
        >
          <option value="">Elige la factura</option>
          {facturados.map((p) => (
            <option key={p.factura} value={p.factura!}>
              {p.factura} · {fechaCorta(p.recibido)} · pedido {p.id}
            </option>
          ))}
        </Selector>
      </Campo>
      <Campo etiqueta="Pieza" htmlFor="dev-pieza">
        <Selector
          id="dev-pieza"
          value={codigo}
          disabled={!pedido}
          onChange={(e) => {
            setCodigo(e.target.value);
            setCantidad(1);
          }}
        >
          <option value="">Elige la pieza</option>
          {pedido?.lineas.map((l) => (
            <option key={l.pieza.codigo} value={l.pieza.codigo}>
              {l.pieza.nombre} · {l.pieza.codigo}
            </option>
          ))}
        </Selector>
      </Campo>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tabla mb-2">Cantidad</p>
          <Cantidad valor={cantidad} onCambio={(n) => setCantidad(Math.min(n, linea?.cantidad ?? 1))} deshabilitado={!linea} etiqueta="Cantidad a devolver" />
        </div>
        {linea && <p className="text-sm text-texto-3">De {linea.cantidad} facturadas</p>}
      </div>
      <Campo etiqueta="Motivo" htmlFor="dev-motivo">
        <Selector id="dev-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
          {MOTIVOS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </Selector>
      </Campo>
      <div>
        <p className="etiqueta-tabla mb-2">Foto de la pieza</p>
        <div className="flex flex-wrap gap-3">
          {foto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="Foto de la pieza a devolver" className="h-28 w-28 border border-linea object-cover" />
          )}
          <label className="flex h-28 w-28 cursor-pointer items-center justify-center border-2 border-dashed border-linea-fuerte text-sm font-semibold text-texto-2 hover:border-tinta">
            {foto ? "Cambiar" : "+ Foto"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setFoto(URL.createObjectURL(f));
              }}
            />
          </label>
        </div>
      </div>
      <Boton type="submit" variante="rojo" tamano="lg" ancho="completo" disabled={!linea} cargando={enviando}>
        Enviar solicitud
      </Boton>
    </form>
  );
}

export default function Devoluciones() {
  const devoluciones = useDatos(() => fuente.devoluciones(), []);
  const pedidos = useDatos(() => fuente.pedidos(), []);
  const [abierto, setAbierto] = useState(false);
  const piezas = useMemo(() => {
    const m = new Map<string, PiezaResumen>();
    pedidos.datos?.forEach((p) => p.lineas.forEach((l) => m.set(l.pieza.codigo, l.pieza)));
    return m;
  }, [pedidos.datos]);
  const lista = devoluciones.datos ?? [];

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
      <section className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Titulo>Devoluciones</Titulo>
            <p className="mt-2 text-texto-2">Solicita desde una factura. Si se acepta, recibes una nota de crédito.</p>
          </div>
          <Boton variante="rojo" className="xl:hidden" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}>
            <Plus className="h-4 w-4" /> Nueva devolución
          </Boton>
        </div>

        {devoluciones.error ? (
          <ErrorCarga texto={devoluciones.error} onReintentar={devoluciones.reintentar} />
        ) : devoluciones.cargando && !devoluciones.datos ? (
          <Cargando filas={3} />
        ) : lista.length === 0 ? (
          <Vacio titulo="No tienes devoluciones" texto="Si una pieza llegó mal o no es la que necesitabas, pide la devolución desde su factura." />
        ) : (
          <ul className="divide-y divide-linea border border-linea bg-white">
            {lista.map((d) => {
              const p = piezas.get(d.codigo);
              const e = ESTADO[d.estado];
              return (
                <li key={d.id} className="grid grid-cols-[56px_1fr] gap-x-4 gap-y-2 p-4 md:grid-cols-[56px_100px_minmax(0,1fr)_minmax(0,180px)_auto] md:items-center">
                  <Foto src={p?.foto ?? null} alt={p?.nombre ?? d.codigo} className="h-14 w-14" />
                  <p className="cifra font-semibold md:order-none">{d.id}</p>
                  <div className="col-start-2 min-w-0 md:col-start-auto">
                    <p className="break-words font-bold">
                      {p?.nombre ?? d.codigo} × {d.cantidad}
                    </p>
                    <p className="text-sm text-texto-3">
                      {d.codigo} · Factura {d.factura}
                    </p>
                  </div>
                  <p className="col-start-2 break-words text-texto-2 md:col-start-auto">{d.motivo}</p>
                  <div className="col-start-2 md:col-start-auto md:text-right">
                    <Insignia clase={e.clase}>{e.texto}</Insignia>
                    {d.nota_credito && <p className="mt-1 text-sm text-texto-2">{d.nota_credito}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside className={abierto ? "block" : "hidden xl:block"}>
        <div className="sticky top-6 border-2 border-tinta bg-white p-5 sm:p-6">
          <h2 className="titular mb-5 text-2xl">Nueva devolución</h2>
          <Formulario
            onCreada={(d) => {
              devoluciones.setDatos([d, ...lista.filter((x) => x.id !== d.id)]);
              setAbierto(false);
            }}
          />
        </div>
      </aside>
    </div>
  );
}
