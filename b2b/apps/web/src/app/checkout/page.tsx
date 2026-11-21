"use client";

import Link from "next/link";
import { useState } from "react";
import { Icono } from "@/components/marca/icono";
import { EstadoDePedido } from "@/components/ui/piezas";
import { Totales } from "@/components/pedido/totales";
import { Boton } from "@/components/ui/boton";
import { AreaTexto, Campo, Entrada, Opcion } from "@/components/ui/campos";
import { Dialogo } from "@/components/ui/dialogo";
import { AvisoBloque, Esqueleto, Foto, Titulo, Vacio } from "@/components/ui/piezas";
import { ErrorApi } from "@/lib/api";
import type { Pedido } from "@/lib/contrato";
import { monto, rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

const PASOS = ["Carrito", "Entrega y pago", "Revisar", "Enviado"];
const ENTREGAS = {
  despacho: { titulo: "Despacho en ruta", texto: "Sale del almacén Duarte con la ruta de tu zona.", extra: "Incluido" },
  retiro: { titulo: "Retiro en almacén Duarte", texto: "Lo preparamos y te avisamos cuando esté listo.", extra: undefined },
};

function Pasos({ actual }: { actual: number }) {
  return (
    <ol className="grid grid-cols-4 gap-2">
      {PASOS.map((p, i) => (
        <li key={p} aria-current={i === actual ? "step" : undefined}>
          <span className={cn("block h-1", i < actual ? "bg-tinta" : i === actual ? "bg-rojo" : "bg-linea")} />
          <span className={cn("mt-2 block truncate text-sm", i <= actual ? "font-bold" : "text-texto-3")}>
            {i + 1}. {p}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Enviado({ pedido }: { pedido: Pedido }) {
  const espera = pedido.estado === "en_espera_de_credito";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Pasos actual={3} />
      <div className="border-2 border-tinta bg-white p-6 sm:p-8">
        <Icono nombre={espera ? "est-credito-espera" : "est-aprobado"} className="h-12 w-12" />
        <h1 className="titular mt-4 break-words text-3xl">Pedido {pedido.id} enviado</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <EstadoDePedido estado={pedido.estado} />
          <span className="cifra font-bold">{rd(pedido.total, "siempre")}</span>
          <span className="text-texto-2">{pedido.lineas.length} líneas</span>
        </div>
        <div className="mt-6 space-y-3">
          {espera && (
            <AvisoBloque tono="aviso" titulo="Queda en espera de aprobación de crédito">
              Pasa tu disponible. Crédito del Colt lo revisa y te avisamos en cuanto lo apruebe.
            </AvisoBloque>
          )}
          {pedido.en_cola && (
            <AvisoBloque tono="aviso" titulo="Recibido. Entra a SAP en cuanto responda">
              SAP no respondió en este momento. Tu pedido está guardado y no tienes que hacer nada más.
            </AvisoBloque>
          )}
          {pedido.orden_sap && (
            <AvisoBloque tono="exito" titulo={`Entró a SAP como orden de venta ${pedido.orden_sap}`}>
              Queda con tu vendedor asignado, como un pedido normal.
            </AvisoBloque>
          )}
          {pedido.fuera_de_horario && <p className="text-texto-2">Lo pediste fuera de horario. El almacén lo prepara a primera hora.</p>}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Boton asChild variante="primario">
            <Link href={`/pedidos/${encodeURIComponent(pedido.id)}`}>Ver seguimiento</Link>
          </Boton>
          <Boton asChild>
            <Link href="/catalogo">Seguir comprando</Link>
          </Boton>
        </div>
      </div>
    </div>
  );
}

export default function Checkout() {
  const { carrito, credito, esDueno, recargarCarrito, recargarCredito } = usePortal();
  const [entrega, setEntrega] = useState<keyof typeof ENTREGAS>("despacho");
  const [orden, setOrden] = useState("");
  const [nota, setNota] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ titulo: string; texto: string; pagar?: boolean } | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);

  if (pedido) return <Enviado pedido={pedido} />;
  if (!carrito) return <Esqueleto className="h-96" />;
  if (carrito.lineas.length === 0) {
    return (
      <Vacio
        titulo="No hay nada que enviar"
        texto="Tu carrito está vacío."
        accion={
          <Boton asChild variante="rojo">
            <Link href="/catalogo">Ir al catálogo</Link>
          </Boton>
        }
      />
    );
  }

  // El comprador no ve el crédito; la API decide igual si el pedido queda en espera.
  const sinCredito = esDueno && credito ? credito.limite <= 0 : false;
  const bloqueada = esDueno && !!credito?.bloqueada;
  const espera = carrito.pasa_del_disponible_por > 0;

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    const partes = [`Entrega: ${ENTREGAS[entrega].titulo}`, orden.trim() && `OC: ${orden.trim()}`, nota.trim()].filter(Boolean);
    try {
      const p = await fuente.enviarPedido(partes.join(" · "));
      setPedido(p);
      void recargarCarrito();
      void recargarCredito();
    } catch (e) {
      const status = e instanceof ErrorApi ? e.status : 0;
      setError({
        titulo: status === 423 ? "Tu cuenta está bloqueada" : status === 409 ? "El pedido pasa tu límite" : "No se pudo enviar el pedido",
        texto: (e as Error).message,
        pagar: status === 423 || status === 409,
      });
    } finally {
      setEnviando(false);
      setConfirmar(false);
    }
  };

  return (
    <div className="space-y-6">
      <Pasos actual={confirmar ? 2 : 1} />
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="min-w-0 space-y-8">
          {error && (
            <AvisoBloque
              titulo={error.titulo}
              accion={
                error.pagar && esDueno ? (
                  <Boton asChild variante="primario">
                    <Link href="/pagos">Ir a pagar</Link>
                  </Boton>
                ) : undefined
              }
            >
              {error.texto}
            </AvisoBloque>
          )}
          {bloqueada && !error && (
            <AvisoBloque
              titulo="Tu cuenta está bloqueada para pedir a crédito"
              icono={<Icono nombre="est-bloqueado" />}
              accion={
                <Boton asChild variante="primario">
                  <Link href="/pagos">Pagar ahora</Link>
                </Boton>
              }
            >
              Tienes facturas de más de 60 días. Paga para desbloquearla.
            </AvisoBloque>
          )}

          <section>
            <Titulo nivel={2}>Entrega</Titulo>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {(Object.keys(ENTREGAS) as (keyof typeof ENTREGAS)[]).map((k) => (
                <Opcion key={k} nombre="entrega" valor={k} elegido={entrega === k} onElegir={() => setEntrega(k)} {...ENTREGAS[k]} />
              ))}
            </div>
          </section>

          <section>
            <Titulo nivel={2}>Forma de pago</Titulo>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {sinCredito ? (
                <Opcion
                  nombre="pago"
                  valor="previo"
                  elegido
                  onElegir={() => {}}
                  titulo="Pago antes del despacho"
                  texto="Tu tienda no tiene crédito. Después de enviar el pedido, págalo con tarjeta o transferencia."
                />
              ) : (
                <Opcion
                  nombre="pago"
                  valor="credito"
                  elegido
                  onElegir={() => {}}
                  titulo={`Crédito${credito ? ` ${credito.plazo_dias} días` : ""}`}
                  texto={
                    esDueno && credito
                      ? `Disponible ${rd(credito.disponible)}${espera ? " · este pedido requiere aprobación" : ""}`
                      : "A crédito de tu tienda. Si pasa el disponible, queda en espera de aprobación."
                  }
                />
              )}
            </div>
          </section>

          <section className="grid gap-5 md:grid-cols-2">
            <Campo etiqueta="Orden de compra de tu tienda (opcional)" htmlFor="oc">
              <Entrada id="oc" value={orden} onChange={(e) => setOrden(e.target.value)} maxLength={30} placeholder="OC-2291" />
            </Campo>
            <Campo etiqueta="Nota para el almacén (opcional)" htmlFor="nota">
              <AreaTexto id="nota" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} className="min-h-12" rows={2} />
            </Campo>
          </section>
        </div>

        <aside>
          <div className="sticky top-6 border-2 border-tinta bg-white p-5 sm:p-6">
            <h2 className="titular text-2xl">Tu pedido</h2>
            <ul className="mt-4 divide-y divide-linea">
              {carrito.lineas.slice(0, 4).map((l) => (
                <li key={l.pieza.codigo} className="flex items-center gap-3 py-3">
                  <Foto src={l.pieza.foto} alt={l.pieza.nombre} className="h-12 w-12" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{l.pieza.nombre}</p>
                    <p className="cifra text-sm text-texto-3">
                      {l.cantidad} × {rd(l.pieza.precio)}
                    </p>
                  </div>
                  <p className="cifra shrink-0 font-bold">{monto(l.subtotal)}</p>
                </li>
              ))}
            </ul>
            {carrito.lineas.length > 4 && (
              <Link href="/carrito" className="flex h-11 items-center font-bold hover:underline">
                + {carrito.lineas.length - 4} líneas más
              </Link>
            )}
            <div className="mt-3 border-t border-linea pt-4">
              <Totales carrito={carrito} />
            </div>
            <Boton variante="rojo" tamano="lg" ancho="completo" className="mt-5" onClick={() => setConfirmar(true)}>
              <Icono nombre="est-recibido" className="h-6 w-6 text-white" /> Enviar pedido
            </Boton>
            <Boton asChild ancho="completo" className="mt-3">
              <Link href="/carrito">Volver al carrito</Link>
            </Boton>
          </div>
        </aside>
      </div>

      <Dialogo
        abierto={confirmar}
        onCambio={setConfirmar}
        titulo={`¿Enviar pedido de ${rd(carrito.total, "siempre")}?`}
        descripcion={
          <>
            {carrito.lineas.length} líneas · {ENTREGAS[entrega].titulo.toLowerCase()}.
            {espera && ` Pasa tu disponible por ${rd(carrito.pasa_del_disponible_por, "siempre")}, así que quedará en espera de aprobación de crédito.`}
            {carrito.lineas.some((l) => l.por_confirmar) && " Algunas piezas van por confirmar."}
          </>
        }
      >
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Boton onClick={() => setConfirmar(false)}>Revisar</Boton>
          <Boton variante="rojo" cargando={enviando} onClick={enviar}>
            Sí, enviar pedido
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
