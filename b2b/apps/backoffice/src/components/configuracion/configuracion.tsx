"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, ContenidoPestana, Etiqueta, Interruptor, Pestanas, Segmentado } from "@/components/ui/controles";
import { Tarjeta } from "@/components/ui/datos";
import { Punto } from "@/components/ui/insignia";
import { ApiKeyMapa } from "./api-key-mapa";
import { useDemo } from "@/datos/demo";
import type { ConfigTransferencias, ReglaBO } from "@/lib/mayoreo";
import { cifra, cuando, rd } from "@/lib/formato";
import { calcularRelacionados, relacionadosActivos, umbralRelacionados } from "@/lib/relacionados";
import { cn, esperar, minusculaInicial } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

type Pestana = "venta" | "pagos" | "canales" | "piloto" | "mapa";
type Borrador = Record<string, { valor: string; dias: number | null }>;

function FilaRegla({ regla, borrador, alCambiar, extra }: { regla: ReglaBO; borrador: Borrador; alCambiar: (clave: string, valor: string, dias: number | null) => void; extra?: ReactNode }) {
  const n = regla.numero;
  const actual = borrador[regla.clave] ?? { valor: regla.valor, dias: regla.dias };
  const cambiada = actual.valor !== regla.valor || actual.dias !== regla.dias;
  const esInterruptor = regla.opciones.length === 2 && regla.opciones.includes("on");
  return (
    <div className="relative flex flex-wrap items-start gap-x-6 gap-y-3 py-5">
      <AnimatePresence>
        {cambiada && (
          <motion.span
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            exit={{ scaleY: 0 }}
            transition={{ duration: 0.24, ease: EASE_PISTA }}
            className="absolute -left-5 bottom-5 top-5 w-[3px] origin-top bg-rojo md:-left-6"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <div className="min-w-[220px] flex-1">
        <div className="flex flex-wrap items-center gap-2 font-bold">
          {regla.nombre}
          {cambiada && <span className="rounded-[3px] bg-rojo-suave px-1.5 py-0.5 text-xs font-bold text-rojo-oscuro">Sin guardar</span>}
        </div>
        <p className="mt-1 text-base text-texto-2">{regla.descripcion}</p>
        <p className="mt-1 text-xs text-texto-3">
          Por defecto: {minusculaInicial(regla.etiquetas[regla.por_defecto] ?? "")}
          {n && ` · ${n.por_defecto} ${n.unidad}`}
        </p>
        {regla.ayudas && (
          <dl className="mt-3 space-y-1.5 text-sm">
            {regla.opciones.map((o) => (
              <div key={o} className={cn("flex flex-wrap gap-x-1.5", actual.valor === o ? "text-tinta" : "text-texto-2")}>
                <dt className="font-bold">{regla.etiquetas[o]}:</dt>
                <dd>{minusculaInicial(regla.ayudas?.[o] ?? "")}</dd>
              </div>
            ))}
          </dl>
        )}
        {n && actual.valor === "on" && (
          <label className="mt-3 inline-flex items-center gap-2 text-sm text-texto-2">
            {n.etiqueta}
            <input
              type="number"
              min={n.minimo}
              max={n.maximo}
              value={actual.dias ?? n.por_defecto}
              onChange={(e) => alCambiar(regla.clave, actual.valor, Math.min(n.maximo, Math.max(0, Math.round(Number(e.target.value)))) || n.por_defecto)}
              onBlur={() => (actual.dias ?? n.por_defecto) < n.minimo && alCambiar(regla.clave, actual.valor, n.minimo)}
              className="cifra h-10 w-20 rounded-md border-2 border-tinta bg-white px-2 text-center text-base font-bold focus:outline-none"
            />
            {n.unidad === "%" && "%"}
          </label>
        )}
        {extra}
      </div>
      {esInterruptor ? (
        <Interruptor etiqueta={regla.nombre} activo={actual.valor === "on"} alCambiar={(v) => alCambiar(regla.clave, v ? "on" : "off", actual.dias)} />
      ) : (
        <Segmentado
          etiqueta={regla.nombre}
          valor={actual.valor}
          alCambiar={(v) => alCambiar(regla.clave, v, actual.dias)}
          opciones={regla.opciones.map((o) => ({ valor: o, texto: regla.etiquetas[o] }))}
        />
      )}
    </div>
  );
}

function Grupo({ titulo, reglas, borrador, alCambiar, className, extras }: { titulo?: string; reglas: ReglaBO[]; borrador: Borrador; alCambiar: (c: string, v: string, d: number | null) => void; className?: string; extras?: Record<string, ReactNode> }) {
  return (
    <Tarjeta className={cn("px-5 md:px-6", className)}>
      {titulo && <h2 className="titular pt-5 text-xl">{titulo}</h2>}
      <div className="divide-y divide-linea-suave">
        {reglas.map((r) => (
          <FilaRegla key={r.clave} regla={r} borrador={borrador} alCambiar={alCambiar} extra={extras?.[r.clave]} />
        ))}
      </div>
    </Tarjeta>
  );
}

function Relacionados() {
  const { estado, enviar } = useDemo();
  const [calculando, setCalculando] = useState(false);
  const r = estado.relacionados;
  const umbral = umbralRelacionados(estado.reglas);
  const activa = relacionadosActivos(estado.reglas);
  const anterior = useRef(r);
  const pendiente = activa && umbral !== r.umbral;

  return (
    <div className="mt-4 rounded-md border border-linea bg-lienzo px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="font-bold">
            <span className="cifra">{cifra(r.total)}</span> relaciones en <span className="cifra">{cifra(r.piezas)}</span> piezas
          </div>
          <div className="text-sm text-texto-2">
            Último cálculo: {minusculaInicial(cuando(r.calculado, estado.ahora))} · umbral de {r.umbral} % · {cifra(r.pedidos)} pedidos
          </div>
        </div>
        <Boton
          variante="primario"
          tamano="sm"
          cargando={calculando}
          onClick={async () => {
            setCalculando(true);
            anterior.current = r;
            await esperar(700);
            enviar({ tipo: "relacionados/recalcular" });
            setCalculando(false);
            const nuevo = calcularRelacionados(estado.pedidos, umbral, estado.ahora);
            const diferencia = nuevo.total - anterior.current.total;
            toast(`${cifra(nuevo.total)} relaciones en ${cifra(nuevo.piezas)} piezas`, {
              description: `Con umbral de ${umbral} % sobre ${cifra(nuevo.pedidos)} pedidos${diferencia ? ` · ${diferencia > 0 ? "+" : "−"}${Math.abs(diferencia)} contra el cálculo anterior` : " · igual que el cálculo anterior"}.`,
            });
          }}
        >
          Recalcular ahora
        </Boton>
      </div>
      {pendiente && <p className="mt-2.5 text-sm font-semibold text-rojo-oscuro">El umbral guardado es {umbral} % y el cálculo se hizo con {r.umbral} %. Recalcula para aplicarlo.</p>}
      {!activa && <p className="mt-2.5 text-sm text-texto-2">Con la regla desactivada, «Se pide junto con» no se muestra en el catálogo.</p>}
    </div>
  );
}

function CuentaTransferencias() {
  const { estado, enviar } = useDemo();
  const [datos, setDatos] = useState<ConfigTransferencias>(estado.transferencias);
  const [guardando, setGuardando] = useState(false);
  const cambiado = JSON.stringify(datos) !== JSON.stringify(estado.transferencias);
  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="titular text-xl">Cuenta para transferencias</h2>
      <p className="mt-1 text-sm text-texto-2">La ven las tiendas al pagar por transferencia. Datos de demostración.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(
          [
            ["banco", "Banco"],
            ["tipo", "Tipo"],
            ["numero", "Número"],
            ["titular", "A nombre de"],
          ] as const
        ).map(([clave, texto]) => (
          <div key={clave}>
            <Etiqueta htmlFor={`t-${clave}`}>{texto}</Etiqueta>
            <Campo id={`t-${clave}`} value={datos[clave]} onChange={(e) => setDatos({ ...datos, [clave]: e.target.value })} className={clave === "numero" ? "cifra" : undefined} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <Boton
          variante="primario"
          disabled={!cambiado}
          cargando={guardando}
          onClick={async () => {
            setGuardando(true);
            await esperar(500);
            enviar({ tipo: "transferencias", config: datos });
            setGuardando(false);
            toast("Cuenta para transferencias actualizada");
          }}
        >
          Guardar cuenta
        </Boton>
      </div>
    </Tarjeta>
  );
}

export function Configuracion() {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const [pestana, setPestana] = useState<Pestana>("venta");
  const [borrador, setBorrador] = useState<Borrador>({});
  const [confirmar, setConfirmar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("pestana");
    if (p === "pagos" || p === "canales" || p === "piloto" || p === "mapa") setPestana(p);
  }, []);

  const cambios = useMemo(
    () =>
      Object.entries(borrador)
        .map(([clave, c]) => ({ regla: estado.reglas.find((r) => r.clave === clave)!, ...c }))
        .filter((c) => c.regla && (c.valor !== c.regla.valor || c.dias !== c.regla.dias)),
    [borrador, estado.reglas],
  );

  function alCambiar(clave: string, valor: string, dias: number | null) {
    setBorrador((b) => ({ ...b, [clave]: { valor, dias } }));
  }

  async function guardar() {
    setGuardando(true);
    await esperar(700);
    enviar({ tipo: "reglas/guardar", cambios: Object.fromEntries(cambios.map((c) => [c.regla.clave, { valor: c.valor, dias: c.dias }])) });
    setGuardando(false);
    setConfirmar(false);
    setBorrador({});
    toast(`${cambios.length} regla${cambios.length === 1 ? "" : "s"} actualizada${cambios.length === 1 ? "" : "s"}`, { description: "Quedaron en el registro de auditoría con tu nombre." });
  }

  const de = (grupo: ReglaBO["grupo"]) => estado.reglas.filter((r) => r.grupo === grupo);
  const pagosPendientes = estado.pagos.filter((p) => p.estado === "por_validar");
  const azul = estado.reglas.find((r) => r.clave === "pasarela_azul");

  return (
    <>
      <Encabezado
        titulo={pestana === "pagos" ? "Configuración · Pagos" : pestana === "mapa" ? "Configuración · Mapa" : "Configuración · reglas del Mayoreo"}
        subtitulo="Cada regla muestra su valor por defecto. Los cambios quedan en el registro de auditoría."
        acciones={
          <Boton variante="primario" disabled={!cambios.length} onClick={() => setConfirmar(true)}>
            Guardar cambios{cambios.length ? ` (${cambios.length})` : ""}
          </Boton>
        }
      />
      <AnimatePresence initial={false}>
        {cambios.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.16 } }}
            transition={{ duration: 0.26, ease: EASE_PISTA }}
            className="sticky top-16 z-20 overflow-hidden lg:top-0"
          >
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-tinta px-4 py-3 text-white" role="region" aria-label="Cambios sin guardar">
              <span className="font-bold">
                {cambios.length} cambio{cambios.length === 1 ? "" : "s"} sin guardar
              </span>
              <span className="text-sm text-white/70">{cambios.map((c) => c.regla.nombre).join(" · ")}</span>
              <span className="ml-auto flex gap-2">
                <Boton variante="oscuro" tamano="sm" onClick={() => setBorrador({})}>
                  Descartar
                </Boton>
                <Boton variante="rojo" tamano="sm" onClick={() => setConfirmar(true)}>
                  Guardar cambios
                </Boton>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Pestanas
        valor={pestana}
        alCambiar={setPestana}
        pestanas={[
          { valor: "venta", texto: "Reglas de venta" },
          { valor: "pagos", texto: "Pagos" },
          { valor: "canales", texto: "Canales" },
          { valor: "piloto", texto: "Piloto" },
          { valor: "mapa", texto: "Mapa" },
        ]}
      >
        <div className="pt-6">
          <ContenidoPestana value="venta" className="entrar grid items-start gap-6 xl:grid-cols-2">
            <Grupo reglas={de("venta").slice(0, 6)} borrador={borrador} alCambiar={alCambiar} />
            <Grupo reglas={de("venta").slice(6)} borrador={borrador} alCambiar={alCambiar} extras={{ productos_relacionados: <Relacionados /> }} />
          </ContenidoPestana>

          <ContenidoPestana value="pagos" className="entrar grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
            <div className="space-y-6">
              <Grupo titulo="Pasarelas de tarjeta" reglas={de("pagos").filter((r) => r.clave.startsWith("pasarela"))} borrador={borrador} alCambiar={alCambiar} />
              {azul?.valor === "on" && (
                <p className="-mt-3 flex items-center gap-2 px-1 text-sm font-semibold text-exito">
                  <Punto tipo="ok" /> Azul conectada en modo prueba · comercio de demostración
                </p>
              )}
              <Grupo titulo="Transferencias" reglas={de("pagos").filter((r) => r.clave === "transferencias")} borrador={borrador} alCambiar={alCambiar} />
              <CuentaTransferencias />
            </div>
            <Tarjeta className="p-5 md:p-6">
              <div className="flex items-center justify-between">
                <h2 className="titular text-xl">Pagos por validar</h2>
                {pagosPendientes.length > 0 && <span className="cifra flex h-6 min-w-6 items-center justify-center rounded-full bg-rojo-fuerte px-1.5 text-xs font-bold text-white">{pagosPendientes.length}</span>}
              </div>
              <ul className="mt-3 divide-y divide-linea-suave">
                {pagosPendientes.map((p) => {
                  const tienda = estado.clientes.find((c) => c.id === p.tienda_id);
                  return (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="font-bold">{tienda?.nombre}</div>
                        <div className="text-sm text-texto-3">
                          {p.forma} · {p.banco} · {cuando(p.recibido, estado.ahora)}
                        </div>
                      </div>
                      <span className="cifra shrink-0 font-bold">{rd(p.monto)}</span>
                    </li>
                  );
                })}
                {!pagosPendientes.length && <li className="py-3 text-texto-2">No hay pagos pendientes.</li>}
              </ul>
              <Boton asChild variante="primario" ancho="completo" className="mt-3">
                <Link href="/pagos">Ir a pagos por validar</Link>
              </Boton>
            </Tarjeta>
          </ContenidoPestana>

          <ContenidoPestana value="canales" className="entrar max-w-[760px]">
            <Grupo reglas={de("canales")} borrador={borrador} alCambiar={alCambiar} />
          </ContenidoPestana>

          <ContenidoPestana value="piloto" className="entrar grid items-start gap-6 xl:grid-cols-2">
            <Grupo reglas={de("piloto")} borrador={borrador} alCambiar={alCambiar} />
            <Tarjeta className="p-5 md:p-6">
              <h2 className="titular text-xl">Lista blanca del piloto</h2>
              <p className="mt-1 text-sm text-texto-2">Con el modo piloto en «solo lista blanca», solo estas tiendas pueden pedir por los canales nuevos.</p>
              <ul className="mt-3 divide-y divide-linea-suave">
                {estado.clientes.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-3">
                    <button type="button" onClick={() => abrir("cliente", c.id)} className="min-w-0 flex-1 text-left">
                      <span className="block font-semibold underline-offset-4 hover:underline">{c.nombre}</span>
                      <span className="block text-sm text-texto-3">
                        {c.codigo} · {c.ciudad}
                      </span>
                    </button>
                    <Interruptor
                      etiqueta={`${c.nombre} en lista blanca`}
                      activo={c.lista_blanca}
                      alCambiar={(v) => {
                        enviar({ tipo: "cliente/cambiar", id: c.id, cambios: { lista_blanca: v, piloto: v || c.piloto } });
                        toast(v ? `${c.nombre} entró a la lista blanca` : `${c.nombre} salió de la lista blanca`);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </ContenidoPestana>

          <ContenidoPestana value="mapa" className="entrar max-w-[760px]">
            <ApiKeyMapa />
          </ContenidoPestana>
        </div>
      </Pestanas>

      <Tarjeta className="mt-8 p-5 md:p-6">
        <h2 className="titular text-xl">Registro de auditoría</h2>
        <ul className="mt-3 divide-y divide-linea-suave">
          <AnimatePresence initial={false}>
            {estado.auditoria.slice(0, 8).map((a) => (
              <motion.li
                key={a.id}
                layout
                initial={{ opacity: 0, backgroundColor: "#FDE8E9" }}
                animate={{ opacity: 1, backgroundColor: "rgba(253,232,233,0)" }}
                transition={{ duration: 1.2, ease: EASE_PISTA }}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 py-3"
              >
                <span>
                  <strong>{a.usuario}</strong> · {a.texto}
                </span>
                <span className="text-sm text-texto-3">{cuando(a.fecha, estado.ahora)}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </Tarjeta>


      <Dialogo
        abierto={confirmar}
        alCambiar={setConfirmar}
        titulo="Guardar cambios de reglas"
        descripcion="Aplican desde ahora a todos los pedidos nuevos y quedan en el registro de auditoría."
        pie={
          <>
            <Boton onClick={() => setConfirmar(false)}>Revisar</Boton>
            <Boton variante="primario" cargando={guardando} onClick={guardar}>
              Guardar {cambios.length} cambio{cambios.length === 1 ? "" : "s"}
            </Boton>
          </>
        }
      >
        <ul className="divide-y divide-linea-suave rounded-md border border-linea">
          {cambios.map((c) => (
            <li key={c.regla.clave} className="px-4 py-3">
              <div className="font-bold">{c.regla.nombre}</div>
              <div className="mt-0.5 text-sm text-texto-2">
                {c.regla.etiquetas[c.regla.valor]}
                {c.regla.dias ? ` (${c.regla.dias} ${c.regla.numero?.unidad ?? "días"})` : ""} → <strong className="text-tinta">{c.regla.etiquetas[c.valor]}</strong>
                {c.dias && c.valor === "on" ? ` (${c.dias} ${c.regla.numero?.unidad ?? "días"})` : ""}
              </div>
            </li>
          ))}
        </ul>
      </Dialogo>
    </>
  );
}
