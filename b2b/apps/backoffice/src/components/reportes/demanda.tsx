"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { NumeroAnimado, Tabla, Td, Th } from "@/components/ui/datos";
import { FotoPieza } from "@/components/ui/foto-pieza";
import { Insignia } from "@/components/ui/insignia";
import { useDemo } from "@/datos/demo";
import { buscarPieza, categoria, enDuarte, nombreCorto, urlFoto } from "@/datos/catalogo";
import type { DemandaBO } from "@/lib/mayoreo";
import { cifra, cuando, fechaCorta, rd } from "@/lib/formato";
import { descargarCSV } from "@/lib/exportar";
import { cn } from "@/lib/utils";

const MOTIVO: Record<DemandaBO["motivo"], string> = {
  no_vendemos: "No vendemos",
  sin_existencia: "Sin existencia",
  no_en_catalogo: "No en catálogo",
};

function textoMotivo(d: DemandaBO) {
  return d.motivo === "no_vendemos" ? `No vendemos ${d.marca}` : MOTIVO[d.motivo];
}

function Tendencia({ d }: { d: DemandaBO }) {
  if (d.veces === d.antes)
    return (
      <span className="inline-flex items-center gap-1 text-sm text-texto-3">
        <Equal className="h-3.5 w-3.5" aria-label="Igual" />
        {d.veces}
      </span>
    );
  const sube = d.veces > d.antes;
  return (
    <span className={cn("cifra inline-flex items-center gap-1 text-sm font-bold", sube ? "text-rojo-oscuro" : "text-exito")}>
      {sube ? <ArrowUp className="h-3.5 w-3.5" aria-label="Sube" /> : <ArrowDown className="h-3.5 w-3.5" aria-label="Baja" />}
      {d.antes} → {d.veces}
    </span>
  );
}

export function Demanda() {
  const { estado, enviar } = useDemo();
  const [elegida, setElegida] = useState<DemandaBO | null>(null);
  const actual = elegida ? estado.demanda.find((d) => d.id === elegida.id) ?? elegida : null;
  const filas = [...estado.demanda].sort((a, b) => b.veces - a.veces);
  const sinResultado = filas.filter((d) => d.motivo !== "sin_existencia").reduce((s, d) => s + d.veces, 0);
  const sinExistencia = filas.filter((d) => d.motivo === "sin_existencia").reduce((s, d) => s + d.veces, 0);
  const perdida = filas
    .filter((d) => d.codigo)
    .reduce((s, d) => s + (buscarPieza(d.codigo!)?.precio ?? 0) * d.unidades * 1.18, 0);
  const marcas = [...new Set(filas.filter((d) => d.marca).map((d) => d.marca!))];
  const pieza = elegida?.codigo ? buscarPieza(elegida.codigo) : null;

  return (
    <>
      <Encabezado
        titulo="Demanda no atendida"
        subtitulo="Lo que las tiendas buscaron o pidieron y no pudimos vender · últimos 30 días"
        acciones={
          <>
            <Boton
              onClick={() => {
                descargarCSV("demanda-no-atendida.csv", [
                  ["pieza", "motivo", "veces", "tiendas", "unidades", "codigo", "propuesta_a_compras"],
                  ...filas.map((d) => [d.descripcion, textoMotivo(d), d.veces, d.tiendas_nombres.join(" / "), d.unidades, d.codigo ?? "", d.propuesta ? `${d.propuesta.usuario} · ${fechaCorta(d.propuesta.fecha)}` : ""]),
                ]);
                toast("Lista exportada para compras", { description: "Se descargó el archivo CSV." });
              }}
            >
              Exportar para compras
            </Boton>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { t: "Búsquedas sin resultado", v: sinResultado, f: (n: number) => cifra(Math.round(n)) },
          { t: "Líneas sin existencia", v: sinExistencia, f: (n: number) => cifra(Math.round(n)) },
          { t: "Venta perdida estimada", v: perdida, f: (n: number) => rd(Math.round(n)), nota: "Solo piezas del catálogo, a precio de catálogo" },
        ].map((k, i) => (
          <div key={k.t} className="aparecer rounded-md border border-linea bg-white p-5" style={{ ["--i" as string]: i }}>
            <div className="text-sm text-texto-3">{k.t}</div>
            <NumeroAnimado valor={k.v} formato={k.f} className="cifra mt-1.5 block text-[34px] font-extrabold leading-none" />
            {k.nota && <div className="mt-2 text-xs text-texto-3">{k.nota}</div>}
          </div>
        ))}
        <div className="aparecer rounded-md border border-linea bg-white p-5" style={{ ["--i" as string]: 3 }}>
          <div className="text-sm text-texto-3">Marcas que no vendemos</div>
          <div className="mt-1.5 text-2xl font-extrabold leading-tight">{marcas.join(" · ")}</div>
        </div>
      </div>
      <Tabla minimo={940}>
        <thead>
          <tr>
            <Th>Pieza buscada</Th>
            <Th>Motivo</Th>
            <Th alinear="der">Veces</Th>
            <Th>Tiendas</Th>
            <Th>Última</Th>
            <Th>Tendencia</Th>
          </tr>
        </thead>
        <tbody>
          {filas.map((d, i) => (
            <tr key={d.id} onClick={() => setElegida(d)} className="aparecer cursor-pointer transition-colors hover:bg-[#FAFAFA]" style={{ ["--i" as string]: i }}>
              <Td className="font-medium">
                {d.descripcion}
                {d.propuesta && (
                  <Insignia tono="info" className="ml-2 align-middle">
                    Propuesta a compras
                  </Insignia>
                )}
              </Td>
              <Td className={cn("whitespace-nowrap", d.motivo === "no_vendemos" && "font-bold text-rojo-oscuro")}>{textoMotivo(d)}</Td>
              <Td alinear="der" className="cifra font-bold">
                {d.veces}
              </Td>
              <Td className="text-sm">
                {d.tiendas_nombres.slice(0, 2).map((t) => t.replace("Repuestos ", "")).join(", ")}
                {d.tiendas_nombres.length > 2 && ` +${d.tiendas_nombres.length - 2}`}
              </Td>
              <Td className="whitespace-nowrap">{cuando(d.ultima, estado.ahora)}</Td>
              <Td>
                <Tendencia d={d} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Tabla>

      <Dialogo
        abierto={Boolean(elegida)}
        alCambiar={(v) => !v && setElegida(null)}
        titulo={elegida?.descripcion ?? ""}
        descripcion={elegida ? `${textoMotivo(elegida)} · ${elegida.veces} veces en 30 días` : ""}
        pie={
          pieza ? (
            <Boton asChild variante="primario">
              <Link href={`/catalogo?codigo=${pieza.codigo}`}>Ver en el catálogo</Link>
            </Boton>
          ) : (
            <Boton
              variante="primario"
              disabled={Boolean(actual?.propuesta)}
              onClick={() => {
                if (!actual) return;
                enviar({ tipo: "demanda/proponer", id: actual.id });
                toast(`«${actual.descripcion}» propuesta a compras`, { description: "Queda marcada en la lista y sale en «Exportar para compras»." });
                setElegida(null);
              }}
            >
              {actual?.propuesta ? "Ya propuesta a compras" : "Proponer a compras"}
            </Boton>
          )
        }
      >
        {elegida && (
          <div className="space-y-5">
            {pieza && (
              <div className="flex items-center gap-3 rounded-md border border-linea p-3">
                <FotoPieza src={urlFoto(pieza.foto)} alt="" categoria={categoria(pieza)} className="h-14 w-14" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{nombreCorto(pieza)}</div>
                  <div className="text-sm text-texto-3">
                    {pieza.codigo} · {pieza.marca} · {enDuarte(pieza.codigo)} en la Duarte
                  </div>
                </div>
                <div className="cifra font-bold">{cifra(pieza.precio)}</div>
              </div>
            )}
            <div>
              <div className="etiqueta-tabla mb-2">Tiendas que la pidieron</div>
              <ul className="divide-y divide-linea-suave rounded-md border border-linea">
                {elegida.tiendas_nombres.map((t) => (
                  <li key={t} className="px-4 py-2.5">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-base text-texto-2">
              Pidieron <strong className="text-tinta">{elegida.unidades} unidades</strong> en total. La última vez fue {cuando(elegida.ultima, estado.ahora).toLowerCase()}.
              {pieza && ` Venta perdida estimada: ${rd(pieza.precio * elegida.unidades * 1.18)}.`}
              {actual?.propuesta && ` ${actual.propuesta.usuario} la propuso a compras ${cuando(actual.propuesta.fecha, estado.ahora).toLowerCase()}.`}
            </p>
          </div>
        )}
      </Dialogo>
    </>
  );
}
