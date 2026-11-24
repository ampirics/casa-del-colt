"use client";

import { useEffect, useRef, useState } from "react";
import * as RM from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import { toast } from "@/lib/avisos";
import { PanelLateral } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { BarraUso, EstadoVacio, Fila, Tarjeta } from "@/components/ui/datos";
import { Consejo, Texto } from "@/components/ui/controles";
import { FotoPieza } from "@/components/ui/foto-pieza";
import { Icono } from "@/components/marca/icono";
import { Punto } from "@/components/ui/insignia";
import { usePaneles } from "@/components/shell/paneles";
import { TEXTO_CONTADO, useDemo, creditoDe, usoConPedido } from "@/datos/demo";
import { descuentoVigente, totales } from "@/datos/semilla";
import { buscarPieza, categoria, enDuarte, nombreCorto } from "@/datos/catalogo";
import type { PedidoBO } from "@/lib/mayoreo";
import type { EstadoPedido, Rol } from "@/lib/contrato";
import { cifra, cuando, porcentaje, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";
import { CANALES, ESTADOS, EstadoPedidoInsignia } from "./estado";
import { LineaTiempo } from "./linea-tiempo";
import { DialogoCorregir, DialogoParcial, DialogoRechazar } from "./dialogos";

const CREDITO: Rol[] = ["lcdc-credito", "lcdc-gerencia", "ampirics-admin"];
const GERENCIA: Rol[] = ["lcdc-gerencia", "ampirics-admin"];
const ALMACEN: Rol[] = ["lcdc-almacen", "lcdc-gerencia", "ampirics-admin"];

function Existencia({ codigo, cantidad, porConfirmar }: { codigo: string; cantidad: number; porConfirmar: boolean }) {
  const stock = enDuarte(codigo);
  if (porConfirmar) return <span className="inline-flex h-6 items-center gap-1.5 rounded bg-aviso-suave px-2 text-xs font-semibold text-aviso"><span className="h-1.5 w-1.5 rounded-full bg-current" />Por confirmar</span>;
  if (stock < cantidad) return <span className="inline-flex items-center gap-2 text-sm font-semibold text-rojo-oscuro"><Punto tipo="error" />Faltan {cantidad - stock}</span>;
  if (stock - cantidad <= 1) return <span className="inline-flex items-center gap-2 text-sm font-semibold text-rojo-oscuro"><Punto tipo="error" />{stock} und. · justo</span>;
  if (stock <= 5) return <span className="inline-flex items-center gap-2 text-sm font-semibold text-aviso"><Punto tipo="aviso" />Pocas · {stock}</span>;
  return <span className="inline-flex items-center gap-2 text-sm font-medium text-exito"><Punto tipo="ok" />Disponible · {stock}</span>;
}

function Lineas({ pedido }: { pedido: PedidoBO }) {
  const descuento = descuentoVigente(pedido);
  const t = totales(pedido.lineas, descuento);
  return (
    <Tarjeta className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead>
            <tr>
              <th className="etiqueta-tabla h-11 bg-[#F2F2F2] pl-5 pr-3" colSpan={2}>Pieza</th>
              <th className="etiqueta-tabla bg-[#F2F2F2] px-3 text-right">Cant.</th>
              <th className="etiqueta-tabla bg-[#F2F2F2] px-3 text-right">Precio</th>
              <th className="etiqueta-tabla bg-[#F2F2F2] px-3 text-right">Subtotal</th>
              <th className="etiqueta-tabla bg-[#F2F2F2] pl-4 pr-5">Existencia {pedido.almacen}</th>
            </tr>
          </thead>
          <tbody>
            {pedido.lineas.map((l, i) => {
              const p = buscarPieza(l.pieza.codigo);
              return (
                <tr key={l.pieza.codigo} className="aparecer border-t border-linea-suave" style={{ ["--i" as string]: i }}>
                  <td className="w-[72px] py-3 pl-5">
                    <FotoPieza src={l.pieza.foto} alt="" categoria={p ? categoria(p) : "cat-motor"} className="h-12 w-12" />
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-semibold leading-snug">{p ? nombreCorto(p) : l.pieza.nombre}</div>
                    <div className="mt-0.5 text-sm text-texto-3">
                      <span className="font-medium text-texto-2">{l.pieza.codigo}</span> · {l.pieza.marca} · Ref. {l.pieza.referencia}
                    </div>
                  </td>
                  <td className="cifra px-3 text-right text-base">{l.cantidad}</td>
                  <td className="cifra px-3 text-right text-base">{cifra(l.pieza.precio)}</td>
                  <td className="cifra px-3 text-right text-base font-bold">{cifra(l.subtotal)}</td>
                  <td className="py-3 pl-4 pr-5">
                    <Existencia codigo={l.pieza.codigo} cantidad={l.cantidad} porConfirmar={l.por_confirmar} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="border-t border-linea bg-[#FCFCFC] px-5 py-4">
        <div className="ml-auto max-w-[360px]">
          <Fila etiqueta="Subtotal">{rd(t.subtotal, "siempre")}</Fila>
          {descuento > 0 && (
            <Fila etiqueta={`Descuento ${descuento} %`}>−{rd(t.descuento, "siempre")}</Fila>
          )}
          <Fila etiqueta="ITBIS 18 %">{rd(t.itbis, "siempre")}</Fila>
          <Fila etiqueta="Total" fuerte className="mt-1 border-t border-linea pt-2.5">
            {rd(t.total, "siempre")}
          </Fila>
        </div>
      </div>
    </Tarjeta>
  );
}

function BloqueSAP({ pedido }: { pedido: PedidoBO }) {
  const { estado } = useDemo();
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);
  const [corregir, setCorregir] = useState(false);
  let titulo = "Sin enviar a SAP";
  let texto = "Entra a SAP cuando se apruebe.";
  let tono: "neutro" | "ok" | "aviso" | "error" = "neutro";
  if (pedido.estado === "rechazado") {
    titulo = pedido.borrador_sap ? `Borrador ${pedido.borrador_sap} anulado` : "No entró a SAP";
    texto = pedido.motivo_rechazo ?? "El pedido se rechazó.";
    tono = "error";
  } else if (pedido.error_sap) {
    titulo = "SAP rechazó el pedido";
    texto = `${pedido.error_sap}. Intento ${pedido.intentos_sap} de 5.`;
    tono = "error";
  } else if (pedido.en_cola) {
    titulo = `En cola · intento ${pedido.intentos_sap} de 5`;
    texto = "SAP tardó más de 30 s. El pedido no se pierde: entra solo cuando SAP responda.";
    tono = "aviso";
  } else if (pedido.orden_sap) {
    titulo = `SAP B1 · orden de venta ${pedido.orden_sap}`;
    texto = `Con el vendedor ${cliente?.vendedor ?? "asignado"}. Origen: Portal B2B · ${CANALES[pedido.canal]}.`;
    tono = "ok";
  } else if (pedido.borrador_sap) {
    titulo = `SAP B1 · documento borrador ${pedido.borrador_sap}`;
    texto = `Se convierte en orden de venta al aprobar. Origen: Portal B2B · ${CANALES[pedido.canal]}.`;
  } else if (pedido.motivo_espera === "pago_previo") {
    titulo = "Espera el pago";
    texto = `${pedido.tienda} paga antes del despacho. Entra a SAP cuando crédito valide el pago.`;
    tono = "aviso";
  } else if (pedido.motivo_espera === "todo_el_stock") {
    titulo = "Espera a gerencia";
    texto = "Se lleva todo el stock de una pieza en la Duarte. La regla pide aprobación del gerente.";
    tono = "aviso";
  }
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-md px-5 py-4",
        tono === "error" ? "bg-rojo-suave" : tono === "aviso" ? "bg-aviso-suave" : "bg-[#EDEDED]",
      )}
    >
      <Icono nombre="est-despachado" className="h-9 w-9" />
      <div className="min-w-[220px] flex-1">
        <div className={cn("font-bold", tono === "error" && "text-rojo-oscuro")}>{titulo}</div>
        <div className="text-sm text-texto-2">{texto}</div>
        {pedido.factura && (
          <div className="mt-2 inline-flex items-center gap-2 text-sm font-semibold">
            <FileText className="h-4 w-4 text-rojo" />
            Factura {pedido.factura} · PDF
          </div>
        )}
      </div>
      {pedido.error_sap ? (
        <>
          <Boton variante="primario" tamano="sm" onClick={() => setCorregir(true)}>
            Corregir
          </Boton>
          <DialogoCorregir pedido={pedido} abierto={corregir} alCambiar={setCorregir} />
        </>
      ) : (
        <Boton asChild tamano="sm">
          <Link href={`/bitacora?pedido=${pedido.id}`}>Ver en bitácora</Link>
        </Boton>
      )}
    </div>
  );
}

function BloqueVendedor({ pedido }: { pedido: PedidoBO }) {
  const { estado, enviar } = useDemo();
  const [ocupado, setOcupado] = useState<"aprobar" | "rechazar" | null>(null);
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);
  const vendedor = estado.vendedores.find((v) => v.nombre === pedido.tomado_por);
  const aPlanta = estado.reglas.find((r) => r.clave === "comision")?.valor === "planta";
  const porAprobar = pedido.descuento_estado === "por_aprobar";
  const tope = vendedor?.tope_descuento_pct;
  const diferencia = totales(pedido.lineas).total - totales(pedido.lineas, pedido.descuento_pct ?? 0).total;

  async function decidir(decision: "aprobar" | "rechazar") {
    setOcupado(decision);
    await esperar(500);
    enviar({ tipo: "pedido/descuento", id: pedido.id, decision });
    setOcupado(null);
    toast(decision === "aprobar" ? `Descuento de ${pedido.descuento_pct} % aprobado` : `Descuento de ${pedido.descuento_pct} % rechazado`, {
      description: decision === "aprobar" ? `${pedido.id} sigue con el precio que ofreció ${pedido.tomado_por}.` : `${pedido.id} queda a precio de lista.`,
    });
  }

  let detalle = `La tienda lo hizo sola por ${CANALES[pedido.canal]}. Comisión: ${aPlanta ? "vendedor de planta" : (cliente?.vendedor ?? "vendedor asignado")}.`;
  if (pedido.tomado_por) {
    detalle = `Desde el modo vendedor de la app${vendedor ? ` · ${vendedor.ruta}` : ""}.`;
    if (pedido.descuento_estado === "dentro") detalle += ` Descuento de ${pedido.descuento_pct} %, dentro de su tope${tope ? ` de ${tope} %` : ""}.`;
    if (pedido.descuento_estado === "aprobado") detalle += ` Descuento de ${pedido.descuento_pct} % aprobado por gerencia.`;
    if (pedido.descuento_estado === "rechazado") detalle += ` Pidió ${pedido.descuento_pct} % de descuento y se rechazó: va a precio de lista.`;
    if (!pedido.descuento_pct) detalle += " Sin descuento.";
  }

  return (
    <div className="overflow-hidden rounded-md border border-linea bg-white">
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <Icono nombre={pedido.tomado_por ? "nav-vendedor" : "nav-cuenta"} className="h-9 w-9" />
        <div className="min-w-[220px] flex-1">
          <div className="font-bold">{pedido.tomado_por ? `Tomado por ${pedido.tomado_por}` : "Pedido sin vendedor"}</div>
          <div className="text-sm text-texto-2">{detalle}</div>
        </div>
      </div>
      {porAprobar && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-[#F0DDB0] bg-aviso-suave px-5 py-4">
          <div className="min-w-[220px] flex-1">
            <div className="font-bold text-aviso">Descuento por aprobar: {pedido.descuento_pct} %</div>
            <div className="text-sm text-texto-2">
              Pasa el tope de {pedido.tomado_por}
              {tope ? ` (${tope} %)` : ""}. Son {rd(diferencia, "siempre")} menos que a precio de lista.
            </div>
          </div>
          {GERENCIA.includes(estado.cuenta.rol) ? (
            <div className="flex flex-wrap gap-2">
              <Boton variante="peligro" tamano="sm" cargando={ocupado === "rechazar"} disabled={ocupado !== null} onClick={() => decidir("rechazar")}>
                Rechazar descuento
              </Boton>
              <Boton variante="primario" tamano="sm" cargando={ocupado === "aprobar"} disabled={ocupado !== null} onClick={() => decidir("aprobar")}>
                Aprobar descuento
              </Boton>
            </div>
          ) : (
            <span className="text-sm font-semibold text-aviso">Lo aprueba gerencia.</span>
          )}
        </div>
      )}
    </div>
  );
}

function ClienteCredito({ pedido }: { pedido: PedidoBO }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const cliente = estado.clientes.find((c) => c.id === pedido.tienda_id);
  if (!cliente) return null;
  const credito = creditoDe(cliente, estado.ahora, estado.reglas);
  const enEspera = pedido.estado === "en_espera_de_credito";
  const exceso = Math.max(0, cliente.usado + pedido.total - cliente.limite);
  const uso = usoConPedido(cliente, pedido);
  return (
    <Tarjeta className="p-5">
      <h3 className="titular text-xl">Cliente y crédito</h3>
      <button type="button" onClick={() => abrir("cliente", cliente.id)} className="group mt-2 block text-left">
        <span className="font-bold underline-offset-4 group-hover:underline">
          {cliente.razon_social} · {cliente.codigo}
        </span>
        <span className="mt-0.5 block text-sm text-texto-2">
          {cliente.tipo} · {cliente.lista} · Vendedor {cliente.vendedor}
        </span>
      </button>
      {!credito.contado ? (
        <>
          <div className="mt-4 flex items-baseline justify-between text-sm">
            <span className="text-texto-3">{enEspera ? "Uso del límite con este pedido" : "Uso del límite"}</span>
            {uso !== null && enEspera && <span className={cn("cifra font-bold", uso > 100 ? "text-rojo-oscuro" : "text-exito")}>{porcentaje(uso)}</span>}
          </div>
          <BarraUso usado={cliente.usado} pedido={enEspera ? pedido.total : 0} limite={cliente.limite} className="mt-2" />
          <div className="mt-3">
            <Fila etiqueta="Límite">{rd(cliente.limite)}</Fila>
            <Fila etiqueta="Saldo">{rd(cliente.usado)}</Fila>
            {enEspera && <Fila etiqueta="Este pedido">{rd(pedido.total, "siempre")}</Fila>}
            {enEspera && exceso > 0 && (
              <Fila etiqueta="Exceso" className="text-rojo-oscuro">
                <span className="text-rojo-oscuro">{rd(exceso, "siempre")}</span>
              </Fila>
            )}
            <Fila etiqueta="Vencido">
              <span className={credito.vencido > 0 ? "text-rojo-oscuro" : undefined}>
                {credito.vencido > 0 ? `${rd(credito.vencido)} · ${credito.vencidas} factura${credito.vencidas === 1 ? "" : "s"}` : "Nada vencido"}
              </span>
            </Fila>
          </div>
          {credito.proximoBloqueo && (
            <div className="mt-3 flex gap-3 rounded-[3px] bg-rojo-suave px-3 py-2.5 text-sm">
              <Icono nombre="est-credito-espera" className="h-6 w-6" />
              <span>
                <strong className="text-rojo-oscuro">{credito.proximoBloqueo.factura.numero}</strong> cumple {credito.diasBloqueo} días en{" "}
                {credito.proximoBloqueo.faltan} día{credito.proximoBloqueo.faltan === 1 ? "" : "s"}. Se bloquea si no se paga antes.
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-4 rounded-[3px] bg-lienzo px-3 py-2.5 text-sm text-texto-2">
            <strong className="text-tinta">{TEXTO_CONTADO}.</strong> Con tarjeta o transferencia.
          </p>
          {credito.usado > 0 && (
            <div className="mt-3">
              <Fila etiqueta="Debe">{rd(credito.usado)}</Fila>
              <Fila etiqueta="Vencido">
                <span className={credito.vencido > 0 ? "text-rojo-oscuro" : undefined}>{credito.vencido > 0 ? rd(credito.vencido) : "Nada vencido"}</span>
              </Fila>
            </div>
          )}
        </>
      )}
    </Tarjeta>
  );
}

function NotaInterna({ pedido }: { pedido: PedidoBO }) {
  const { enviar } = useDemo();
  const [texto, setTexto] = useState(pedido.nota_interna ?? "");
  useEffect(() => setTexto(pedido.nota_interna ?? ""), [pedido.nota_interna, pedido.id]);
  return (
    <div>
      <label htmlFor={`nota-${pedido.id}`} className="etiqueta-tabla mb-2 block">
        Nota interna
      </label>
      <Texto
        id={`nota-${pedido.id}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          if ((pedido.nota_interna ?? "") === texto.trim()) return;
          enviar({ tipo: "pedido/nota", id: pedido.id, nota: texto });
          toast("Nota guardada", { description: "La ve solo el personal del Colt." });
        }}
        placeholder="Solo la ve el personal del Colt."
        className="min-h-[88px] text-base"
      />
    </div>
  );
}

function Acciones({ pedido }: { pedido: PedidoBO }) {
  const { estado, enviar } = useDemo();
  const rol = estado.cuenta.rol;
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [rechazar, setRechazar] = useState(false);
  const [parcial, setParcial] = useState(false);
  const pago = estado.pagos.find((p) => p.pedido === pedido.id && p.estado === "por_validar");

  async function cambiar(estadoNuevo: PedidoBO["estado"], clave: string, mensaje: string, detalle: string) {
    setOcupado(clave);
    await esperar(estadoNuevo === "aprobado" ? 750 : 450);
    enviar({ tipo: "pedido/estado", id: pedido.id, estado: estadoNuevo });
    setOcupado(null);
    toast(mensaje, { description: detalle });
  }

  const aviso = (texto: string) => <span className="text-sm text-texto-2">{texto}</span>;
  let contenido: React.ReactNode = null;

  if (pedido.estado === "en_espera_de_credito") {
    contenido = CREDITO.includes(rol) ? (
      <>
        <Boton variante="peligro" onClick={() => setRechazar(true)}>Rechazar</Boton>
        <Boton onClick={() => setParcial(true)}>Aprobar parcial</Boton>
        <Boton
          variante="primario"
          cargando={ocupado === "aprobar"}
          onClick={() => cambiar("aprobado", "aprobar", `${pedido.id} aprobado`, estado.sap.estado === "caido" ? "SAP no responde: quedó en la cola y entra solo cuando vuelva." : "El borrador pasó a orden de venta en SAP.")}
        >
          Aprobar
        </Boton>
      </>
    ) : (
      aviso("Lo aprueba crédito o gerencia.")
    );
  } else if (pedido.estado === "recibido" && pedido.motivo_espera === "todo_el_stock") {
    contenido = GERENCIA.includes(rol) ? (
      <>
        <Boton variante="peligro" onClick={() => setRechazar(true)}>Rechazar</Boton>
        <Boton variante="primario" cargando={ocupado === "gerencia"} onClick={() => cambiar("aprobado", "gerencia", `${pedido.id} aprobado por gerencia`, "Se vende todo el stock de la pieza y entra a SAP.")}>
          Aprobar como gerencia
        </Boton>
      </>
    ) : (
      aviso("Lo aprueba gerencia: el pedido deja una pieza en cero.")
    );
  } else if (pedido.estado === "recibido" && pedido.motivo_espera === "pago_previo") {
    contenido = (
      <>
        {aviso(pago ? `Hay una transferencia por validar de ${rd(pago.monto)}.` : "Todavía no llega el pago.")}
        {pago && CREDITO.includes(rol) && (
          <Boton asChild variante="primario">
            <Link href="/pagos">Validar el pago</Link>
          </Boton>
        )}
      </>
    );
  } else if (pedido.estado === "recibido" && pedido.en_cola) {
    contenido = (
      <Boton
        variante="primario"
        cargando={ocupado === "reintentar"}
        onClick={async () => {
          setOcupado("reintentar");
          await esperar(900);
          enviar({ tipo: "pedido/reintentar", id: pedido.id });
          setOcupado(null);
          toast(estado.sap.estado === "caido" ? "SAP sigue sin responder" : `${pedido.id} entró a SAP`, {
            description: estado.sap.estado === "caido" ? "Se vuelve a intentar solo en un minuto." : "Se creó la orden de venta.",
          });
        }}
      >
        Reintentar ahora
      </Boton>
    );
  } else if (pedido.estado === "recibido" && pedido.descuento_estado === "por_aprobar") {
    contenido = aviso("Antes de aprobar el pedido, gerencia decide el descuento del vendedor.");
  } else if (pedido.estado === "recibido" && !pedido.error_sap) {
    contenido = CREDITO.includes(rol) ? (
      <>
        <Boton variante="peligro" onClick={() => setRechazar(true)}>Rechazar</Boton>
        <Boton variante="primario" cargando={ocupado === "aprobar"} onClick={() => cambiar("aprobado", "aprobar", `${pedido.id} aprobado`, "Entró a SAP como orden de venta.")}>
          Aprobar
        </Boton>
      </>
    ) : (
      aviso("Se aprueba solo al entrar a SAP.")
    );
  } else if (pedido.estado === "aprobado") {
    contenido = ALMACEN.includes(rol) ? (
      <Boton variante="primario" cargando={ocupado === "prep"} onClick={() => cambiar("en_preparacion", "prep", `${pedido.id} en preparación`, `Almacén ${pedido.almacen}. La tienda lo ve en su línea de tiempo.`)}>
        Pasar a preparación
      </Boton>
    ) : (
      aviso("Almacén lo pasa a preparación.")
    );
  } else if (pedido.estado === "en_preparacion") {
    contenido = ALMACEN.includes(rol) ? (
      <Boton variante="primario" cargando={ocupado === "desp"} onClick={() => cambiar("despachado", "desp", `${pedido.id} despachado`, "SAP creó la entrega y la factura; el correo con el PDF sale a la tienda.")}>
        Marcar despachado
      </Boton>
    ) : (
      aviso("Almacén lo está preparando.")
    );
  } else if (pedido.estado === "despachado") {
    contenido = ALMACEN.includes(rol) ? (
      <Boton variante="primario" cargando={ocupado === "entr"} onClick={() => cambiar("entregado", "entr", `${pedido.id} entregado`, "Queda cerrado en la línea de tiempo de la tienda.")}>
        Marcar entregado
      </Boton>
    ) : (
      aviso("En camino a la tienda.")
    );
  } else if (pedido.estado === "entregado") {
    contenido = aviso("Pedido cerrado.");
  } else if (pedido.estado === "rechazado") {
    contenido = aviso(pedido.motivo_rechazo ? `Rechazado: ${pedido.motivo_rechazo}` : "Pedido rechazado.");
  }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${pedido.id}-${pedido.estado}-${pedido.motivo_espera ?? ""}-${pedido.en_cola}-${pedido.descuento_estado ?? ""}`}
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 12, transition: { duration: 0.12 } }}
          transition={{ duration: 0.26, ease: EASE_PISTA }}
          className="grid grid-cols-2 gap-2 [&>*:last-child]:order-first [&>*:last-child]:col-span-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-3 sm:[&>*:last-child]:order-none"
        >
          {contenido}
        </motion.div>
      </AnimatePresence>
      <DialogoRechazar pedido={pedido} abierto={rechazar} alCambiar={setRechazar} />
      <DialogoParcial pedido={pedido} abierto={parcial} alCambiar={setParcial} />
    </>
  );
}

const FLUJO: EstadoPedido[] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];

function CambiarEstado({ pedido }: { pedido: PedidoBO }) {
  const { estado, enviar } = useDemo();
  const [rechazar, setRechazar] = useState(false);
  if (!GERENCIA.includes(estado.cuenta.rol)) return null;
  return (
    <>
      <RM.Root>
        <RM.Trigger asChild>
          <Boton tamano="sm" className="data-[state=open]:border-tinta">
            Cambiar estado
            <ChevronDown className="h-4 w-4" />
          </Boton>
        </RM.Trigger>
        <RM.Portal>
          <RM.Content
            align="end"
            sideOffset={6}
            className="z-[60] min-w-[220px] overflow-hidden rounded-md border border-linea bg-white p-1 shadow-menu data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
          >
            <RM.Label className="etiqueta-tabla px-3 pb-1 pt-2">Pasar a</RM.Label>
            {FLUJO.map((e) => (
              <RM.Item
                key={e}
                disabled={e === pedido.estado}
                onSelect={() => {
                  enviar({ tipo: "pedido/estado", id: pedido.id, estado: e });
                  toast(`${pedido.id}: ${ESTADOS[e].texto.toLowerCase()}`, { description: "Cambio manual de gerencia; queda en la línea de tiempo." });
                }}
                className="flex h-10 cursor-pointer select-none items-center gap-2 rounded-[3px] px-3 text-sm font-medium outline-none data-[disabled]:cursor-default data-[highlighted]:bg-lienzo data-[disabled]:text-texto-3"
              >
                {ESTADOS[e].texto}
                {e === pedido.estado && <span className="ml-auto text-xs">actual</span>}
              </RM.Item>
            ))}
            <RM.Separator className="my-1 h-px bg-linea-suave" />
            <RM.Item
              disabled={pedido.estado === "rechazado" || pedido.estado === "entregado"}
              onSelect={() => setRechazar(true)}
              className="flex h-10 cursor-pointer select-none items-center rounded-[3px] px-3 text-sm font-semibold text-rojo-oscuro outline-none data-[disabled]:cursor-default data-[highlighted]:bg-rojo-suave data-[disabled]:text-texto-3"
            >
              Rechazar…
            </RM.Item>
          </RM.Content>
        </RM.Portal>
      </RM.Root>
      <DialogoRechazar pedido={pedido} abierto={rechazar} alCambiar={setRechazar} />
    </>
  );
}

export function PanelPedido() {
  const { pedido: id, cerrar, abrir, lista } = usePaneles();
  const { estado } = useDemo();
  const pedido = id ? estado.pedidos.find((p) => p.id === id) ?? null : null;
  const ultimo = useRef<PedidoBO | null>(null);
  const direccion = useRef(1);
  if (pedido) ultimo.current = pedido;
  const mostrado = pedido ?? ultimo.current;

  const orden = lista.length && id && lista.includes(id) ? lista : estado.pedidos.map((p) => p.id);
  const indice = id ? orden.indexOf(id) : -1;
  const anterior = indice > 0 ? orden[indice - 1] : null;
  const siguiente = indice >= 0 && indice < orden.length - 1 ? orden[indice + 1] : null;

  useEffect(() => {
    if (!id) return;
    function tecla(e: KeyboardEvent) {
      const destino = e.target as HTMLElement;
      if (destino.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "j" && siguiente) {
        direccion.current = 1;
        abrir("pedido", siguiente);
      }
      if (e.key === "k" && anterior) {
        direccion.current = -1;
        abrir("pedido", anterior);
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [id, anterior, siguiente, abrir]);

  const descripcion = mostrado
    ? `${mostrado.tienda} · ${CANALES[mostrado.canal]} · ${cuando(mostrado.recibido, estado.ahora)}${mostrado.fuera_de_horario ? " (fuera de horario)" : ""} · ${mostrado.lineas.length} líneas`
    : undefined;

  return (
    <PanelLateral
      abierto={Boolean(id)}
      alCambiar={(v) => !v && cerrar("pedido")}
      titulo={mostrado ? `Pedido ${mostrado.id}` : "Pedido"}
      descripcion={descripcion}
      acciones={
        mostrado && (
          <div className="hidden items-center gap-1 sm:flex">
            <span className="mr-2">
              <EstadoPedidoInsignia pedido={mostrado} />
            </span>
            <span className="mr-1">
              <CambiarEstado pedido={mostrado} />
            </span>
            <Consejo texto="Pedido anterior (K)">
              <Boton
                tamano="icono"
                variante="fantasma"
                aria-label="Pedido anterior"
                disabled={!anterior}
                onClick={() => {
                  direccion.current = -1;
                  if (anterior) abrir("pedido", anterior);
                }}
              >
                <ChevronUp className="h-5 w-5" />
              </Boton>
            </Consejo>
            <Consejo texto="Pedido siguiente (J)">
              <Boton
                tamano="icono"
                variante="fantasma"
                aria-label="Pedido siguiente"
                disabled={!siguiente}
                onClick={() => {
                  direccion.current = 1;
                  if (siguiente) abrir("pedido", siguiente);
                }}
              >
                <ChevronDown className="h-5 w-5" />
              </Boton>
            </Consejo>
          </div>
        )
      }
      pie={mostrado && <Acciones pedido={mostrado} />}
    >
      {mostrado ? (
        <AnimatePresence mode="popLayout" initial={false} custom={direccion.current}>
          <motion.div
            key={mostrado.id}
            custom={direccion.current}
            initial={{ opacity: 0, y: 24 * direccion.current }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 * direccion.current, transition: { duration: 0.14 } }}
            transition={{ duration: 0.32, ease: EASE_PISTA }}
            className="grid gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_340px]"
          >
            <div className="min-w-0 space-y-5">
              <div className="sm:hidden">
                <EstadoPedidoInsignia pedido={mostrado} />
              </div>
              <Lineas pedido={mostrado} />
              <BloqueVendedor pedido={mostrado} />
              <BloqueSAP pedido={mostrado} />
            </div>
            <div className="space-y-5">
              <ClienteCredito pedido={mostrado} />
              <Tarjeta className="p-5">
                <h3 className="titular mb-4 text-xl">Línea de tiempo</h3>
                <LineaTiempo pedido={mostrado} ahora={estado.ahora} />
              </Tarjeta>
              <NotaInterna pedido={mostrado} />
            </div>
          </motion.div>
        </AnimatePresence>
      ) : (
        <EstadoVacio icono="nav-pedidos" titulo="No encontramos ese pedido" texto="Puede que se haya reiniciado la demo. Vuelve a la bandeja para buscarlo." />
      )}
    </PanelLateral>
  );
}
