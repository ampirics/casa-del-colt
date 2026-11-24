"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "@/lib/avisos";
import { PanelLateral, Dialogo } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { Insignia } from "@/components/ui/insignia";
import { BarraUso, Dato, EstadoVacio, NumeroAnimado, Tabla, Tarjeta, Td, Th } from "@/components/ui/datos";
import { Campo, ContenidoPestana, Etiqueta, Interruptor, OpcionesTarjeta, Pestanas, Selector } from "@/components/ui/controles";
import { usePaneles } from "@/components/shell/paneles";
import { EstadoPedidoInsignia, CANALES } from "@/components/pedidos/estado";
import { correoValido, DialogoCliente, formatoTelefono, PRECIOS_CLIENTE, soloDigitos } from "./formulario-cliente";
import { useDemo, creditoDe, vePrecios, TEXTO_CONTADO } from "@/datos/demo";
import type { Cliente, PreciosCliente, UsuarioTienda } from "@/lib/mayoreo";
import { cifra, cuando, diasEntre, fechaAIso, fechaCorta, porcentaje, rd } from "@/lib/formato";
import { cn, esperar, iniciales } from "@/lib/utils";

type Pestana = "resumen" | "pedidos" | "facturas" | "usuarios" | "reglas";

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

function DialogoUsuario({ cliente, abierto, alCambiar }: { cliente: Cliente; abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { enviar } = useDemo();
  const vacio = { nombre: "", correo: "", telefono: "", rol: "Comprador" as UsuarioTienda["rol"] };
  const [d, setD] = useState(vacio);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (abierto) setD({ nombre: "", correo: "", telefono: "", rol: "Comprador" });
  }, [abierto]);
  const telefono = soloDigitos(d.telefono);
  const repetido = cliente.usuarios.some((u) => u.correo && u.correo.toLowerCase() === d.correo.trim().toLowerCase());
  const errorCorreo = d.correo.trim() && !correoValido(d.correo) ? "Ese correo no es válido." : repetido ? "Ya hay un usuario con ese correo en esta tienda." : null;
  const errorTelefono = d.telefono.trim() && telefono.length !== 10 ? "El teléfono tiene 10 dígitos." : null;
  const listo = d.nombre.trim().length > 2 && correoValido(d.correo) && !repetido && telefono.length === 10;

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo="Agregar usuario"
      descripcion={`Entra a la app y al portal como parte de ${cliente.nombre}. Recibe un correo para crear su clave.`}
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton
            variante="primario"
            disabled={!listo}
            cargando={guardando}
            onClick={async () => {
              setGuardando(true);
              await esperar(500);
              const usuario: UsuarioTienda = { nombre: d.nombre.trim(), correo: d.correo.trim(), telefono: formatoTelefono(d.telefono), rol: d.rol };
              enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { usuarios: [...cliente.usuarios, usuario] } });
              setGuardando(false);
              alCambiar(false);
              toast(`${usuario.nombre} agregado a ${cliente.nombre}`, { description: usuario.rol === "Dueño" ? "Dueño: pide y paga." : "Comprador: solo pide." });
            }}
          >
            Agregar usuario
          </Boton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Etiqueta htmlFor="ut-nombre">Nombre</Etiqueta>
          <Campo id="ut-nombre" value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} placeholder="Nombre y apellido" />
        </div>
        <div>
          <Etiqueta htmlFor="ut-correo">Correo</Etiqueta>
          <Campo id="ut-correo" type="email" value={d.correo} onChange={(e) => setD({ ...d, correo: e.target.value })} placeholder="nombre@tienda.com" aria-invalid={Boolean(errorCorreo)} />
          {errorCorreo && <p className="mt-1.5 text-sm text-rojo-oscuro">{errorCorreo}</p>}
        </div>
        <div>
          <Etiqueta htmlFor="ut-telefono">Teléfono</Etiqueta>
          <Campo id="ut-telefono" inputMode="tel" className="cifra" value={d.telefono} onChange={(e) => setD({ ...d, telefono: e.target.value })} placeholder="809-555-0000" aria-invalid={Boolean(errorTelefono)} />
          {errorTelefono && <p className="mt-1.5 text-sm text-rojo-oscuro">{errorTelefono}</p>}
        </div>
      </div>
      <div className="mt-5">
        <div className="etiqueta-tabla mb-2">Rol en la tienda</div>
        <OpcionesTarjeta
          etiqueta="Rol en la tienda"
          className="sm:grid-cols-2"
          valor={d.rol}
          alCambiar={(rol) => setD({ ...d, rol })}
          opciones={[
            { valor: "Dueño", texto: "Dueño", detalle: "Pide y paga" },
            { valor: "Comprador", texto: "Comprador", detalle: "Solo pide" },
          ]}
        />
      </div>
    </Dialogo>
  );
}

function alcanceRol(rol: UsuarioTienda["rol"]) {
  return rol === "Dueño" ? "Pide y paga" : "Solo pide";
}

function UsuariosTienda({ cliente }: { cliente: Cliente }) {
  const { enviar } = useDemo();
  const [agregar, setAgregar] = useState(false);
  const [quitar, setQuitar] = useState<UsuarioTienda | null>(null);
  const ultimo = useRef<UsuarioTienda | null>(null);
  if (quitar) ultimo.current = quitar;
  const porQuitar = quitar ?? ultimo.current;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-texto-2">Dueño: pide y paga. Comprador: solo pide.</p>
        <Boton variante="primario" tamano="sm" onClick={() => setAgregar(true)}>
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Agregar usuario
        </Boton>
      </div>
      {cliente.usuarios.length ? (
        <Tabla minimo={640}>
          <thead>
            <tr>
              <Th>Usuario</Th>
              <Th>Rol</Th>
              <Th>Teléfono</Th>
              <Th>Correo</Th>
              <Th className="w-24">
                <span className="sr-only">Acción</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {cliente.usuarios.map((u, i) => (
              <tr key={`${u.nombre}-${i}`}>
                <Td className="font-semibold">{u.nombre}</Td>
                <Td>
                  <div>{u.rol}</div>
                  <div className="text-sm text-texto-3">{alcanceRol(u.rol)}</div>
                </Td>
                <Td className="cifra whitespace-nowrap">{u.telefono || "Sin teléfono"}</Td>
                <Td className="text-texto-2">{u.correo || "Sin correo"}</Td>
                <Td>
                  <Boton tamano="sm" variante="peligro" onClick={() => setQuitar(u)}>
                    Quitar
                  </Boton>
                </Td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      ) : (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio icono="nav-cuenta" titulo="Sin usuarios en la plataforma" texto="Agrega al dueño o a un comprador para que la tienda pueda entrar a la app y al portal." />
        </div>
      )}
      <DialogoUsuario cliente={cliente} abierto={agregar} alCambiar={setAgregar} />
      <Dialogo
        abierto={Boolean(quitar)}
        alCambiar={(v) => !v && setQuitar(null)}
        ancho="sm"
        titulo={`Quitar a ${porQuitar?.nombre ?? ""}`}
        descripcion={`Deja de entrar a la app y al portal como parte de ${cliente.nombre}. Sus pedidos anteriores no cambian.`}
        pie={
          <>
            <Boton onClick={() => setQuitar(null)}>Cancelar</Boton>
            <Boton
              variante="rojo"
              onClick={() => {
                if (!quitar) return;
                enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { usuarios: cliente.usuarios.filter((u) => u !== quitar) } });
                toast(`${quitar.nombre} ya no es usuario de ${cliente.nombre}`);
                setQuitar(null);
              }}
            >
              Quitar usuario
            </Boton>
          </>
        }
      />
    </>
  );
}

function Interruptores({ cliente }: { cliente: Cliente }) {
  const { estado, enviar } = useDemo();
  const regla = estado.reglas.find((r) => r.clave === "bloqueo_por_atraso");
  const general = estado.reglas.find((r) => r.clave === "precios_visibles");
  const ve = vePrecios(cliente, estado.reglas);
  return (
    <Tarjeta className="divide-y divide-linea-suave px-5">
      <div className="py-4">
        <label htmlFor={`precios-${cliente.id}`} className="block font-bold">
          Precios en la app y el portal
        </label>
        <p className="mt-1 text-sm text-texto-2">
          La regla general está en «{general ? general.etiquetas[general.valor] : "Solo clientes registrados"}». Con ella o con su propio valor, esta tienda{" "}
          <strong className={ve ? "text-tinta" : "text-rojo-oscuro"}>{ve ? "ve los precios" : "no ve precios"}</strong>.
        </p>
        <Selector
          id={`precios-${cliente.id}`}
          className="mt-3"
          value={cliente.precios}
          onChange={(e) => {
            const precios = e.target.value as PreciosCliente;
            enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: { precios } });
            toast(`Precios de ${cliente.nombre}: ${PRECIOS_CLIENTE.find((o) => o.valor === precios)?.texto.toLowerCase()}`);
          }}
        >
          {PRECIOS_CLIENTE.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </Selector>
        <p className="mt-1.5 text-xs text-texto-3">Por defecto: usa la regla general</p>
      </div>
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

function Contenido({ cliente, alEditar }: { cliente: Cliente; alEditar: () => void }) {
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
        { valor: "reglas", texto: "Reglas" },
      ]}
    >
      <div className="p-4 md:p-6">
        <ContenidoPestana value="resumen" className="entrar grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi etiqueta="Debe" valor={credito.usado} />
                <Kpi etiqueta={credito.vencido > 0 ? `Vencido · ${credito.vencidas} factura${credito.vencidas === 1 ? "" : "s"}` : "Vencido"} valor={credito.vencido} alerta={credito.vencido > 0} />
                {credito.contado ? (
                  <div className="col-span-2 rounded-md border border-linea bg-white px-4 py-3.5">
                    <div className="text-sm text-texto-3">Tipo de pago</div>
                    <div className="mt-1.5 text-lg font-extrabold leading-tight">{TEXTO_CONTADO}</div>
                    <div className="mt-1 text-sm text-texto-2">Sin límite ni plazo de crédito.</div>
                  </div>
                ) : (
                  <>
                    <Kpi etiqueta="Crédito disponible" valor={credito.disponible} />
                    <Kpi etiqueta={`Límite · ${cliente.plazo_dias} días`} valor={credito.limite} />
                  </>
                )}
              </div>
              {!credito.contado && (
                <div className="mt-3 rounded-md border border-linea bg-white px-4 py-3.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-texto-3">Uso del límite</span>
                    <span className={cn("cifra font-bold", credito.usado > credito.limite && "text-rojo-oscuro")}>{porcentaje(credito.limite > 0 ? (credito.usado / credito.limite) * 100 : 0)}</span>
                  </div>
                  <BarraUso usado={credito.usado} limite={credito.limite} className="mt-2" />
                </div>
              )}
              {credito.vencido > 0 && (
                <p className="mt-3 rounded-[3px] bg-rojo-suave px-3 py-2.5 text-sm text-rojo-oscuro">
                  <strong>Debe {rd(credito.vencido)} vencidos</strong> en {credito.vencidas} factura{credito.vencidas === 1 ? "" : "s"}
                  {cliente.bloqueada ? ". Está bloqueado por atraso: no entra pedidos a crédito hasta que pague." : "."}
                </p>
              )}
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
              <h3 className="titular text-xl">Datos del cliente</h3>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <Dato etiqueta="Nombre comercial" className="col-span-2">{cliente.nombre}</Dato>
                <Dato etiqueta="Razón social" className="col-span-2">{cliente.razon_social}</Dato>
                <Dato etiqueta="RNC">{cliente.rnc}</Dato>
                <Dato etiqueta="Código SAP">{cliente.codigo}</Dato>
                <Dato etiqueta="Dirección" className="col-span-2">
                  {[cliente.direccion, cliente.ciudad].filter(Boolean).join(", ")}
                </Dato>
                <Dato etiqueta="Contacto">{cliente.contacto || "Sin registrar"}</Dato>
                <Dato etiqueta="Teléfono">{cliente.telefono || "Sin registrar"}</Dato>
                <Dato etiqueta="Correo" className="col-span-2">
                  <span className="break-all">{cliente.correo || "Sin registrar"}</span>
                </Dato>
                <Dato etiqueta="Tipo">{cliente.tipo}</Dato>
                <Dato etiqueta="Lista de precios">{cliente.lista}</Dato>
                <Dato etiqueta="Tipo de pago" className="col-span-2">
                  {credito.contado ? TEXTO_CONTADO : `Crédito · ${rd(cliente.limite)} a ${cliente.plazo_dias} días`}
                </Dato>
              </div>
              <Boton ancho="completo" className="mt-4" onClick={alEditar}>
                Editar datos
              </Boton>
            </Tarjeta>
            <Tarjeta className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="titular text-xl">Usuarios de la tienda</h3>
                <button type="button" onClick={() => setPestana("usuarios")} className="text-sm font-bold italic underline-offset-4 hover:underline">
                  Administrar
                </button>
              </div>
              <ul className="mt-3 space-y-3">
                {cliente.usuarios.map((u, i) => (
                  <li key={`${u.nombre}-${i}`} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lienzo text-xs font-bold">{iniciales(u.nombre)}</span>
                    <div>
                      <div className="font-semibold leading-tight">{u.nombre}</div>
                      <div className="text-sm text-texto-3">
                        {u.rol} · {alcanceRol(u.rol).toLowerCase()}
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
          <UsuariosTienda cliente={cliente} />
        </ContenidoPestana>

        <ContenidoPestana value="reglas" className="entrar max-w-[640px]">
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
      descripcion={mostrado ? [mostrado.codigo, `RNC ${mostrado.rnc}`, [mostrado.direccion, mostrado.ciudad].filter(Boolean).join(", ")].join(" · ") : undefined}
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
          <Contenido key={mostrado.id} cliente={mostrado} alEditar={() => setEditar(true)} />
          <DialogoCliente cliente={mostrado} abierto={editar} alCambiar={setEditar} />
        </>
      ) : (
        <EstadoVacio icono="nav-cuenta" titulo="No encontramos ese cliente" />
      )}
    </PanelLateral>
  );
}
