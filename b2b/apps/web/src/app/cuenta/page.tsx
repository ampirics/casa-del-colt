"use client";

import Link from "next/link";
import { useState } from "react";
import { diasDesde, facturaPorBloquear } from "@/components/cuenta/credito";
import { EstadoFactura, fechaDoc, nombreDocumento } from "@/components/cuenta/facturas";
import { SoloDueno } from "@/components/cuenta/solo-dueno";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { AvisoBloque, Cargando, Dato, ErrorCarga, Titulo, Vacio } from "@/components/ui/piezas";
import { fechaLarga, monto, rd } from "@/lib/formato";
import { fuente, useDatos, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

const PESTANAS = [
  { valor: "todas", texto: "Facturas y notas de crédito" },
  { valor: "pendientes", texto: "Con saldo" },
  { valor: "pagadas", texto: "Pagadas" },
] as const;

function EstadoDeCuenta() {
  const { sesion, credito } = usePortal();
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]["valor"]>("todas");
  const facturas = useDatos(() => fuente.facturas(), []);
  const todas = facturas.datos ?? [];
  const vencido = todas.filter((f) => f.estado === "vencida").reduce((a, f) => a + f.saldo, 0);
  const porBloquear = facturaPorBloquear(todas);
  const lista = todas.filter((f) =>
    pestana === "todas" ? true : pestana === "pendientes" ? f.saldo > 0 : f.tipo === "factura" && f.saldo === 0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Titulo>Estado de cuenta</Titulo>
          <p className="mt-2 text-texto-2">
            {sesion?.tienda?.nombre} · al {fechaLarga(new Date().toISOString()).toLowerCase()}
          </p>
        </div>
        <Boton asChild variante="rojo">
          <Link href="/pagos">
            <Icono nombre="nav-pagar" className="h-6 w-6 text-white" /> Pagar
          </Link>
        </Boton>
      </div>

      {porBloquear && (
        <AvisoBloque
          titulo={
            porBloquear.pasada
              ? `La factura ${porBloquear.factura.numero} tiene ${porBloquear.edad} días`
              : `La factura ${porBloquear.factura.numero} cumple 60 días el ${porBloquear.cumple.toLowerCase()}`
          }
          icono={<Icono nombre={porBloquear.pasada ? "est-bloqueado" : "est-credito-espera"} />}
          accion={
            <Boton asChild variante="primario">
              <Link href={`/pagos?factura=${encodeURIComponent(porBloquear.factura.numero)}`}>Pagar {rd(porBloquear.factura.saldo)}</Link>
            </Boton>
          }
        >
          {porBloquear.pasada ? "La cuenta está bloqueada para pedidos a crédito hasta que se pague." : "Si no se paga antes, la cuenta se bloquea para pedidos nuevos a crédito."}
        </AvisoBloque>
      )}

      {credito && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Dato etiqueta="Límite" valor={rd(credito.limite)} />
          <Dato etiqueta="Usado" valor={rd(credito.usado)} />
          <Dato etiqueta="Disponible" valor={rd(credito.disponible)} />
          <Dato etiqueta="Vencido" valor={<span className={cn(vencido > 0 && "text-rojo-oscuro")}>{rd(vencido)}</span>} className={cn(vencido > 0 && "border-rojo-borde bg-rojo-suave")} />
        </div>
      )}

      <div role="tablist" aria-label="Documentos" className="flex gap-1 overflow-x-auto border-b border-linea">
        {PESTANAS.map((p) => (
          <button
            key={p.valor}
            role="tab"
            type="button"
            aria-selected={pestana === p.valor}
            onClick={() => setPestana(p.valor)}
            className={cn("-mb-px h-12 shrink-0 border-b-[3px] px-4", pestana === p.valor ? "border-rojo font-bold" : "border-transparent text-texto-2 hover:text-tinta")}
          >
            {p.texto}
          </button>
        ))}
      </div>

      {facturas.error ? (
        <ErrorCarga texto={facturas.error} onReintentar={facturas.reintentar} />
      ) : facturas.cargando && !facturas.datos ? (
        <Cargando filas={5} />
      ) : lista.length === 0 ? (
        <Vacio titulo="No hay documentos aquí" texto={pestana === "pendientes" ? "No tienes facturas con saldo. Estás al día." : "Todavía no hay documentos en esta lista."} />
      ) : (
        <div className="relative overflow-x-auto border border-linea bg-white">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-lienzo">
              <tr className="[&>th]:px-4 [&>th]:py-3">
                <th className="etiqueta-tabla">Documento</th>
                <th className="etiqueta-tabla">Emitida</th>
                <th className="etiqueta-tabla">Vence</th>
                <th className="etiqueta-tabla text-right">Días</th>
                <th className="etiqueta-tabla text-right">Monto</th>
                <th className="etiqueta-tabla text-right">Saldo</th>
                <th className="etiqueta-tabla">Estado</th>
                <th className="etiqueta-tabla">
                  <span className="sr-only">PDF</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {lista.map((f) => {
                const nota = f.tipo === "nota_credito";
                return (
                  <tr key={f.numero} className={cn("[&>td]:px-4 [&>td]:py-3", f.estado === "vencida" && "bg-rojo-suave/40")}>
                    <td className="font-bold">{nombreDocumento(f)}</td>
                    <td className="whitespace-nowrap">{fechaDoc(f.fecha)}</td>
                    <td className="whitespace-nowrap">{nota ? "-" : fechaDoc(f.vence)}</td>
                    <td className="cifra text-right">{nota || f.saldo === 0 ? "-" : diasDesde(f.fecha)}</td>
                    <td className={cn("cifra text-right font-bold", nota && "text-exito")}>{nota ? `-${monto(f.monto)}` : monto(f.monto)}</td>
                    <td className={cn("cifra text-right font-bold", f.estado === "vencida" && "text-rojo-oscuro")}>{nota ? "-" : monto(f.saldo)}</td>
                    <td>
                      <EstadoFactura factura={f} />
                    </td>
                    <td className="text-right">
                      {f.pdf ? (
                        <Boton asChild tamano="sm">
                          <a href={f.pdf} target="_blank" rel="noreferrer">
                            PDF
                          </a>
                        </Boton>
                      ) : (
                        <span className="text-sm text-texto-3">PDF pendiente</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Cuenta() {
  return (
    <SoloDueno>
      <EstadoDeCuenta />
    </SoloDueno>
  );
}
