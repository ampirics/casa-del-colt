"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Dialogo, PanelLateral } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { BarraUso, EstadoVacio, Fila, NumeroAnimado, Tabla, Tarjeta, Td, Th } from "@/components/ui/datos";
import { Campo, Etiqueta, Selector } from "@/components/ui/controles";
import { usePaneles } from "@/components/shell/paneles";
import { EstadoPedidoInsignia } from "@/components/pedidos/estado";
import { EstadoCliente } from "@/components/clientes/panel-cliente";
import { useDemo, esContado, type ResumenVendedor } from "@/datos/demo";
import { VENDEDOR_DE_PLANTA } from "@/datos/semilla";
import type { Cliente, Vendedor } from "@/lib/mayoreo";
import { cifra, cuando, hora, mesLargo, porcentaje, rd } from "@/lib/formato";
import { gestionaVendedores } from "@/lib/permisos";
import { cn, esperar } from "@/lib/utils";
import { CamposVendedor, revisarVendedor, textoDe } from "./datos-vendedor";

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

function DatosTarjeta({ fila }: { fila: ResumenVendedor }) {
  const { estado, enviar } = useDemo();
  const { vendedor } = fila;
  const [texto, setTexto] = useState(() => textoDe(vendedor));
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    setTexto(textoDe(vendedor));
  }, [vendedor]);

  const puede = gestionaVendedores(estado.cuenta.rol) && vendedor.activo;
  const { errores, datos, listo } = revisarVendedor(texto, estado.vendedores.filter((v) => v.codigo !== vendedor.codigo));
  const cambio = (Object.keys(datos) as (keyof typeof datos)[]).some((clave) => datos[clave] !== vendedor[clave]);

  return (
    <Tarjeta className="p-5">
      <h3 className="titular text-xl">Datos del vendedor</h3>
      <div className="mt-4">
        <CamposVendedor prefijo={`v-${vendedor.codigo}`} valor={texto} alCambiar={setTexto} errores={errores} mostrarTodo disabled={!puede} columnas={false} />
      </div>
      {puede ? (
        <Boton
          variante="primario"
          ancho="completo"
          className="mt-5"
          disabled={!cambio || !listo}
          cargando={guardando}
          onClick={async () => {
            setGuardando(true);
            await esperar(500);
            enviar({ tipo: "vendedor/cambiar", codigo: vendedor.codigo, cambios: datos });
            setGuardando(false);
            toast(`${datos.nombre} actualizado`, { description: `Comisión de ${datos.comision_pct} % · meta de ${rd(datos.meta_mes)} · tope de descuento de ${datos.tope_descuento_pct} %.` });
          }}
        >
          Guardar
        </Boton>
      ) : (
        <p className="mt-4 rounded-[3px] bg-lienzo px-3 py-2.5 text-sm text-texto-2">
          {vendedor.activo ? "Los datos, la comisión, la meta y el tope los cambia gerencia." : "Está de baja. Reactívalo para cambiar sus datos."}
        </p>
      )}
    </Tarjeta>
  );
}

function DialogoAsignar({ fila, abierto, alCambiar }: { fila: ResumenVendedor; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { estado, enviar } = useDemo();
  const [busqueda, setBusqueda] = useState("");
  const [elegido, setElegido] = useState<string | null>(null);
  useEffect(() => {
    if (!abierto) return;
    setBusqueda("");
    setElegido(null);
  }, [abierto]);
  const q = busqueda.trim().toLowerCase();
  const candidatos = estado.clientes.filter(
    (c) => c.vendedor !== fila.vendedor.nombre && (!q || `${c.nombre} ${c.razon_social} ${c.codigo} ${c.rnc} ${c.ciudad} ${c.vendedor}`.toLowerCase().includes(q)),
  );
  const cliente = estado.clientes.find((c) => c.id === elegido) ?? null;

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Asignar cliente a ${fila.vendedor.nombre}`}
      descripcion="El cliente sale de la cartera de su vendedor actual y pasa a esta."
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton
            variante="primario"
            disabled={!cliente}
            onClick={() => {
              if (!cliente) return;
              enviar({ tipo: "cartera/mover", cliente: cliente.id, vendedor: fila.vendedor.nombre });
              toast(`${cliente.nombre} pasó a ${fila.vendedor.nombre}`, { description: `Salió de la cartera de ${cliente.vendedor}.` });
              alCambiar(false);
            }}
          >
            {cliente ? `Asignar ${cliente.nombre}` : "Asignar cliente"}
          </Boton>
        </>
      }
    >
      <label className="relative block">
        <span className="sr-only">Buscar cliente</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-texto-3" />
        <Campo value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, código, RNC, ciudad o vendedor actual" className="pl-10" />
      </label>
      {candidatos.length ? (
        <ul role="listbox" aria-label="Clientes de otras carteras" className="mt-3 max-h-[320px] divide-y divide-linea-suave overflow-y-auto rounded-md border border-linea">
          {candidatos.map((c) => {
            const activo = c.id === elegido;
            return (
              <li key={c.id} role="option" aria-selected={activo}>
                <button
                  type="button"
                  onClick={() => setElegido(c.id)}
                  className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", activo ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]")}
                >
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2", activo ? "border-tinta" : "border-[#A8A8A8]")}>
                    {activo && <span className="h-2.5 w-2.5 rounded-full bg-tinta" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{c.razon_social}</span>
                    <span className="block text-sm text-texto-3">
                      {c.codigo} · {c.ciudad}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm text-texto-2">
                    <span className="block text-xs text-texto-3">Hoy con</span>
                    {c.vendedor}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">
          {q ? "Ningún cliente de otra cartera coincide con la búsqueda." : "Todos los clientes ya están en esta cartera."}
        </p>
      )}
    </Dialogo>
  );
}

function destinosDe(vendedores: Vendedor[], codigo: string) {
  const otros = vendedores.filter((v) => v.activo && v.codigo !== codigo);
  return [...otros.filter((v) => v.codigo === VENDEDOR_DE_PLANTA), ...otros.filter((v) => v.codigo !== VENDEDOR_DE_PLANTA)];
}

function SelectorDestino({ id, vendedores, valor, alCambiar }: { id: string; vendedores: Vendedor[]; valor: string; alCambiar: (v: string) => void }) {
  return (
    <Selector id={id} value={valor} onChange={(e) => alCambiar(e.target.value)}>
      {vendedores.map((v) => (
        <option key={v.codigo} value={v.nombre}>
          {v.nombre} · {v.ruta}
        </option>
      ))}
    </Selector>
  );
}

function DialogoQuitar({ fila, cliente, alCerrar }: { fila: ResumenVendedor; cliente: Cliente | null; alCerrar: () => void }) {
  const { estado, enviar } = useDemo();
  const destinos = destinosDe(estado.vendedores, fila.vendedor.codigo);
  const [destino, setDestino] = useState("");
  const ultimo = useRef<Cliente | null>(null);
  if (cliente) ultimo.current = cliente;
  const mostrado = cliente ?? ultimo.current;
  useEffect(() => {
    if (cliente) setDestino(destinosDe(estado.vendedores, fila.vendedor.codigo)[0]?.nombre ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente?.id]);

  return (
    <Dialogo
      abierto={Boolean(cliente)}
      alCambiar={(v) => !v && alCerrar()}
      ancho="sm"
      titulo={`Quitar a ${mostrado?.nombre ?? ""} de la cartera`}
      descripcion={`Un cliente siempre tiene vendedor. Elige a quién pasa al salir de la cartera de ${fila.vendedor.nombre}.`}
      pie={
        <>
          <Boton onClick={alCerrar}>Cancelar</Boton>
          <Boton
            variante="primario"
            disabled={!destino}
            onClick={() => {
              if (!cliente || !destino) return;
              enviar({ tipo: "cartera/mover", cliente: cliente.id, vendedor: destino });
              toast(`${cliente.nombre} pasó a ${destino}`, { description: `Salió de la cartera de ${fila.vendedor.nombre}.` });
              alCerrar();
            }}
          >
            Quitar y reasignar
          </Boton>
        </>
      }
    >
      <Etiqueta htmlFor="quitar-destino">Pasa a</Etiqueta>
      <SelectorDestino id="quitar-destino" vendedores={destinos} valor={destino} alCambiar={setDestino} />
    </Dialogo>
  );
}

function DialogoBaja({ fila, abierto, alCambiar }: { fila: ResumenVendedor; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { estado, enviar } = useDemo();
  const { vendedor, cartera } = fila;
  const destinos = destinosDe(estado.vendedores, vendedor.codigo);
  const [destino, setDestino] = useState("");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (abierto) setDestino(destinosDe(estado.vendedores, vendedor.codigo)[0]?.nombre ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);
  const conCartera = cartera.length > 0;

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Dar de baja a ${vendedor.nombre}`}
      descripcion="Sale de la lista activa, del mapa y de los selectores de vendedor. Su historial de pedidos se conserva y se puede reactivar."
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton
            variante="rojo"
            disabled={conCartera && !destino}
            cargando={guardando}
            onClick={async () => {
              setGuardando(true);
              await esperar(500);
              enviar({ tipo: "vendedor/baja", codigo: vendedor.codigo, pasar_a: destino });
              setGuardando(false);
              alCambiar(false);
              toast(`${vendedor.nombre} quedó de baja`, {
                description: !conCartera ? "No tenía clientes en cartera." : cartera.length === 1 ? `Su cliente pasó a ${destino}.` : `Sus ${cartera.length} clientes pasaron a ${destino}.`,
              });
            }}
          >
            {conCartera ? "Reasignar y dar de baja" : "Dar de baja"}
          </Boton>
        </>
      }
    >
      {conCartera ? (
        <>
          <p className="rounded-[3px] bg-rojo-suave px-3 py-2.5 text-sm text-rojo-oscuro">
            <strong>
              Todavía tiene {cartera.length} cliente{cartera.length === 1 ? "" : "s"} en cartera.
            </strong>{" "}
            No se puede dar de baja sin reasignarlos.
          </p>
          <ul className="mt-3 divide-y divide-linea-suave rounded-md border border-linea">
            {cartera.map((c) => (
              <li key={c.id} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                <span className="font-semibold">{c.nombre}</span>
                <span className="text-sm text-texto-3">
                  {c.codigo} · {c.ciudad}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Etiqueta htmlFor="baja-destino">Pasan a</Etiqueta>
            <SelectorDestino id="baja-destino" vendedores={destinos} valor={destino} alCambiar={setDestino} />
          </div>
        </>
      ) : (
        <p className="text-base text-texto-2">No tiene clientes en cartera, así que no hay nada que reasignar.</p>
      )}
    </Dialogo>
  );
}

function Contenido({ fila, alSalir }: { fila: ResumenVendedor; alSalir: () => void }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const { vendedor, cartera, tomados } = fila;
  const p = vendedor.activo ? vendedor.posicion : null;
  const [asignar, setAsignar] = useState(false);
  const [quitar, setQuitar] = useState<Cliente | null>(null);
  const gestiona = gestionaVendedores(estado.cuenta.rol) && vendedor.activo;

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
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">
              Cartera de clientes <span className="cifra font-normal text-texto-3">({cartera.length})</span>
            </h3>
            {gestiona && (
              <Boton variante="primario" tamano="sm" onClick={() => setAsignar(true)}>
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Asignar cliente
              </Boton>
            )}
          </div>
          {cartera.length ? (
            <Tabla minimo={gestiona ? 700 : 600}>
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Tipo</Th>
                  <Th alinear="der">Límite</Th>
                  <Th>Pide sin vendedor</Th>
                  <Th>Estado</Th>
                  {gestiona && (
                    <Th className="w-24">
                      <span className="sr-only">Acción</span>
                    </Th>
                  )}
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
                      {esContado(c) ? "Contado" : cifra(c.limite)}
                    </Td>
                    <Td className="whitespace-nowrap">{c.pide_sin_vendedor ? "Sí" : "Solo con vendedor"}</Td>
                    <Td>
                      <EstadoCliente cliente={c} />
                    </Td>
                    {gestiona && (
                      <Td>
                        <Boton tamano="sm" variante="peligro" onClick={(e) => (e.stopPropagation(), setQuitar(c))}>
                          Quitar
                        </Boton>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Tabla>
          ) : (
            <p className="rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">
              {vendedor.activo ? "Sin clientes en cartera." : "Sin clientes: su cartera se reasignó al darlo de baja."}
            </p>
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
        <DatosTarjeta fila={fila} />
        <Tarjeta className="p-5">
          <h3 className="titular text-xl">Jornada de hoy</h3>
          <div className="mt-3">
            <Fila etiqueta="Visitas">{!vendedor.activo ? "De baja" : vendedor.visitas_previstas ? `${vendedor.visitas_hechas} de ${vendedor.visitas_previstas}` : "En mostrador"}</Fila>
            <Fila etiqueta="Última posición">{p ? hora(p.hora) : "Sin posición"}</Fila>
            {p && <Fila etiqueta="Visita">{p.visita}</Fila>}
            <Fila etiqueta="Teléfono">{telefono(vendedor.telefono)}</Fila>
          </div>
          <p className="mt-3 text-xs text-texto-3">Visitas y posición de ejemplo: en producción vienen del teléfono del vendedor.</p>
        </Tarjeta>
      </div>
      <DialogoAsignar fila={fila} abierto={asignar} alCambiar={setAsignar} />
      <DialogoQuitar fila={fila} cliente={quitar} alCerrar={() => setQuitar(null)} />
    </div>
  );
}

export function PanelVendedor({ fila, alCerrar }: { fila: ResumenVendedor | null; alCerrar: () => void }) {
  const { estado, enviar } = useDemo();
  const [baja, setBaja] = useState(false);
  const ultimo = useRef<ResumenVendedor | null>(null);
  if (fila) ultimo.current = fila;
  const mostrado = fila ?? ultimo.current;
  const gestiona = gestionaVendedores(estado.cuenta.rol);
  const dePlanta = mostrado?.vendedor.codigo === VENDEDOR_DE_PLANTA;

  return (
    <PanelLateral
      abierto={Boolean(fila)}
      alCambiar={(v) => !v && alCerrar()}
      titulo={mostrado?.vendedor.nombre ?? "Vendedor"}
      descripcion={mostrado ? `Vendedor ${mostrado.vendedor.codigo} · ${mostrado.vendedor.ruta} · ${telefono(mostrado.vendedor.telefono)}` : undefined}
      acciones={
        mostrado && (
          <div className="flex items-center gap-2">
            {mostrado.porAprobar > 0 && (
              <span className="hidden sm:inline-flex">
                <Insignia tono="aviso">
                  {mostrado.porAprobar} descuento{mostrado.porAprobar === 1 ? "" : "s"} por aprobar
                </Insignia>
              </span>
            )}
            {!mostrado.vendedor.activo && <Insignia tono="neutro">De baja</Insignia>}
            {gestiona &&
              !dePlanta &&
              (mostrado.vendedor.activo ? (
                <Boton tamano="sm" variante="peligro" onClick={() => setBaja(true)}>
                  Dar de baja
                </Boton>
              ) : (
                <Boton
                  tamano="sm"
                  variante="primario"
                  onClick={() => {
                    enviar({ tipo: "vendedor/reactivar", codigo: mostrado.vendedor.codigo });
                    toast(`${mostrado.vendedor.nombre} reactivado`, { description: "Vuelve a la lista activa y a los selectores de vendedor, sin clientes en cartera." });
                  }}
                >
                  Reactivar
                </Boton>
              ))}
          </div>
        )
      }
    >
      {mostrado ? (
        <>
          <Contenido key={mostrado.vendedor.codigo} fila={mostrado} alSalir={alCerrar} />
          <DialogoBaja fila={mostrado} abierto={baja} alCambiar={setBaja} />
        </>
      ) : (
        <EstadoVacio icono="nav-vendedor" titulo="No encontramos ese vendedor" />
      )}
    </PanelLateral>
  );
}
