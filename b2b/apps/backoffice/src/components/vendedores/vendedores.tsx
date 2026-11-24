"use client";

import { useEffect, useState } from "react";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Segmentado } from "@/components/ui/controles";
import { BarraUso, Tabla, Td, Th } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { useDemo, resumenVendedores } from "@/datos/demo";
import { cifra, mesLargo, porcentaje, rd } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { MapaVendedores } from "./mapa";
import { PanelVendedor, telefono } from "./panel-vendedor";

type Vista = "lista" | "mapa";

export function Vendedores() {
  const { estado } = useDemo();
  const [vista, setVista] = useState<Vista>("lista");
  const [elegido, setElegido] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("vista") === "mapa") setVista("mapa");
  }, []);

  const filas = resumenVendedores(estado);
  const ventas = filas.reduce((s, f) => s + f.ventas, 0);
  const porAprobar = filas.reduce((s, f) => s + f.porAprobar, 0);
  const enCalle = filas.filter((f) => f.vendedor.posicion).length;

  return (
    <>
      <Encabezado
        titulo="Vendedores"
        subtitulo={`${filas.length} vendedores · ${enCalle} en la calle hoy · ${rd(Math.round(ventas))} vendidos en ${mesLargo(estado.ahora).toLowerCase()}${porAprobar ? ` · ${porAprobar} descuento${porAprobar === 1 ? "" : "s"} por aprobar` : ""}`}
        acciones={
          <Segmentado
            etiqueta="Vista"
            valor={vista}
            alCambiar={setVista}
            opciones={[
              { valor: "lista", texto: "Lista" },
              { valor: "mapa", texto: "Dónde están" },
            ]}
          />
        }
      />

      {vista === "mapa" ? (
        <div className="entrar">
          <MapaVendedores filas={filas} elegido={elegido} alElegir={setElegido} />
        </div>
      ) : (
        <>
          <Tabla minimo={1180}>
            <thead>
              <tr>
                <Th>Vendedor</Th>
                <Th>Ruta</Th>
                <Th alinear="der">Clientes</Th>
                <Th alinear="der">Ventas del mes</Th>
                <Th className="w-[180px]">Meta del mes</Th>
                <Th alinear="der">Comisión</Th>
                <Th alinear="der">Tope desc.</Th>
                <Th>Jornada de hoy</Th>
                <Th className="w-20">
                  <span className="sr-only">Acción</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => {
                const v = f.vendedor;
                return (
                  <tr
                    key={v.codigo}
                    onClick={() => setElegido(v.codigo)}
                    className={cn("aparecer cursor-pointer transition-colors", elegido === v.codigo ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]")}
                    style={{ ["--i" as string]: Math.min(i, 10) }}
                  >
                    <Td className="whitespace-nowrap">
                      <div className="font-bold leading-tight">{v.nombre}</div>
                      <div className="text-sm text-texto-3">
                        Cód. {v.codigo} · {telefono(v.telefono)}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">{v.ruta}</Td>
                    <Td alinear="der" className="cifra">
                      {f.cartera.length || "—"}
                    </Td>
                    <Td alinear="der" className="cifra whitespace-nowrap font-bold">
                      {cifra(Math.round(f.ventas))}
                    </Td>
                    <Td>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="cifra">{cifra(v.meta_mes)}</span>
                        {f.avance !== null && <span className={cn("cifra font-bold", f.avance >= 100 && "text-exito")}>{porcentaje(f.avance)}</span>}
                      </div>
                      <BarraUso usado={f.ventas} limite={v.meta_mes} alto="sm" className="mt-1.5" />
                    </Td>
                    <Td alinear="der" className="whitespace-nowrap">
                      <div className="cifra font-bold">{cifra(Math.round(f.comision))}</div>
                      <div className="cifra text-sm text-texto-3">{v.comision_pct} %</div>
                    </Td>
                    <Td alinear="der" className="cifra whitespace-nowrap">
                      {v.tope_descuento_pct} %
                    </Td>
                    <Td>
                      <span className="flex flex-wrap items-center gap-2">
                        {v.visitas_previstas ? (
                          <span className="whitespace-nowrap">
                            <span className="cifra font-bold">
                              {v.visitas_hechas} de {v.visitas_previstas}
                            </span>{" "}
                            visitas
                          </span>
                        ) : (
                          <span className="text-texto-2">En mostrador</span>
                        )}
                        {f.porAprobar > 0 && (
                          <Insignia tono="aviso" punto={false}>
                            Descuento por aprobar
                          </Insignia>
                        )}
                      </span>
                    </Td>
                    <Td>
                      <Boton tamano="sm" onClick={(e) => (e.stopPropagation(), setElegido(v.codigo))}>
                        Abrir
                      </Boton>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Tabla>
          <p className="mt-3 text-sm text-texto-3">
            Ventas del mes: pedidos de la plataforma más las ventas por visita registradas en SAP. Metas, topes, ventas por visita y visitas son datos de ejemplo.
          </p>
        </>
      )}

      <PanelVendedor fila={filas.find((f) => f.vendedor.codigo === elegido) ?? null} alCerrar={() => setElegido(null)} />
    </>
  );
}
