"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/avisos";
import { PanelLateral } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { BarraUso, EstadoVacio, Fila, NumeroAnimado, Tabla, Tarjeta, Td, Th } from "@/components/ui/datos";
import { Campo, Etiqueta } from "@/components/ui/controles";
import { usePaneles } from "@/components/shell/paneles";
import { EstadoPedidoInsignia } from "@/components/pedidos/estado";
import { EstadoCliente } from "@/components/clientes/panel-cliente";
import { useDemo, type ResumenVendedor } from "@/datos/demo";
import type { Rol } from "@/lib/contrato";
import { cifra, cuando, hora, mesLargo, porcentaje, rd } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";

const GERENCIA: Rol[] = ["lcdc-gerencia", "ampirics-admin"];
const MAXIMO_PEDIDOS = 10;

export function telefono(numero: string) {
  return numero.length === 10 ? `${numero.slice(0, 3)}-${numero.slice(3, 6)}-${numero.slice(6)}` : numero;
}

function Kpi({ etiqueta, valor, nota }: { etiqueta: string; valor: number; nota?: string }) {
  return (
    <div className="rounded-md border border-linea bg-white px-4 py-3.5">
      <div className="text-sm text-texto-3">{etiqueta}</div>
      <div className="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
        <span className="text-sm font-bold">RD$</span>
        <NumeroAnimado valor={valor} formato={(n) => cifra(Math.round(n))} className="cifra text-2xl font-extrabold leading-none" />
      </div>
      {nota && <div className="mt-1.5 text-xs text-texto-3">{nota}</div>}
    </div>
  );
}

function MetaYTope({ fila }: { fila: ResumenVendedor }) {
  const { estado, enviar } = useDemo();
  const { vendedor } = fila;
  const [meta, setMeta] = useState(String(vendedor.meta_mes));
  const [tope, setTope] = useState(String(vendedor.tope_descuento_pct));
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    setMeta(String(vendedor.meta_mes));
    setTope(String(vendedor.tope_descuento_pct));
  }, [vendedor.meta_mes, vendedor.tope_descuento_pct]);

  const puede = GERENCIA.includes(estado.cuenta.rol);
  const metaNueva = Number(meta.replace(/[^\d]/g, ""));
  const topeNuevo = Number(tope.replace(",", "."));
  const topeValido = tope.trim() !== "" && Number.isFinite(topeNuevo) && topeNuevo >= 0 && topeNuevo <= 30;
  const cambio = metaNueva !== vendedor.meta_mes || topeNuevo !== vendedor.tope_descuento_pct;

  return (
    <Tarjeta className="p-5">
      <h3 className="titular text-xl">Meta y descuento</h3>
      <div className="mt-4 space-y-4">
        <div>
          <Etiqueta htmlFor="v-meta">Meta del mes (RD$)</Etiqueta>
          <Campo id="v-meta" inputMode="numeric" className="cifra" value={meta} disabled={!puede} onChange={(e) => setMeta(e.target.value)} />
        </div>
        <div>
          <Etiqueta htmlFor="v-tope">Tope de descuento (%)</Etiqueta>
          <Campo id="v-tope" inputMode="decimal" className="cifra" value={tope} disabled={!puede} aria-invalid={!topeValido} onChange={(e) => setTope(e.target.value)} />
          {!topeValido ? (
            <p className="mt-1.5 text-sm text-rojo-oscuro">El tope va de 0 a 30 %.</p>
          ) : (
            <p className="mt-1.5 text-sm text-texto-2">Hasta ese porcentaje el descuento pasa solo. Por encima, el pedido espera a gerencia.</p>
          )}
        </div>
      </div>
      {puede ? (
        <Boton
          variante="primario"
          ancho="completo"
          className="mt-5"
          disabled={!cambio || !topeValido}
          cargando={guardando}
          onClick={async () => {
            setGuardando(true);
            await esperar(500);
            enviar({ tipo: "vendedor/cambiar", codigo: vendedor.codigo, cambios: { meta_mes: metaNueva, tope_descuento_pct: topeNuevo } });
            setGuardando(false);
            toast(`${vendedor.nombre} actualizado`, { description: `Meta de ${rd(metaNueva)} y tope de descuento de ${topeNuevo} %.` });
          }}
        >
          Guardar
        </Boton>
      ) : (
        <p className="mt-4 rounded-[3px] bg-lienzo px-3 py-2.5 text-sm text-texto-2">La meta y el tope los cambia gerencia.</p>
      )}
    </Tarjeta>
  );
}

function Contenido({ fila, alSalir }: { fila: ResumenVendedor; alSalir: () => void }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const { vendedor, cartera, tomados } = fila;
  const p = vendedor.posicion;

  function ir(tipo: "cliente" | "pedido", id: string) {
    alSalir();
    abrir(tipo, id);
  }

  return (
    <div className="grid gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kpi etiqueta="Ventas del mes" valor={fila.ventas} nota={`${rd(Math.round(fila.ventasPlataforma))} por la plataforma`} />
            <Kpi etiqueta="Meta del mes" valor={vendedor.meta_mes} nota={mesLargo(estado.ahora)} />
            <Kpi etiqueta="Comisión del mes" valor={fila.comision} nota={`${vendedor.comision_pct} % de las ventas`} />
          </div>
          {fila.avance !== null && (
            <div className="mt-3 rounded-md border border-linea bg-white px-4 py-3.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-texto-3">Avance de la meta</span>
                <span className={cn("cifra font-bold", fila.avance >= 100 && "text-exito")}>{porcentaje(fila.avance)}</span>
              </div>
              <BarraUso usado={fila.ventas} limite={vendedor.meta_mes} className="mt-2" />
            </div>
          )}
        </div>

        <section>
          <h3 className="mb-3 text-lg font-bold">Cartera de clientes</h3>
          {cartera.length ? (
            <Tabla minimo={600}>
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Tipo</Th>
                  <Th alinear="der">Límite</Th>
                  <Th>Pide sin vendedor</Th>
                  <Th>Estado</Th>
                </tr>
              </thead>
              <tbody>
                {cartera.map((c) => (
                  <tr key={c.id} onClick={() => ir("cliente", c.id)} className="cursor-pointer transition-colors hover:bg-[#FAFAFA]">
                    <Td>
                      <div className="font-bold leading-tight">{c.razon_social}</div>
                      <div className="text-sm text-texto-3">
                        {c.codigo} · {c.ciudad}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">{c.tipo}</Td>
                    <Td alinear="der" className="cifra font-bold">
                      {c.limite ? cifra(c.limite) : "Sin crédito"}
                    </Td>
                    <Td className="whitespace-nowrap">{c.pide_sin_vendedor ? "Sí" : "Solo con vendedor"}</Td>
                    <Td>
                      <EstadoCliente cliente={c} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          ) : (
            <p className="rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">Sin clientes asignados en la demo.</p>
          )}
        </section>

        <section>
          <h3 className="mb-3 text-lg font-bold">Pedidos que tomó</h3>
          {tomados.length ? (
            <>
              <Tabla minimo={640}>
                <thead>
                  <tr>
                    <Th>Pedido</Th>
                    <Th>Fecha</Th>
                    <Th>Tienda</Th>
                    <Th>Descuento</Th>
                    <Th alinear="der">Total</Th>
                    <Th>Estado</Th>
                  </tr>
                </thead>
                <tbody>
                  {tomados.slice(0, MAXIMO_PEDIDOS).map((t) => (
                    <tr key={t.id} onClick={() => ir("pedido", t.id)} className="cursor-pointer transition-colors hover:bg-[#FAFAFA]">
                      <Td className="whitespace-nowrap font-medium">{t.id}</Td>
                      <Td className="whitespace-nowrap">{cuando(t.recibido, estado.ahora)}</Td>
                      <Td className="whitespace-nowrap">{t.tienda}</Td>
                      <Td className="whitespace-nowrap">
                        {t.descuento_pct ? (
                          t.descuento_estado === "por_aprobar" ? (
                            <Insignia tono="aviso" punto={false}>
                              {t.descuento_pct} % por aprobar
                            </Insignia>
                          ) : (
                            <span className={cn("cifra", t.descuento_estado === "rechazado" && "text-texto-3 line-through")}>{t.descuento_pct} %</span>
                          )
                        ) : (
                          <span className="text-texto-3">—</span>
                        )}
                      </Td>
                      <Td alinear="der" className="cifra font-bold">
                        {cifra(t.total)}
                      </Td>
                      <Td>
                        <EstadoPedidoInsignia pedido={t} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabla>
              {tomados.length > MAXIMO_PEDIDOS && (
                <p className="mt-2 text-sm text-texto-3">
                  Los {MAXIMO_PEDIDOS} más recientes de {tomados.length}.
                </p>
              )}
            </>
          ) : (
            <p className="rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">Todavía no ha tomado pedidos desde la app.</p>
          )}
        </section>
      </div>

      <div className="space-y-5">
        <MetaYTope fila={fila} />
        <Tarjeta className="p-5">
          <h3 className="titular text-xl">Jornada de hoy</h3>
          <div className="mt-3">
            <Fila etiqueta="Visitas">{vendedor.visitas_previstas ? `${vendedor.visitas_hechas} de ${vendedor.visitas_previstas}` : "En mostrador"}</Fila>
            <Fila etiqueta="Última posición">{p ? hora(p.hora) : "Sin posición"}</Fila>
            {p && <Fila etiqueta="Visita">{p.visita}</Fila>}
            <Fila etiqueta="Teléfono">{telefono(vendedor.telefono)}</Fila>
          </div>
          <p className="mt-3 text-xs text-texto-3">Visitas y posición de ejemplo: en producción vienen del teléfono del vendedor.</p>
        </Tarjeta>
      </div>
    </div>
  );
}

export function PanelVendedor({ fila, alCerrar }: { fila: ResumenVendedor | null; alCerrar: () => void }) {
  const ultimo = useRef<ResumenVendedor | null>(null);
  if (fila) ultimo.current = fila;
  const mostrado = fila ?? ultimo.current;

  return (
    <PanelLateral
      abierto={Boolean(fila)}
      alCambiar={(v) => !v && alCerrar()}
      titulo={mostrado?.vendedor.nombre ?? "Vendedor"}
      descripcion={mostrado ? `Vendedor ${mostrado.vendedor.codigo} · ${mostrado.vendedor.ruta} · ${telefono(mostrado.vendedor.telefono)}` : undefined}
      acciones={
        mostrado && mostrado.porAprobar > 0 ? (
          <span className="hidden sm:inline-flex">
            <Insignia tono="aviso">
              {mostrado.porAprobar} descuento{mostrado.porAprobar === 1 ? "" : "s"} por aprobar
            </Insignia>
          </span>
        ) : undefined
      }
    >
      {mostrado ? <Contenido key={mostrado.vendedor.codigo} fila={mostrado} alSalir={alCerrar} /> : <EstadoVacio icono="nav-vendedor" titulo="No encontramos ese vendedor" />}
    </PanelLateral>
  );
}
