"use client";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, Check } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Casilla, Etiqueta, Interruptor, OpcionesTarjeta, Selector, Texto } from "@/components/ui/controles";
import { EstadoVacio, Tarjeta } from "@/components/ui/datos";
import { ItemLista, VistaDividida } from "@/components/ui/dividida";
import { CANALES } from "@/components/pedidos/estado";
import { useDemo, vendedoresActivos } from "@/datos/demo";
import { LISTAS, TIPOS } from "@/datos/semilla";
import type { Solicitud, TipoCliente } from "@/lib/mayoreo";
import { cuando } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";

function Detalle({ solicitud, alResolver }: { solicitud: Solicitud; alResolver: () => void }) {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const vendedores = vendedoresActivos(estado);
  const [datos, setDatos] = useState({
    ...solicitud.sugerido,
    vendedor: vendedores.includes(solicitud.sugerido.vendedor) ? solicitud.sugerido.vendedor : (vendedores[0] ?? ""),
    limite: String(solicitud.sugerido.limite),
    lista_blanca: false,
  });
  const [verificado, setVerificado] = useState(false);
  const [aprobando, setAprobando] = useState(false);
  const [rechazar, setRechazar] = useState(false);
  const [motivo, setMotivo] = useState<"rnc" | "duplicado" | "otro" | null>(null);
  const [nota, setNota] = useState("");
  const cliente = solicitud.cliente_id ? estado.clientes.find((c) => c.id === solicitud.cliente_id) : null;
  const rncOk = solicitud.rnc_estado === "activo";

  async function aprobar() {
    setAprobando(true);
    await esperar(850);
    enviar({
      tipo: "solicitud/aprobar",
      id: solicitud.id,
      datos: { tipo: datos.tipo, lista: datos.lista, vendedor: datos.vendedor, limite: Number(datos.limite.replace(/[^\d]/g, "")) || 0, lista_blanca: datos.lista_blanca },
    });
    setAprobando(false);
    alResolver();
    if (solicitud.tipo === "usuario_nuevo") {
      toast(`${solicitud.contacto} ya puede entrar`, { description: `Usuario agregado a ${solicitud.nombre}. Recibe el aviso por ${CANALES[solicitud.canal]}.` });
    } else {
      toast(`${solicitud.nombre} creado en SAP`, {
        description: "Ya puede pedir. Se le avisó por su canal de registro.",
        action: { label: "Ver ficha", onClick: () => abrir("cliente", solicitud.id.toLowerCase()) },
      });
    }
  }

  return (
    <Tarjeta className="p-5 md:p-7">
      <h2 className="titular text-[32px] leading-tight">{solicitud.nombre}</h2>
      <div
        className={cn(
          "mt-3 inline-flex items-center gap-2 rounded-[3px] px-3 py-2 text-sm font-bold",
          rncOk ? "bg-exito-suave text-exito" : "bg-aviso-suave text-aviso",
        )}
      >
        {rncOk ? <Check className="h-4 w-4" strokeWidth={3} /> : <AlertTriangle className="h-4 w-4" />}
        RNC {solicitud.rnc} {rncOk ? "verificado en DGII · Activo" : "no aparece en DGII"}
      </div>

      <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Razón social", solicitud.razon_social],
          ["Contacto", `${solicitud.contacto} · ${solicitud.telefono}`],
          ["Dirección", solicitud.direccion],
          ["Canal", `${CANALES[solicitud.canal]} · ${solicitud.verificado_por.charAt(0).toLowerCase()}${solicitud.verificado_por.slice(1)}`],
        ].map(([t, v]) => (
          <div key={t} className="min-w-0">
            <dt className="text-sm text-texto-3">{t}</dt>
            <dd className="mt-0.5 break-words font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      {solicitud.tipo === "usuario_nuevo" && cliente ? (
        <div className="mt-6 rounded-md bg-lienzo p-4">
          <div className="font-bold">Usuario nuevo para un cliente que ya existe</div>
          <p className="mt-1 text-base text-texto-2">
            {solicitud.contacto} pide entrar como comprador de <strong className="text-tinta">{cliente.razon_social}</strong> ({cliente.codigo}). Hoy tiene {cliente.usuarios.length} usuario
            {cliente.usuarios.length === 1 ? "" : "s"}: {cliente.usuarios.map((u) => u.nombre).join(" y ")}.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <Etiqueta htmlFor="s-tipo">Tipo de cliente</Etiqueta>
            <Selector id="s-tipo" value={datos.tipo} onChange={(e) => setDatos({ ...datos, tipo: e.target.value as TipoCliente })}>
              {TIPOS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Selector>
          </div>
          <div>
            <Etiqueta htmlFor="s-lista">Lista de precios</Etiqueta>
            <Selector id="s-lista" value={datos.lista} onChange={(e) => setDatos({ ...datos, lista: e.target.value })}>
              {LISTAS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Selector>
          </div>
          <div>
            <Etiqueta htmlFor="s-vendedor">Vendedor asignado</Etiqueta>
            <Selector id="s-vendedor" value={datos.vendedor} onChange={(e) => setDatos({ ...datos, vendedor: e.target.value })}>
              {vendedores.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Selector>
          </div>
          <div>
            <Etiqueta htmlFor="s-limite">Límite inicial (RD$)</Etiqueta>
            <Campo id="s-limite" inputMode="numeric" className="cifra" value={datos.limite} onChange={(e) => setDatos({ ...datos, limite: e.target.value })} />
            <p className="mt-1.5 text-sm text-texto-2">Con 0 queda de contado: paga antes del despacho.</p>
          </div>
        </div>
      )}

      {solicitud.tipo === "tienda_nueva" && (
        <div className="mt-6 flex items-start gap-4 border-t border-linea-suave pt-5">
          <div className="flex-1">
            <div className="font-bold">Agregar a la lista blanca del piloto</div>
            <p className="mt-0.5 text-sm text-texto-2">Si está activo, la tienda puede pedir aunque el modo piloto esté en «solo lista blanca».</p>
            <p className="mt-1 text-xs text-texto-3">Por defecto: desactivado</p>
          </div>
          <Interruptor etiqueta="Agregar a la lista blanca del piloto" activo={datos.lista_blanca} alCambiar={(v) => setDatos({ ...datos, lista_blanca: v })} />
        </div>
      )}

      {!rncOk && (
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-md border border-aviso/30 bg-aviso-suave/60 p-4">
          <Casilla marcada={verificado} alCambiar={setVerificado} etiqueta="Verifiqué el RNC por otra vía" className="mt-0.5" />
          <span className="text-sm">
            <strong>Verifiqué el RNC por otra vía.</strong> DGII no devolvió el registro; puede ser una empresa recién constituida. Sin esta confirmación no se crea en SAP.
          </span>
        </label>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-linea-suave pt-5">
        <Boton variante="peligro" onClick={() => setRechazar(true)}>
          Rechazar
        </Boton>
        <Boton variante="primario" cargando={aprobando} disabled={!rncOk && !verificado} onClick={aprobar}>
          <Icono nombre="est-aprobado" className="h-6 w-6 text-white" />
          {solicitud.tipo === "usuario_nuevo" ? "Aprobar usuario" : "Aprobar y crear en SAP"}
        </Boton>
      </div>

      <Dialogo
        abierto={rechazar}
        alCambiar={setRechazar}
        titulo={`Rechazar ${solicitud.id}`}
        descripcion={`${solicitud.nombre} recibe el motivo por ${CANALES[solicitud.canal]}.`}
        pie={
          <>
            <Boton onClick={() => setRechazar(false)}>Cancelar</Boton>
            <Boton
              variante="rojo"
              disabled={!motivo || (motivo === "otro" && nota.trim().length < 4)}
              onClick={() => {
                enviar({ tipo: "solicitud/rechazar", id: solicitud.id, motivo: nota || motivo || "" });
                setRechazar(false);
                alResolver();
                toast(`Solicitud ${solicitud.id} rechazada`, { description: "Se le avisó a la tienda." });
              }}
            >
              Rechazar solicitud
            </Boton>
          </>
        }
      >
        <OpcionesTarjeta
          etiqueta="Motivo"
          valor={motivo}
          alCambiar={setMotivo}
          opciones={[
            { valor: "rnc", texto: "RNC no válido", peligro: true },
            { valor: "duplicado", texto: "Ya es cliente", peligro: true },
            { valor: "otro", texto: "Otro motivo", peligro: true },
          ]}
        />
        <div className="mt-4">
          <Etiqueta htmlFor="s-nota">Nota para la tienda</Etiqueta>
          <Texto id="s-nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: escríbanos con el certificado de RNC." />
        </div>
      </Dialogo>
    </Tarjeta>
  );
}

export function Solicitudes() {
  const { estado } = useDemo();
  const pendientes = estado.solicitudes.filter((s) => s.estado === "pendiente");
  const [elegida, setElegida] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) setElegida(id);
    else if (window.matchMedia("(min-width: 1024px)").matches) setElegida(estado.solicitudes.find((s) => s.estado === "pendiente")?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actual = pendientes.find((s) => s.id === elegida) ?? null;

  function siguiente() {
    const resto = pendientes.filter((s) => s.id !== elegida);
    setElegida(resto[0]?.id ?? null);
  }

  return (
    <>
      <Encabezado titulo="Solicitudes de registro" subtitulo="Tiendas que se registraron desde la app, el portal o WhatsApp." />
      {pendientes.length === 0 ? (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio icono="est-recibido" titulo="No hay solicitudes pendientes" texto="Cuando una tienda se registre con su RNC, aparece aquí para darle de alta." />
        </div>
      ) : (
        <VistaDividida
          clave={actual?.id ?? null}
          tituloPanel={actual?.nombre ?? "Solicitud"}
          alCerrar={() => setElegida(null)}
          lista={
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {pendientes.map((s, i) => (
                  <ItemLista key={s.id} grupo="solicitud" activo={s.id === elegida} alElegir={() => setElegida(s.id)} i={i}>
                    <Icono nombre="est-recibido" className="relative mt-0.5 h-8 w-8" />
                    <span className="relative min-w-0">
                      <span className="block font-bold leading-tight">{s.nombre}</span>
                      <span className="mt-0.5 block text-sm text-texto-3">
                        {s.id} · {CANALES[s.canal]} · {cuando(s.recibido, estado.ahora)}
                        {s.tipo === "usuario_nuevo" && " · usuario nuevo"}
                      </span>
                      {s.rnc_estado !== "activo" && <span className="mt-1 block text-xs font-bold text-aviso">RNC sin verificar</span>}
                    </span>
                  </ItemLista>
                ))}
              </AnimatePresence>
            </ul>
          }
          detalle={
            actual ? (
              <Detalle key={actual.id} solicitud={actual} alResolver={siguiente} />
            ) : (
              <div className="rounded-md border border-dashed border-linea-fuerte bg-white px-6 py-16 text-center text-texto-2">Elige una solicitud para revisarla.</div>
            )
          }
        />
      )}
    </>
  );
}
