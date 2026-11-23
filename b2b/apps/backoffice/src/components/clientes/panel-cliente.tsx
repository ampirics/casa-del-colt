"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/avisos";
import { PanelLateral, Dialogo } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { EstadoVacio, NumeroAnimado, Tabla, Tarjeta, Td, Th } from "@/components/ui/datos";
import { Campo, ContenidoPestana, Etiqueta, Interruptor, Pestanas, Selector } from "@/components/ui/controles";
import { usePaneles } from "@/components/shell/paneles";
import { EstadoPedidoInsignia, CANALES } from "@/components/pedidos/estado";
import { useDemo, creditoDe } from "@/datos/demo";
import { LISTAS, TIPOS, VENDEDORES } from "@/datos/semilla";
import type { Cliente } from "@/lib/mayoreo";
import { cifra, cuando, diasEntre, fechaAIso, fechaCorta, rd } from "@/lib/formato";
import { cn, esperar, iniciales } from "@/lib/utils";

type Pestana = "resumen" | "pedidos" | "facturas" | "usuarios" | "lista";

export function EstadoCliente({ cliente }: { cliente: Cliente }) {
  if (cliente.estado === "pendiente") return <Insignia tono="aviso">Pendiente</Insignia>;
  if (cliente.bloqueada) return <Insignia tono="alerta">Bloqueado</Insignia>;
  return <Insignia tono="exito">Activo</Insignia>;
}

function Kpi({ etiqueta, valor, alerta }: { etiqueta: string; valor: number; alerta?: boolean }) {
  return (
    <div className={cn("rounded-md border px-4 py-3.5", alerta ? "border-rojo-borde bg-rojo-suave" : "border-linea bg-white")}>
      <div className={cn("text-sm", alerta ? "text-rojo-oscuro" : "text-texto-3")}>{etiqueta}</div>
      <div className={cn("mt-1.5 flex items-baseline gap-1 whitespace-nowrap", alerta && "text-rojo-oscuro")}>
        <span className="text-sm font-bold">RD$</span>
        <NumeroAnimado valor={valor} formato={(n) => cifra(Math.round(n))} className="cifra text-2xl font-extrabold leading-none" />
      </div>
    </div>
  );
}

function DialogoEditar({ cliente, abierto, alCambiar }: { cliente: Cliente; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { enviar } = useDemo();
  const [datos, setDatos] = useState({ tipo: cliente.tipo, lista: cliente.lista, vendedor: cliente.vendedor, limite: String(cliente.limite) });
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (abierto) setDatos({ tipo: cliente.tipo, lista: cliente.lista, vendedor: cliente.vendedor, limite: String(cliente.limite) });
  }, [abierto, cliente]);
  const limite = Number(datos.limite.replace(/[^\d]/g, ""));
  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Editar ${cliente.nombre}`}
      descripcion="Los cambios se escriben en el socio de negocio de SAP."
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton
            variante="primario"
            cargando={guardando}
            onClick={async () => {
              setGuardando(true);
              await esperar(600);
              enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { tipo: datos.tipo, lista: datos.lista, vendedor: datos.vendedor, limite } });
              setGuardando(false);
              alCambiar(false);
              toast(`${cliente.nombre} actualizado`, { description: "SAP ya tiene el nuevo límite, lista y vendedor." });
            }}
          >
            Guardar en SAP
          </Boton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor="ed-tipo">Tipo de cliente</Etiqueta>
          <Selector id="ed-tipo" value={datos.tipo} onChange={(e) => setDatos({ ...datos, tipo: e.target.value as Cliente["tipo"] })}>
            {TIPOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="ed-lista">Lista de precios</Etiqueta>
          <Selector id="ed-lista" value={datos.lista} onChange={(e) => setDatos({ ...datos, lista: e.target.value })}>
            {LISTAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="ed-vendedor">Vendedor asignado</Etiqueta>
          <Selector id="ed-vendedor" value={datos.vendedor} onChange={(e) => setDatos({ ...datos, vendedor: e.target.value })}>
            {VENDEDORES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="ed-limite">Límite de crédito (RD$)</Etiqueta>
          <Campo id="ed-limite" inputMode="numeric" className="cifra" value={datos.limite} onChange={(e) => setDatos({ ...datos, limite: e.target.value })} />
        </div>
      </div>
    </Dialogo>
  );
}

function Interruptores({ cliente }: { cliente: Cliente }) {
  const { estado, enviar } = useDemo();
  const regla = estado.reglas.find((r) => r.clave === "bloqueo_por_atraso");
  return (
    <Tarjeta className="divide-y divide-linea-suave px-5">
      <div className="flex items-start gap-4 py-4">
        <div className="min-w-0 flex-1">
          <div className="font-bold">En lista blanca del piloto</div>
          <p className="mt-1 text-sm text-texto-2">Puede pedir por app, web y WhatsApp aunque el piloto esté restringido.</p>
          <p className="mt-1 text-xs text-texto-3">Por defecto: desactivado</p>
        </div>
        <Interruptor
          etiqueta="En lista blanca del piloto"
          activo={cliente.lista_blanca}
          alCambiar={(v) => {
            enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { lista_blanca: v, piloto: v || cliente.piloto } });
            toast(v ? `${cliente.nombre} entró a la lista blanca` : `${cliente.nombre} salió de la lista blanca`);
          }}
        />
      </div>
      <div className="flex items-start gap-4 py-4">
        <div className="min-w-0 flex-1">
          <div className="font-bold">Bloqueo automático por atraso</div>
          <p className="mt-1 text-sm text-texto-2">Se bloquea si tiene facturas con más de {regla?.dias ?? 60} días.</p>
          <p className="mt-1 text-xs text-texto-3">Por defecto: activado</p>
        </div>
        <Interruptor
          etiqueta="Bloqueo automático por atraso"
          activo={cliente.bloqueo_automatico}
          alCambiar={(v) => {
            enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { bloqueo_automatico: v } });
            toast(v ? "Bloqueo automático activado" : "Bloqueo automático desactivado", {
              description: v ? undefined : `${cliente.nombre} puede pedir a crédito aunque tenga atraso.`,
            });
          }}
        />
      </div>
      <div className="flex items-start gap-4 py-4">
        <div className="min-w-0 flex-1">
          <div className="font-bold">Puede pedir sin vendedor</div>
          <p className="mt-1 text-sm text-texto-2">
            La tienda hace sus propios pedidos por app, web y WhatsApp. Apagado, solo {cliente.vendedor} le toma pedidos desde el modo vendedor.
          </p>
          <p className="mt-1 text-xs text-texto-3">Por defecto: activado</p>
        </div>
        <Interruptor
          etiqueta="Puede pedir sin vendedor"
          activo={cliente.pide_sin_vendedor}
          alCambiar={(v) => {
            enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { pide_sin_vendedor: v } });
            toast(v ? `${cliente.nombre} puede pedir sin vendedor` : `${cliente.nombre} pide solo con su vendedor`, {
              description: v ? undefined : `Los pedidos los toma ${cliente.vendedor}.`,
            });
          }}
        />
      </div>
    </Tarjeta>
  );
}

function Contenido({ cliente }: { cliente: Cliente }) {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const pedidos = estado.pedidos.filter((p) => p.tienda_id === cliente.id);
  const credito = creditoDe(cliente, estado.ahora, estado.reglas);

  const filaPedido = (p: (typeof pedidos)[number]) => (
    <tr key={p.id} onClick={() => abrir("pedido", p.id)} className="cursor-pointer transition-colors hover:bg-[#FAFAFA]">
      <Td className="font-medium">{p.id}</Td>
      <Td>{cuando(p.recibido, estado.ahora)}</Td>
      <Td>{CANALES[p.canal]}</Td>
      <Td alinear="der" className="cifra font-bold">
        {cifra(p.total)}
      </Td>
      <Td>
        <EstadoPedidoInsignia pedido={p} />
      </Td>
    </tr>
  );

  const tablaFacturas = (
    <Tabla minimo={520}>
      <thead>
        <tr>
          <Th>Factura</Th>
          <Th>Vence</Th>
          <Th alinear="der">Días</Th>
          <Th alinear="der">Saldo</Th>
          <Th />
        </tr>
      </thead>
      <tbody>
        {cliente.facturas.map((f) => {
          const dias = diasEntre(fechaAIso(f.fecha), estado.ahora);
          const vencida = f.estado === "vencida";
          const falta = credito.proximoBloqueo?.factura.numero === f.numero;
          return (
            <tr key={f.numero}>
              <Td className="font-medium">{f.numero}</Td>
              <Td>{fechaCorta(fechaAIso(f.vence))}</Td>
              <Td alinear="der" className="cifra">
                {dias}
              </Td>
              <Td alinear="der" className={cn("cifra font-bold", vencida && "text-rojo-oscuro")}>
                {cifra(f.saldo)}
              </Td>
              <Td className="text-sm font-semibold text-rojo-oscuro">
                {dias > credito.diasBloqueo ? "Bloquea el crédito" : falta ? `Bloqueo en ${credito.proximoBloqueo!.faltan} días` : vencida ? "Vencida" : ""}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Tabla>
  );

  return (
    <Pestanas
      valor={pestana}
      alCambiar={setPestana}
      claseLista="sticky top-0 z-10 bg-white px-4 md:px-6"
      pestanas={[
        { valor: "resumen", texto: "Resumen" },
        { valor: "pedidos", texto: "Pedidos", cuenta: pedidos.length },
        { valor: "facturas", texto: "Facturas", cuenta: cliente.facturas.length },
        { valor: "usuarios", texto: "Usuarios", cuenta: cliente.usuarios.length },
        { valor: "lista", texto: "Lista blanca" },
      ]}
    >
      <div className="p-4 md:p-6">
        <ContenidoPestana value="resumen" className="entrar grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi etiqueta="Límite" valor={credito.limite} />
              <Kpi etiqueta="Saldo" valor={credito.usado} />
              <Kpi etiqueta="Disponible" valor={credito.disponible} />
              <Kpi etiqueta="Vencido" valor={credito.vencido} alerta={credito.vencido > 0} />
            </div>
            <section>
              <h3 className="mb-3 text-lg font-bold">Últimos pedidos</h3>
              {pedidos.length ? (
                <Tabla minimo={560}>
                  <thead>
                    <tr>
                      <Th>Pedido</Th>
                      <Th>Fecha</Th>
                      <Th>Canal</Th>
                      <Th alinear="der">Total</Th>
                      <Th>Estado</Th>
                    </tr>
                  </thead>
                  <tbody>{pedidos.slice(0, 5).map(filaPedido)}</tbody>
                </Tabla>
              ) : (
                <p className="rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">Todavía no ha pedido por la plataforma.</p>
              )}
            </section>
            <section>
              <h3 className="mb-3 text-lg font-bold">Facturas abiertas</h3>
              {cliente.facturas.length ? tablaFacturas : <p className="rounded-md border border-dashed border-linea-fuerte px-4 py-6 text-center text-texto-2">Sin facturas abiertas.</p>}
            </section>
          </div>
          <div className="space-y-5">
            <div className="rounded-md bg-black p-5 text-white">
              <div className="text-sm text-white/70">Vendedor asignado</div>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rojo-fuerte font-bold">{iniciales(cliente.vendedor)}</span>
                <div>
                  <div className="titular text-xl">{cliente.vendedor}</div>
                  {cliente.ruta_vendedor && <div className="text-sm text-white/70">{cliente.ruta_vendedor}</div>}
                </div>
              </div>
              <div className="mt-4 text-sm text-white/80">
                Comisión: {estado.reglas.find((r) => r.clave === "comision")?.valor === "planta" ? "vendedor de planta" : "vendedor asignado"}
              </div>
            </div>
            <Tarjeta className="p-5">
              <h3 className="titular text-xl">Usuarios de la tienda</h3>
              <ul className="mt-3 space-y-3">
                {cliente.usuarios.map((u) => (
                  <li key={u.nombre} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lienzo text-xs font-bold">{iniciales(u.nombre)}</span>
                    <div>
                      <div className="font-semibold leading-tight">{u.nombre}</div>
                      <div className="text-sm text-texto-3">
                        {u.rol} · {u.telefono}
                      </div>
                    </div>
                  </li>
                ))}
                {!cliente.usuarios.length && <li className="text-sm text-texto-2">Sin usuarios en la plataforma.</li>}
              </ul>
            </Tarjeta>
            <Interruptores cliente={cliente} />
          </div>
        </ContenidoPestana>

        <ContenidoPestana value="pedidos" className="entrar">
          {pedidos.length ? (
            <Tabla minimo={560}>
              <thead>
                <tr>
                  <Th>Pedido</Th>
                  <Th>Fecha</Th>
                  <Th>Canal</Th>
                  <Th alinear="der">Total</Th>
                  <Th>Estado</Th>
                </tr>
              </thead>
              <tbody>{pedidos.map(filaPedido)}</tbody>
            </Tabla>
          ) : (
            <EstadoVacio icono="nav-pedidos" titulo="Sin pedidos por la plataforma" texto="Cuando la tienda pida por app, web o WhatsApp, sus pedidos aparecen aquí." />
          )}
        </ContenidoPestana>

        <ContenidoPestana value="facturas" className="entrar">
          {cliente.facturas.length ? tablaFacturas : <EstadoVacio icono="nav-facturas" titulo="Sin facturas abiertas" texto="Todo lo facturado está pagado." />}
        </ContenidoPestana>

        <ContenidoPestana value="usuarios" className="entrar">
          <Tabla minimo={520}>
            <thead>
              <tr>
                <Th>Usuario</Th>
                <Th>Rol</Th>
                <Th>Teléfono</Th>
                <Th>Correo</Th>
              </tr>
            </thead>
            <tbody>
              {cliente.usuarios.map((u) => (
                <tr key={u.nombre}>
                  <Td className="font-semibold">{u.nombre}</Td>
                  <Td>{u.rol}</Td>
                  <Td className="cifra">{u.telefono}</Td>
                  <Td className="text-texto-2">{u.correo || "Sin correo"}</Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </ContenidoPestana>

        <ContenidoPestana value="lista" className="entrar max-w-[640px]">
          <Interruptores cliente={cliente} />
        </ContenidoPestana>
      </div>
    </Pestanas>
  );
}

export function PanelCliente() {
  const { cliente: id, cerrar } = usePaneles();
  const { estado } = useDemo();
  const [editar, setEditar] = useState(false);
  const cliente = id ? estado.clientes.find((c) => c.id === id) ?? null : null;
  const ultimo = useRef<Cliente | null>(null);
  if (cliente) ultimo.current = cliente;
  const mostrado = cliente ?? ultimo.current;

  return (
    <PanelLateral
      abierto={Boolean(id)}
      alCambiar={(v) => !v && cerrar("cliente")}
      titulo={mostrado?.razon_social ?? "Cliente"}
      descripcion={mostrado ? `${mostrado.codigo} · RNC ${mostrado.rnc} · ${mostrado.direccion}, ${mostrado.ciudad}` : undefined}
      acciones={
        mostrado && (
          <div className="hidden items-center gap-2 sm:flex">
            {mostrado.piloto && <span className="titular rounded-[2px] bg-black px-2.5 py-1 text-xs tracking-[0.08em] text-white">PILOTO</span>}
            <EstadoCliente cliente={mostrado} />
            <Boton tamano="sm" onClick={() => setEditar(true)}>
              Editar
            </Boton>
          </div>
        )
      }
    >
      {mostrado ? (
        <>
          <Contenido key={mostrado.id} cliente={mostrado} />
          <DialogoEditar cliente={mostrado} abierto={editar} alCambiar={setEditar} />
        </>
      ) : (
        <EstadoVacio icono="nav-cuenta" titulo="No encontramos ese cliente" />
      )}
    </PanelLateral>
  );
}
