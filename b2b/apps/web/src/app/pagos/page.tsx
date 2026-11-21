"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { diasDesde } from "@/components/cuenta/credito";
import { fechaDoc } from "@/components/cuenta/facturas";
import { SoloDueno } from "@/components/cuenta/solo-dueno";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { Opcion } from "@/components/ui/campos";
import { AvisoBloque, Cargando, ErrorCarga, Esqueleto, Titulo, Vacio } from "@/components/ui/piezas";
import type { MetodoPago, Pago } from "@/lib/contrato";
import { monto, rd } from "@/lib/formato";
import { fuente, useDatos, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

const ESTADO_PAGO: Record<Pago["estado"], { tono: "exito" | "aviso" | "rojo"; titulo: string; texto: string }> = {
  aprobado: { tono: "exito", titulo: "Pago aprobado", texto: "Se aplica en SAP a las facturas elegidas y tu crédito se libera." },
  por_validar: { tono: "aviso", titulo: "Comprobante recibido", texto: "Cobros lo valida en horario laboral. Te avisamos por correo cuando se aplique." },
  iniciado: { tono: "aviso", titulo: "Pago en proceso", texto: "Termina el pago en la página de Azul. Si ya pagaste, actualiza en un momento." },
  rechazado: { tono: "rojo", titulo: "Pago rechazado", texto: "El banco no aprobó la tarjeta. Prueba con otra o paga por transferencia." },
};

function ResultadoPago({ id, onOtro }: { id: string; onOtro: () => void }) {
  const pago = useDatos(() => fuente.pago(id), [id]);
  if (pago.error) return <ErrorCarga texto={pago.error} onReintentar={pago.reintentar} />;
  if (!pago.datos) return <Esqueleto className="h-40" />;
  const e = ESTADO_PAGO[pago.datos.estado];
  return (
    <div className="space-y-4">
      <AvisoBloque
        tono={e.tono}
        titulo={`${e.titulo} · ${rd(pago.datos.monto, "siempre")}`}
        accion={
          pago.datos.estado === "iniciado" ? (
            <Boton variante="primario" onClick={pago.reintentar}>
              Actualizar
            </Boton>
          ) : undefined
        }
      >
        {e.texto} Pago {pago.datos.id} · {pago.datos.facturas.join(", ")}.
      </AvisoBloque>
      <div className="flex flex-wrap gap-3">
        <Boton onClick={onOtro}>Hacer otro pago</Boton>
        <Boton asChild variante="primario">
          <Link href="/cuenta">Ver estado de cuenta</Link>
        </Boton>
      </div>
    </div>
  );
}

function Pagar() {
  const params = useSearchParams();
  const { credito, recargarCredito, avisar } = usePortal();
  const facturas = useDatos(() => fuente.facturas(), []);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  const [metodo, setMetodo] = useState<MetodoPago>("tarjeta");
  const [comprobante, setComprobante] = useState<{ nombre: string; vista: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [pagoId, setPagoId] = useState<string | null>(params.get("pago"));
  const inicial = useRef(false);

  const pendientes = (facturas.datos ?? []).filter((f) => f.tipo === "factura" && f.saldo > 0).sort((a, b) => a.vence.localeCompare(b.vence));

  useEffect(() => {
    if (inicial.current || !facturas.datos) return;
    inicial.current = true;
    const pedida = params.get("factura");
    const vencidas = pendientes.filter((f) => f.estado === "vencida").map((f) => f.numero);
    setElegidas(new Set(pedida ? [pedida] : vencidas.length ? vencidas : pendientes.slice(0, 1).map((f) => f.numero)));
  }, [facturas.datos, params, pendientes]);

  const seleccion = pendientes.filter((f) => elegidas.has(f.numero));
  const total = Math.round(seleccion.reduce((a, f) => a + f.saldo, 0) * 100) / 100;
  const vencidasElegidas = seleccion.filter((f) => f.estado === "vencida").length;

  const alternar = (numero: string) =>
    setElegidas((s) => {
      const n = new Set(s);
      if (n.has(numero)) n.delete(numero);
      else n.add(numero);
      return n;
    });

  const elegirArchivo = (f: File | undefined) => {
    if (!f) return;
    if (comprobante) URL.revokeObjectURL(comprobante.vista);
    setComprobante({ nombre: f.name, vista: URL.createObjectURL(f) });
  };

  const pagar = async () => {
    setEnviando(true);
    try {
      // El contrato no tiene subida de archivos todavía: comprobante_url va vacío (ver CONTRATO-PROPUESTO.md).
      const p = await fuente.pagar(metodo, total, seleccion.map((f) => f.numero), null);
      if (p.metodo === "tarjeta" && p.pagina_de_pago && p.estado === "iniciado") {
        window.location.assign(p.pagina_de_pago);
        return;
      }
      setPagoId(p.id);
      void recargarCredito();
      facturas.reintentar();
    } catch (e) {
      avisar({ tono: "error", titulo: "No se pudo iniciar el pago", texto: (e as Error).message });
    } finally {
      setEnviando(false);
    }
  };

  if (pagoId) {
    return (
      <div className="max-w-3xl space-y-6">
        <Titulo>Pagar facturas</Titulo>
        <ResultadoPago
          id={pagoId}
          onOtro={() => {
            setPagoId(null);
            inicial.current = false;
            facturas.reintentar();
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_400px]">
      <div className="min-w-0 space-y-6">
        <div>
          <Titulo>Pagar facturas</Titulo>
          <p className="mt-2 text-texto-2">Elige qué pagar y cómo. El pago se aplica en SAP y libera tu crédito.</p>
        </div>

        {facturas.error ? (
          <ErrorCarga texto={facturas.error} onReintentar={facturas.reintentar} />
        ) : facturas.cargando && !facturas.datos ? (
          <Cargando filas={4} />
        ) : pendientes.length === 0 ? (
          <Vacio titulo="No tienes facturas por pagar" texto="Estás al día con La Casa del Colt." />
        ) : (
          <>
            <fieldset className="border border-linea bg-white">
              <legend className="sr-only">Facturas a pagar</legend>
              <div className="hidden grid-cols-[44px_1fr_120px_140px] gap-4 bg-lienzo px-4 py-3 sm:grid">
                <span />
                <span className="etiqueta-tabla">Factura</span>
                <span className="etiqueta-tabla">Vence</span>
                <span className="etiqueta-tabla text-right">Saldo</span>
              </div>
              <ul className="divide-y divide-linea">
                {pendientes.map((f) => {
                  const dias = diasDesde(f.vence);
                  return (
                    <li key={f.numero}>
                      <label className={cn("grid cursor-pointer grid-cols-[44px_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[44px_1fr_120px_140px]", elegidas.has(f.numero) && "bg-lienzo")}>
                        <input type="checkbox" checked={elegidas.has(f.numero)} onChange={() => alternar(f.numero)} className="h-5 w-5 accent-[#111111]" />
                        <span className="min-w-0">
                          <span className="block font-bold">{f.numero}</span>
                          <span className={cn("text-sm", f.estado === "vencida" ? "font-semibold text-rojo-oscuro" : "text-texto-3")}>
                            {f.estado === "vencida" ? `Vencida hace ${dias} ${dias === 1 ? "día" : "días"}` : "Al día"}
                          </span>
                        </span>
                        <span className="hidden sm:block">{fechaDoc(f.vence)}</span>
                        <span className="cifra text-right font-bold">{monto(f.saldo)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-lg font-bold">Cómo pagas</legend>
              <div className="grid gap-3 md:grid-cols-2">
                <Opcion
                  nombre="metodo"
                  valor="tarjeta"
                  elegido={metodo === "tarjeta"}
                  onElegir={() => setMetodo("tarjeta")}
                  icono={<Icono nombre="nav-pagar" className="h-8 w-8" />}
                  titulo="Tarjeta"
                  texto="Visa o Mastercard en la página segura de Azul. Se aplica al instante."
                />
                <Opcion
                  nombre="metodo"
                  valor="transferencia"
                  elegido={metodo === "transferencia"}
                  onElegir={() => setMetodo("transferencia")}
                  icono={<Icono nombre="nav-facturas" className="h-8 w-8" />}
                  titulo="Transferencia"
                  texto="Sube la foto del comprobante. Cobros la valida en horario laboral."
                />
              </div>
            </fieldset>

            {metodo === "tarjeta" ? (
              <p className="flex items-start gap-2 bg-lienzo p-4 text-texto-2">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" />
                Al pagar te llevamos a la página de pago de Azul. Los datos de la tarjeta se escriben allá y nunca pasan por este portal.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                {comprobante && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={comprobante.vista} alt="Comprobante elegido" className="h-32 w-32 border border-linea object-cover" />
                )}
                <label className="flex h-32 w-32 cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed border-linea-fuerte text-center text-sm text-texto-2 hover:border-tinta">
                  <span className="font-semibold">{comprobante ? "Cambiar foto" : "+ Foto del comprobante"}</span>
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
                </label>
                {comprobante && <p className="min-w-0 break-all text-sm text-texto-3">{comprobante.nombre}</p>}
              </div>
            )}
          </>
        )}
      </div>

      {pendientes.length > 0 && (
        <aside>
          <div className="sticky top-6 border-2 border-tinta bg-white p-5 sm:p-6">
            <p className="text-texto-2">Total a pagar</p>
            <p className="cifra mt-1 break-words text-4xl font-bold">{rd(total, "siempre")}</p>
            <p className="mt-2 text-sm text-texto-2">
              {seleccion.length} {seleccion.length === 1 ? "factura" : "facturas"}
              {vencidasElegidas > 0 && <span className="font-semibold text-rojo-oscuro"> · {vencidasElegidas} vencidas</span>}
            </p>
            {credito && credito.limite > 0 && total > 0 && (
              <p className="mt-4 text-texto-2">Después del pago tu disponible sube a {rd(credito.disponible + total)}.</p>
            )}
            <Boton
              variante="rojo"
              tamano="lg"
              ancho="completo"
              className="mt-5"
              disabled={total <= 0 || (metodo === "transferencia" && !comprobante)}
              cargando={enviando}
              onClick={pagar}
            >
              {metodo === "tarjeta" ? `Pagar ${rd(total)} con Azul` : "Enviar comprobante"}
            </Boton>
            {metodo === "transferencia" && !comprobante && <p className="mt-2 text-sm text-texto-3">Sube la foto del comprobante para enviar.</p>}
            <p className="mt-4 text-sm text-texto-3">Pago procesado por la pasarela Azul (simulada en la demo). No guardamos datos de tarjetas.</p>
          </div>
        </aside>
      )}
    </div>
  );
}

export default function Pagos() {
  return (
    <SoloDueno>
      <Suspense fallback={<Esqueleto className="h-96" />}>
        <Pagar />
      </Suspense>
    </SoloDueno>
  );
}
