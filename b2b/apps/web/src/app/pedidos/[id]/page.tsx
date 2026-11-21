"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Icono } from "@/components/marca/icono";
import { LineaTiempo, useRepetir } from "@/components/pedido/comunes";
import { Boton } from "@/components/ui/boton";
import { AvisoBloque, Dato, Esqueleto, ErrorCarga, EstadoDePedido, Foto, Insignia, Titulo, Vacio } from "@/components/ui/piezas";
import { fechaLarga, hora, monto, rd } from "@/lib/formato";
import { fuente, useDatos } from "@/lib/portal";

const DESDE = { app: "la app", web: "la web", whatsapp: "WhatsApp" };

export default function DetallePedido() {
  const { id } = useParams<{ id: string }>();
  const { datos: pedido, error, cargando, reintentar } = useDatos(() => fuente.pedido(decodeURIComponent(id)), [id]);
  const { repetir, ocupado } = useRepetir();

  if (error) {
    return error.includes("no existe") || error.includes("No encontramos") ? (
      <Vacio
        titulo="No encontramos ese pedido"
        accion={
          <Boton asChild variante="primario">
            <Link href="/pedidos">Ver mis pedidos</Link>
          </Boton>
        }
      />
    ) : (
      <ErrorCarga texto={error} onReintentar={reintentar} />
    );
  }
  if (cargando || !pedido) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]" role="status" aria-label="Cargando pedido">
        <div className="space-y-4">
          <Esqueleto className="h-12 w-72" />
          <Esqueleto className="h-24" />
          <Esqueleto className="h-80" />
        </div>
        <Esqueleto className="h-96" />
      </div>
    );
  }

  const subtotal = pedido.lineas.reduce((a, l) => a + l.subtotal, 0);
  const porConfirmar = pedido.lineas.filter((l) => l.por_confirmar);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <Titulo>Pedido {pedido.id}</Titulo>
            <p className="mt-2 text-texto-2">
              {fechaLarga(pedido.recibido)} · {hora(pedido.recibido)} · desde {DESDE[pedido.canal]} · {pedido.tienda}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <EstadoDePedido estado={pedido.estado} />
            <Boton variante="primario" cargando={ocupado === pedido.id} onClick={() => repetir(pedido)}>
              Repetir pedido
            </Boton>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Dato etiqueta="Orden de venta SAP" valor={pedido.orden_sap ?? (pedido.en_cola ? "En cola" : "Pendiente")} />
          <Dato etiqueta="Almacén" valor={pedido.almacen} />
          <Dato etiqueta="Factura" valor={pedido.factura ?? "Se genera al despachar"} />
          <Dato etiqueta="Fuera de horario" valor={pedido.fuera_de_horario ? "Sí" : "No"} />
        </div>

        {pedido.en_cola && (
          <AvisoBloque tono="aviso" titulo="Recibido. Entra a SAP en cuanto responda">
            SAP no respondió cuando lo enviaste. El pedido está guardado y se reintenta solo.
          </AvisoBloque>
        )}
        {pedido.estado === "en_espera_de_credito" && (
          <AvisoBloque tono="aviso" titulo="En espera de aprobación de crédito" icono={<Icono nombre="est-credito-espera" />}>
            Pasa tu disponible. Crédito del Colt lo revisa; no entra a SAP hasta que lo aprueben.
          </AvisoBloque>
        )}

        <div className="relative overflow-x-auto border border-linea bg-white">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-lienzo">
              <tr className="[&>th]:px-4 [&>th]:py-3">
                <th className="etiqueta-tabla">Pieza</th>
                <th className="etiqueta-tabla">Código</th>
                <th className="etiqueta-tabla">Marca</th>
                <th className="etiqueta-tabla text-right">Cant.</th>
                <th className="etiqueta-tabla text-right">Precio</th>
                <th className="etiqueta-tabla text-right">Subtotal</th>
                <th className="etiqueta-tabla">
                  <span className="sr-only">Estado de la línea</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {pedido.lineas.map((l) => (
                <tr key={l.pieza.codigo} className="[&>td]:px-4 [&>td]:py-3">
                  <td>
                    <div className="flex items-center gap-3">
                      <Foto src={l.pieza.foto} alt={l.pieza.nombre} className="h-14 w-14" />
                      <div className="min-w-0">
                        <Link href={`/catalogo/${encodeURIComponent(l.pieza.codigo)}`} className="line-clamp-2 break-words font-bold hover:underline">
                          {l.pieza.nombre}
                        </Link>
                        {l.pieza.referencia && <p className="text-sm text-texto-3">Ref. {l.pieza.referencia}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="cifra">{l.pieza.codigo}</td>
                  <td>{l.pieza.marca}</td>
                  <td className="cifra text-right">{l.cantidad}</td>
                  <td className="cifra text-right">{monto(l.pieza.precio)}</td>
                  <td className="cifra text-right font-bold">{monto(l.subtotal)}</td>
                  <td>{l.por_confirmar && <Insignia clase="bg-aviso-suave text-aviso">Por confirmar</Insignia>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto max-w-sm space-y-2">
          <div className="flex justify-between gap-4">
            <dt className="text-texto-2">Subtotal</dt>
            <dd className="cifra font-bold">{rd(subtotal, "siempre")}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-texto-2">ITBIS 18 %</dt>
            <dd className="cifra font-bold">{rd(pedido.total - subtotal, "siempre")}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-linea pt-2">
            <dt className="titular text-xl">Total</dt>
            <dd className="cifra text-2xl font-bold">{rd(pedido.total, "siempre")}</dd>
          </div>
        </dl>
      </div>

      <aside>
        <div className="sticky top-6 space-y-5 border-2 border-tinta bg-white p-5 sm:p-6">
          <h2 className="titular text-2xl">Seguimiento</h2>
          <LineaTiempo pedido={pedido} />
          {porConfirmar.length > 0 && (
            <AvisoBloque tono="aviso" titulo={`${porConfirmar.length} ${porConfirmar.length === 1 ? "línea" : "líneas"} por confirmar`}>
              El almacén confirma {porConfirmar.map((l) => l.pieza.nombre.toLowerCase()).join(", ")} y te avisa.
            </AvisoBloque>
          )}
          <Boton asChild ancho="completo">
            <Link href="/pedidos">Ver todos mis pedidos</Link>
          </Boton>
        </div>
      </aside>
    </div>
  );
}
