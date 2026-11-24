"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Rayas } from "@/components/marca/lineas";
import { PanelLateral } from "@/components/ui/dialogo";
import { Boton } from "@/components/ui/boton";
import { useDemo, ventanaAnoche, contadores } from "@/datos/demo";
import { enDuarte, nombreCorto, buscarPieza } from "@/datos/catalogo";
import { cifra, cuandoDia, diasEntre, fechaCorta, rd } from "@/lib/formato";
import { descargarCSV } from "@/lib/exportar";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";
import type { EstadoDemo } from "@/datos/demo";

interface Pregunta {
  id: string;
  texto: string;
  responder: (estado: EstadoDemo) => ReactNode;
}

function Tabla({ cabeza, filas }: { cabeza: string[]; filas: ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-hidden rounded-md border border-linea">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {cabeza.map((c, i) => (
              <th key={c} className={cn("etiqueta-tabla h-10 bg-[#F2F2F2] px-3", i > 0 && "text-right")}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i} className="border-t border-linea-suave">
              {f.map((celda, j) => (
                <td key={j} className={cn("px-3 py-2.5", j > 0 && "cifra text-right font-semibold")}>
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function faltantesDeAnoche(estado: EstadoDemo) {
  const { desde, hasta } = ventanaAnoche(estado.ahora);
  const anoche = estado.pedidos.filter((p) => p.recibido >= desde && p.recibido < hasta);
  const faltantes = new Map<string, { nombre: string; tiendas: Set<string>; unidades: number; monto: number }>();
  for (const p of anoche) {
    for (const l of p.lineas.filter((x) => x.por_confirmar)) {
      const f = faltantes.get(l.pieza.codigo) ?? { nombre: l.pieza.nombre, tiendas: new Set<string>(), unidades: 0, monto: 0 };
      f.tiendas.add(p.tienda_id);
      f.unidades += l.cantidad;
      f.monto += l.subtotal;
      faltantes.set(l.pieza.codigo, f);
    }
  }
  return { anoche, filas: [...faltantes.entries()] };
}

function clientesInactivos(estado: EstadoDemo) {
  return estado.clientes.filter((c) => c.ultimo_pedido && diasEntre(c.ultimo_pedido, estado.ahora) > 30).sort((a, b) => b.promedio_mes - a.promedio_mes);
}

const PREGUNTAS: Pregunta[] = [
  {
    id: "anoche",
    texto: "¿Qué pidieron anoche que no teníamos?",
    responder: (estado) => {
      const { anoche, filas } = faltantesDeAnoche(estado);
      const monto = filas.reduce((s, [, f]) => s + f.monto, 0);
      return (
        <>
          <p>
            Anoche (7:00 p.m. – 7:00 a.m.) entraron <strong>{anoche.length} pedidos</strong>.{" "}
            {filas.length ? "Estas piezas se pidieron y no había existencia:" : "Todo lo que pidieron tenía existencia."}
          </p>
          {filas.length > 0 && (
            <Tabla
              cabeza={["Pieza", "Tiendas", "Und."]}
              filas={filas.map(([codigo, f]) => {
                const p = buscarPieza(codigo);
                return [
                  <span key="n" className="block">
                    <span className="block font-semibold">{p ? nombreCorto(p) : f.nombre}</span>
                    <span className="block text-xs text-texto-3">{codigo}</span>
                  </span>,
                  f.tiendas.size,
                  f.unidades,
                ];
              })}
            />
          )}
          {filas.length > 0 && (
            <p className="mt-3 text-sm text-texto-2">
              Venta en espera por falta de existencia: <strong className="cifra text-tinta">{rd(monto * 1.18)}</strong>. Las líneas quedaron «por confirmar» en sus pedidos.
            </p>
          )}
        </>
      );
    },
  },
  {
    id: "dejaron",
    texto: "¿Qué clientes dejaron de comprar?",
    responder: (estado) => {
      const inactivos = clientesInactivos(estado);
      return (
        <>
          <p>
            <strong>{inactivos.length} clientes</strong> no compran desde hace más de 30 días. Juntos promediaban{" "}
            <strong className="cifra">{rd(inactivos.reduce((s, c) => s + c.promedio_mes, 0))}</strong> al mes.
          </p>
          <Tabla
            cabeza={["Cliente", "Último", "Prom./mes"]}
            filas={inactivos.map((c) => [
              <span key="n" className="block">
                <span className="block font-semibold">{c.nombre}</span>
                <span className="block text-xs text-texto-3">{c.vendedor}</span>
              </span>,
              `${fechaCorta(c.ultimo_pedido!)} · ${diasEntre(c.ultimo_pedido!, estado.ahora)} d`,
              cifra(c.promedio_mes),
            ])}
          />
        </>
      );
    },
  },
  {
    id: "agotar",
    texto: "¿Qué piezas se van a agotar?",
    responder: (estado) => {
      const vendidas = new Map<string, number>();
      for (const p of estado.pedidos.filter((x) => diasEntre(x.recibido, estado.ahora) <= 14 && x.estado !== "rechazado")) {
        for (const l of p.lineas) vendidas.set(l.pieza.codigo, (vendidas.get(l.pieza.codigo) ?? 0) + l.cantidad);
      }
      const riesgo = [...vendidas.entries()]
        .map(([codigo, unidades]) => ({ codigo, unidades, quedan: enDuarte(codigo) }))
        .filter((x) => x.quedan > 0 && x.quedan <= Math.max(6, x.unidades / 2))
        .sort((a, b) => a.quedan - b.quedan)
        .slice(0, 6);
      return (
        <>
          <p>
            Con lo que se vendió en los últimos 14 días, estas <strong>{riesgo.length} piezas</strong> se quedan sin existencia en la Duarte esta semana:
          </p>
          <Tabla
            cabeza={["Pieza", "Vendidas", "Quedan"]}
            filas={riesgo.map((x) => {
              const p = buscarPieza(x.codigo);
              return [
                <span key="n" className="block">
                  <span className="block font-semibold">{p ? nombreCorto(p) : x.codigo}</span>
                  <span className="block text-xs text-texto-3">
                    {x.codigo} · {p?.marca}
                  </span>
                </span>,
                x.unidades,
                <span key="q" className={x.quedan <= 3 ? "text-rojo-oscuro" : undefined}>
                  {x.quedan}
                </span>,
              ];
            })}
          />
        </>
      );
    },
  },
  {
    id: "pendiente",
    texto: "¿Qué tengo pendiente hoy?",
    responder: (estado) => {
      const c = contadores(estado);
      const items = [
        { n: c.aprobaciones, texto: "pedidos esperan aprobación de crédito", ruta: "/credito" },
        { n: c.pagos, texto: "transferencias por validar", ruta: "/pagos" },
        { n: c.solicitudes, texto: "solicitudes de registro", ruta: "/solicitudes" },
        { n: c.devoluciones, texto: "devoluciones abiertas", ruta: "/devoluciones" },
        { n: estado.pedidos.filter((p) => p.en_cola || p.error_sap).length, texto: "pedidos con problema en SAP", ruta: "/bitacora" },
      ].filter((i) => i.n > 0);
      return (
        <>
          <p>Esto es lo que espera por alguien del Colt ahora mismo:</p>
          <ul className="mt-4 divide-y divide-linea-suave overflow-hidden rounded-md border border-linea">
            {items.map((i) => (
              <li key={i.ruta}>
                <Link href={i.ruta} className="group flex items-center gap-3 px-3 py-3 transition-colors hover:bg-lienzo">
                  <span className="cifra w-8 text-xl font-extrabold">{i.n}</span>
                  <span className="flex-1">{i.texto}</span>
                  <ChevronRight className="h-4 w-4 text-texto-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      );
    },
  },
];

const ACCIONES: Record<string, { texto: string; ruta?: string; descargar?: (estado: EstadoDemo) => string }[]> = {
  anoche: [
    {
      texto: "Descargar lista para compras",
      descargar: (estado) => {
        const { filas } = faltantesDeAnoche(estado);
        descargarCSV("sin-existencia-anoche.csv", [
          ["codigo", "pieza", "tiendas", "unidades", "monto_sin_itbis"],
          ...filas.map(([codigo, f]) => [codigo, f.nombre, f.tiendas.size, f.unidades, f.monto.toFixed(2)]),
        ]);
        return `Lista para compras descargada: ${filas.length} pieza${filas.length === 1 ? "" : "s"} sin existencia`;
      },
    },
    { texto: "Ver demanda no atendida", ruta: "/demanda" },
  ],
  dejaron: [
    {
      texto: "Descargar lista por vendedor",
      descargar: (estado) => {
        const inactivos = [...clientesInactivos(estado)].sort((a, b) => a.vendedor.localeCompare(b.vendedor));
        descargarCSV("clientes-que-dejaron-de-comprar.csv", [
          ["vendedor", "cliente", "codigo", "telefono", "ultimo_pedido", "dias_sin_comprar", "promedio_mes"],
          ...inactivos.map((c) => [c.vendedor, c.nombre, c.codigo, c.telefono, fechaCorta(c.ultimo_pedido!), diasEntre(c.ultimo_pedido!, estado.ahora), c.promedio_mes]),
        ]);
        return `Lista descargada: ${inactivos.length} clientes agrupados por vendedor`;
      },
    },
    { texto: "Ver clientes", ruta: "/clientes" },
  ],
  agotar: [{ texto: "Ver catálogo", ruta: "/catalogo" }],
  pendiente: [],
};

export function Asistente() {
  const [abierto, setAbierto] = useState(false);
  const [pregunta, setPregunta] = useState<string | null>(null);
  const [pensando, setPensando] = useState(false);
  const { estado } = useDemo();


  useEffect(() => {
    if (!pregunta) return;
    setPensando(true);
    const t = setTimeout(() => setPensando(false), 650);
    return () => clearTimeout(t);
  }, [pregunta]);

  useEffect(() => {
    const abrir = () => setAbierto(true);
    window.addEventListener("abrir-asistente", abrir);
    return () => window.removeEventListener("abrir-asistente", abrir);
  }, []);

  const actual = PREGUNTAS.find((p) => p.id === pregunta);

  return (
    <>
      <PanelLateral
        abierto={abierto}
        alCambiar={setAbierto}
        titulo="Asistente LCDC"
        descripcion={`Respuestas con los datos de la demo · sin IA · ${cuandoDia(estado.ahora, estado.ahora).toLowerCase()} ${fechaCorta(estado.ahora)}`}
        oscuro
        ancho="md"
      >
        <div className="space-y-2 p-4 md:p-5">
          {PREGUNTAS.map((p) => {
            const elegida = p.id === pregunta;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPregunta(p.id)}
                aria-pressed={elegida}
                className={cn(
                  "group flex min-h-12 w-full items-center gap-3 rounded-md border px-4 py-2.5 text-left text-base font-semibold transition-colors duration-150",
                  elegida ? "border-tinta bg-tinta text-white" : "border-linea bg-white hover:border-tinta",
                )}
              >
                <span className={cn("h-[3px] w-4 -skew-x-[24deg]", elegida ? "bg-rojo" : "bg-[#BDBDBD]")} aria-hidden="true" />
                <span className="flex-1">{p.texto}</span>
                <ChevronRight className={cn("h-4 w-4 transition-transform group-hover:translate-x-0.5", elegida ? "text-white" : "text-texto-3")} />
              </button>
            );
          })}

          <div aria-live="polite" className="pt-3">
            <AnimatePresence mode="wait">
              {actual && pensando && (
                <motion.div
                  key="pensando"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  className="flex items-center gap-3 rounded-md bg-white px-4 py-4 text-sm text-texto-2"
                >
                  <Rayas className="text-rojo" />
                  Buscando en los datos del Colt…
                </motion.div>
              )}
              {actual && !pensando && (
                <motion.div
                  key={actual.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: EASE_PISTA }}
                  className="rounded-md bg-white px-4 py-4 text-base leading-relaxed"
                >
                  {actual.responder(estado)}
                  {ACCIONES[actual.id].length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {ACCIONES[actual.id].map((a, i) =>
                        a.ruta ? (
                          <Boton key={a.texto} asChild variante={i === 0 ? "primario" : "secundario"} tamano="sm">
                            <Link href={a.ruta} onClick={() => setAbierto(false)}>
                              {a.texto}
                            </Link>
                          </Boton>
                        ) : (
                          <Boton key={a.texto} variante={i === 0 ? "primario" : "secundario"} tamano="sm" onClick={() => a.descargar && toast(a.descargar(estado), { description: "Se descargó el archivo CSV." })}>
                            {a.texto}
                          </Boton>
                        ),
                      )}
                    </div>
                  )}
                </motion.div>
              )}
              {!actual && (
                <motion.p key="vacio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-1 text-sm text-texto-3">
                  Elige una pregunta. El asistente solo lee: propone y la persona confirma.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </PanelLateral>
    </>
  );
}
