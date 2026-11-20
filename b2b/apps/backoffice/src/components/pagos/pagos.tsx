"use client";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, Check } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Casilla, Chip, Etiqueta, OpcionesTarjeta, Texto } from "@/components/ui/controles";
import { EstadoVacio, NumeroAnimado, Tarjeta } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { ItemLista, VistaDividida } from "@/components/ui/dividida";
import { CANALES } from "@/components/pedidos/estado";
import { useDemo, bloqueadaPorAtraso } from "@/datos/demo";
import type { PagoBO } from "@/lib/mayoreo";
import { cifra, cuando, diasEntre, fechaAIso, fechaNumerica, hora, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";

function Comprobante({ pago, cuentaDestino }: { pago: PagoBO; cuentaDestino: string }) {
  return (
    <div className="rounded-md border-2 border-tinta bg-[#FAFAFA] p-5">
      <div className="titular text-xl">{pago.banco}</div>
      <div className="mt-1 text-sm text-texto-2">Comprobante de {pago.forma === "Depósito" ? "depósito" : "transferencia"}</div>
      <div className="mt-3 text-sm font-bold text-exito">{pago.forma === "Depósito" ? "Depósito recibido" : "Transferencia exitosa"}</div>
      <div className="cifra mt-1 text-[34px] font-extrabold leading-tight">{rd(pago.monto, "siempre")}</div>
      <dl className="mt-4 space-y-2.5 text-sm">
        {[
          ["Desde", pago.cuenta_origen.startsWith("***") ? `Cta. ${pago.cuenta_origen}` : pago.cuenta_origen],
          ["Hacia", cuentaDestino],
          ["Referencia", pago.referencia],
          ["Fecha", `${fechaNumerica(pago.recibido)} ${hora(pago.recibido)}`],
        ].map(([t, v]) => (
          <div key={t}>
            <dt className="text-xs text-texto-3">{t}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 border-t border-dashed border-linea-fuerte pt-3 text-xs text-texto-3">Comprobante simulado para la demo.</p>
    </div>
  );
}

function Detalle({ pago, alResolver }: { pago: PagoBO; alResolver: () => void }) {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const [validando, setValidando] = useState(false);
  const [rechazar, setRechazar] = useState(false);
  const [motivo, setMotivo] = useState<"monto" | "cuenta" | "otro" | null>(null);
  const [nota, setNota] = useState("");
  const tienda = estado.clientes.find((c) => c.id === pago.tienda_id);
  const pedido = pago.pedido ? estado.pedidos.find((p) => p.id === pago.pedido) : null;
  const destino = `${estado.transferencias.banco.replace("Banco ", "").replace(" Dominicano", "")} ***${estado.transferencias.numero.slice(-5)} · ${estado.transferencias.titular}`;
  const coincideMonto = pedido ? Math.abs(pedido.total - pago.monto) < 0.01 : true;
  const [elegidas, setElegidas] = useState<string[]>(pago.aplicar.map((a) => a.factura));
  const reparto = (() => {
    let restante = pago.monto;
    return pago.aplicar.map((a) => {
      const monto = elegidas.includes(a.factura) ? Math.min(a.saldo, restante) : 0;
      restante -= monto;
      return { factura: a.factura, aplicar: monto };
    });
  })();
  const sinAplicar = Math.max(0, pago.monto - reparto.reduce((s, a) => s + a.aplicar, 0));

  const despues = tienda && !pago.pedido
    ? (() => {
        const facturas = tienda.facturas
          .map((f) => {
            const a = reparto.find((x) => x.factura === f.numero);
            return a ? { ...f, saldo: f.saldo - a.aplicar } : f;
          })
          .filter((f) => f.saldo > 0);
        const sigueBloqueada = bloqueadaPorAtraso({ ...tienda, facturas }, estado.reglas, estado.ahora);
        const vencidoLargo = facturas
          .filter((f) => diasEntre(fechaAIso(f.fecha), estado.ahora) > (estado.reglas.find((r) => r.clave === "bloqueo_por_atraso")?.dias ?? 60))
          .reduce((s, f) => s + f.saldo, 0);
        return { sigueBloqueada, vencidoLargo };
      })()
    : null;
  const resuelto = pago.estado !== "por_validar";

  async function validar() {
    setValidando(true);
    await esperar(900);
    enviar({ tipo: "pago/validar", id: pago.id, aplicar: pedido ? undefined : reparto });
    setValidando(false);
    alResolver();
    const facturas = reparto.filter((a) => a.aplicar > 0).map((a) => a.factura);
    toast(`Pago de ${tienda?.nombre} aplicado en SAP`, {
      description: pedido
        ? `El pedido ${pedido.id} quedó aprobado y entró a SAP.`
        : `${rd(pago.monto - sinAplicar)} aplicados a ${facturas.join(" y ")}${sinAplicar > 0 ? `; ${rd(sinAplicar)} quedan como saldo a favor` : ""}.`,
      action: pedido ? { label: "Ver pedido", onClick: () => abrir("pedido", pedido.id) } : undefined,
    });
  }

  return (
    <Tarjeta className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="titular text-[32px] leading-tight">
          {tienda?.nombre} · {rd(pago.monto)}
        </h2>
        <Insignia tono={pago.estado === "aprobado" ? "exito" : pago.estado === "rechazado" ? "alerta" : "aviso"}>
          {pago.estado === "aprobado" ? "Aplicado en SAP" : pago.estado === "rechazado" ? "Rechazado" : "Por validar"}
        </Insignia>
      </div>
      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <Comprobante pago={pago} cuentaDestino={destino} />
        <div className="min-w-0">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-base">
            <dt className="text-texto-3">Monto declarado</dt>
            <dd className="cifra font-bold">{rd(pago.monto, "siempre")}</dd>
            <dt className="text-texto-3">Monto en el comprobante</dt>
            <dd className={cn("inline-flex items-center gap-1.5 font-bold", coincideMonto ? "text-exito" : "text-rojo-oscuro")}>
              {coincideMonto ? <Check className="h-4 w-4" strokeWidth={3} /> : <AlertTriangle className="h-4 w-4" />}
              <span className="cifra">{rd(pago.monto, "siempre")}</span> · {coincideMonto ? "coincide" : "no coincide"}
            </dd>
            <dt className="text-texto-3">Cuenta destino</dt>
            <dd className="inline-flex items-center gap-1.5 font-bold text-exito">
              <Check className="h-4 w-4" strokeWidth={3} />
              {estado.transferencias.numero} · coincide
            </dd>
            <dt className="text-texto-3">Referencia</dt>
            <dd className="font-semibold">{pago.referencia}</dd>
            <dt className="text-texto-3">Enviado por</dt>
            <dd className="font-semibold">
              {pago.enviado_por} · {CANALES[pago.canal].toLowerCase()}
            </dd>
          </dl>

          {pedido ? (
            <div className="mt-5 rounded-md bg-lienzo p-4">
              <div className="font-bold">Pago del pedido {pedido.id}</div>
              <p className="mt-1 text-sm text-texto-2">
                {tienda?.nombre} no tiene crédito: paga antes del despacho. Al validar, el pedido queda aprobado y entra a SAP.
              </p>
              <button type="button" onClick={() => abrir("pedido", pedido.id)} className="mt-2 text-sm font-bold italic underline-offset-4 hover:underline">
                Ver el pedido · {rd(pedido.total)}
              </button>
            </div>
          ) : (
            <>
              <h3 className="mt-5 text-lg font-bold">Facturas a aplicar</h3>
              <table className="mt-2 w-full overflow-hidden rounded-md border border-linea text-left">
                <thead>
                  <tr>
                    <th className="h-10 w-12 bg-[#F2F2F2] pl-4">
                      <span className="sr-only">Aplicar a la factura</span>
                    </th>
                    <th className="etiqueta-tabla bg-[#F2F2F2] px-3">Factura</th>
                    <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Saldo</th>
                    <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Aplicar</th>
                  </tr>
                </thead>
                <tbody>
                  {pago.aplicar.map((a) => {
                    const monto = reparto.find((x) => x.factura === a.factura)?.aplicar ?? 0;
                    const marcada = elegidas.includes(a.factura);
                    return (
                      <tr key={a.factura} className={cn("border-t border-linea-suave transition-opacity duration-200", !marcada && "opacity-55")}>
                        <td className="py-2.5 pl-4">
                          <Casilla
                            marcada={marcada}
                            etiqueta={`Aplicar el pago a ${a.factura}`}
                            alCambiar={(v) => !resuelto && setElegidas((e) => (v ? [...e, a.factura] : e.filter((f) => f !== a.factura)))}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">{a.factura}</div>
                          <div className="text-sm text-texto-3">{a.dias} días</div>
                        </td>
                        <td className="cifra px-4 text-right">{cifra(a.saldo)}</td>
                        <td className="cifra px-4 text-right font-bold">
                          <NumeroAnimado valor={monto} formato={(n) => cifra(Math.round(n))} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {sinAplicar > 0 && !resuelto && (
                <p className="mt-2 text-sm text-texto-2">
                  Sin aplicar: <strong className="cifra text-tinta">{rd(sinAplicar)}</strong> · queda como saldo a favor de la tienda.
                </p>
              )}
              {despues && tienda?.bloqueada && !resuelto && (
                <p className={cn("mt-3 rounded-[3px] px-3 py-2.5 text-sm font-semibold", despues.sigueBloqueada ? "bg-rojo-suave text-rojo-oscuro" : "bg-exito-suave text-exito")}>
                  {despues.sigueBloqueada
                    ? `No cubre lo vencido de más de 60 días: ${tienda.nombre} sigue bloqueada (quedan ${rd(despues.vencidoLargo)}).`
                    : `Con este pago ${tienda.nombre} se desbloquea.`}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {resuelto ? (
        <p className="mt-6 rounded-md bg-lienzo px-4 py-3">{pago.estado === "aprobado" ? "Pago aplicado en SAP." : `Rechazado${pago.motivo_rechazo ? `: ${pago.motivo_rechazo}` : "."}`}</p>
      ) : (
        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-linea-suave pt-5">
          <Boton variante="peligro" onClick={() => setRechazar(true)}>
            Rechazar
          </Boton>
          <Boton variante="primario" cargando={validando} onClick={validar}>
            <Icono nombre="est-aprobado" className="h-6 w-6 text-white" />
            Validar y aplicar en SAP
          </Boton>
        </div>
      )}

      <Dialogo
        abierto={rechazar}
        alCambiar={setRechazar}
        titulo="Rechazar el pago"
        descripcion={`${tienda?.nombre} recibe el motivo y puede subir otro comprobante.`}
        pie={
          <>
            <Boton onClick={() => setRechazar(false)}>Cancelar</Boton>
            <Boton
              variante="rojo"
              disabled={!motivo || (motivo === "otro" && nota.trim().length < 4)}
              onClick={() => {
                const texto = motivo === "monto" ? "El monto no coincide" : motivo === "cuenta" ? "La cuenta destino no es la del Colt" : nota;
                enviar({ tipo: "pago/rechazar", id: pago.id, motivo: texto });
                setRechazar(false);
                alResolver();
                toast("Pago rechazado", { description: "Se le avisó a la tienda." });
              }}
            >
              Rechazar pago
            </Boton>
          </>
        }
      >
        <OpcionesTarjeta
          etiqueta="Motivo"
          valor={motivo}
          alCambiar={setMotivo}
          opciones={[
            { valor: "monto", texto: "Monto distinto", peligro: true },
            { valor: "cuenta", texto: "Otra cuenta", peligro: true },
            { valor: "otro", texto: "Otro motivo", peligro: true },
          ]}
        />
        <div className="mt-4">
          <Etiqueta htmlFor="p-nota">Nota para la tienda</Etiqueta>
          <Texto id="p-nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: el comprobante está cortado; súbelo completo." />
        </div>
      </Dialogo>
    </Tarjeta>
  );
}

export function Pagos() {
  const { estado } = useDemo();
  const [vista, setVista] = useState<"pendientes" | "resueltos">("pendientes");
  const pendientes = estado.pagos.filter((p) => p.estado === "por_validar");
  const lista = vista === "pendientes" ? pendientes : estado.pagos.filter((p) => p.estado !== "por_validar");
  const [elegido, setElegido] = useState<string | null>(null);
  const actual = estado.pagos.find((p) => p.id === elegido) ?? null;

  useEffect(() => {
    if (!elegido && lista[0] && window.matchMedia("(min-width: 1024px)").matches) setElegido(lista[0].id);
  }, [elegido, lista]);

  function siguiente() {
    setElegido(pendientes.filter((p) => p.id !== elegido)[0]?.id ?? null);
  }

  return (
    <>
      <Encabezado
        titulo="Pagos por validar"
        subtitulo={`${pendientes.length} transferencias esperan revisión de crédito · ${rd(pendientes.reduce((s, p) => s + p.monto, 0))}`}
      />
      <div className="mb-4 flex gap-2">
        <Chip activo={vista === "pendientes"} alCambiar={() => (setVista("pendientes"), setElegido(null))} cuenta={pendientes.length}>
          Por validar
        </Chip>
        <Chip activo={vista === "resueltos"} alCambiar={() => (setVista("resueltos"), setElegido(null))} cuenta={estado.pagos.length - pendientes.length}>
          Resueltos
        </Chip>
      </div>
      {lista.length === 0 ? (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio
            icono="nav-pagar"
            titulo={vista === "pendientes" ? "No hay pagos por validar" : "Todavía no se valida ninguno"}
            texto="Las transferencias con comprobante que suban las tiendas aparecen aquí."
          />
        </div>
      ) : (
        <VistaDividida
          clave={actual?.id ?? null}
          tituloPanel={actual ? `Pago ${actual.id}` : "Pago"}
          alCerrar={() => setElegido(null)}
          columnas="lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.9fr)]"
          lista={
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {lista.map((p, i) => {
                  const tienda = estado.clientes.find((c) => c.id === p.tienda_id);
                  return (
                    <ItemLista key={p.id} grupo="pago" activo={p.id === elegido} alElegir={() => setElegido(p.id)} i={i}>
                      <Icono nombre="nav-pagar" className="relative mt-0.5 h-8 w-8" />
                      <span className="relative min-w-0">
                        <span className="block font-bold leading-tight">{tienda?.nombre}</span>
                        <span className="cifra block text-base">
                          {rd(p.monto)} · {p.banco}
                        </span>
                        <span className="block text-sm text-texto-3">{cuando(p.recibido, estado.ahora)}</span>
                      </span>
                    </ItemLista>
                  );
                })}
              </AnimatePresence>
            </ul>
          }
          detalle={actual ? <Detalle key={actual.id} pago={actual} alResolver={siguiente} /> : <div className="rounded-md border border-dashed border-linea-fuerte bg-white px-6 py-16 text-center text-texto-2">Elige un pago.</div>}
        />
      )}
    </>
  );
}
