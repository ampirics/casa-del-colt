"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Encabezado } from "@/components/shell/encabezado";
import { PanelLateral } from "@/components/ui/dialogo";
import { EstadoVacio } from "@/components/ui/datos";
import { useConsola, type EstadoConsola } from "@/datos/consola";
import { catalogo, existencias } from "@/datos/catalogo";
import { horaExacta, monto } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

type Celda = string | number | boolean | null;
interface Fila {
  id: string;
  celdas: Celda[];
  registro: Record<string, Celda>;
}
interface Tabla {
  nombre: string;
  cuenta: number;
  orden: string;
  columnas: { nombre: string; derecha?: boolean }[];
  filas: Fila[];
}

function fechaSQL(iso: string) {
  const local = new Date(new Date(iso).getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
  return `${local} ${horaExacta(iso)}`;
}

function construir(estado: EstadoConsola): Tabla[] {
  const pedidos = [...estado.pedidos].sort((a, b) => (b.historial.at(-1)?.fecha ?? b.recibido).localeCompare(a.historial.at(-1)?.fecha ?? a.recibido));
  const clientePor = new Map(estado.clientes.map((c) => [c.id, c]));
  const facturas = estado.clientes.flatMap((c) => c.facturas.map((f) => ({ ...f, cliente: c.codigo })));
  const lineas = estado.pedidos.flatMap((p) => p.lineas.map((l) => ({ pedido: p.id, ...l })));
  const ultimo = estado.pedidos[0];
  return [
    {
      nombre: "pedidos",
      cuenta: estado.pedidos.length,
      orden: "actualizado",
      columnas: [{ nombre: "id" }, { nombre: "tienda" }, { nombre: "canal" }, { nombre: "total", derecha: true }, { nombre: "estado" }, { nombre: "sap_doc" }, { nombre: "actualizado" }],
      filas: pedidos.slice(0, 8).map((p) => {
        const estadoBD = p.en_cola ? "en_cola" : p.motivo_espera === "pago_previo" ? "pago_pendiente" : p.estado === "en_espera_de_credito" ? "espera_credito" : p.estado;
        const sap = p.orden_sap ? `ov:${p.orden_sap}` : p.borrador_sap ? `borrador:${p.borrador_sap}` : null;
        const actualizado = fechaSQL(p.historial.at(-1)?.fecha ?? p.recibido);
        const tienda = `${clientePor.get(p.tienda_id)?.codigo ?? ""} ${p.tienda}`;
        return {
          id: p.id,
          celdas: [p.id, tienda, p.canal, monto(p.total), estadoBD, sap, actualizado],
          registro: { id: p.id, tienda_id: p.tienda_id, tienda, canal: p.canal, total: p.total, estado: estadoBD, sap_doc: sap, factura: p.factura, fuera_de_horario: p.fuera_de_horario, lineas: p.lineas.length, intentos_sap: p.intentos_sap, error_sap: p.error_sap, recibido: fechaSQL(p.recibido), actualizado },
        };
      }),
    },
    {
      nombre: "pedido_lineas",
      cuenta: lineas.length,
      orden: "pedido",
      columnas: [{ nombre: "pedido" }, { nombre: "codigo" }, { nombre: "cantidad", derecha: true }, { nombre: "precio", derecha: true }, { nombre: "subtotal", derecha: true }, { nombre: "por_confirmar" }],
      filas: (ultimo ? ultimo.lineas.map((l) => ({ pedido: ultimo.id, ...l })) : lineas.slice(0, 8)).map((l) => ({
        id: `${l.pedido}-${l.pieza.codigo}`,
        celdas: [l.pedido, l.pieza.codigo, l.cantidad, monto(l.pieza.precio), monto(l.subtotal), l.por_confirmar],
        registro: { pedido: l.pedido, codigo: l.pieza.codigo, nombre: l.pieza.nombre, marca: l.pieza.marca, cantidad: l.cantidad, precio: l.pieza.precio, subtotal: l.subtotal, por_confirmar: l.por_confirmar },
      })),
    },
    {
      nombre: "clientes",
      cuenta: estado.clientes.length,
      orden: "codigo",
      columnas: [{ nombre: "codigo" }, { nombre: "nombre" }, { nombre: "ciudad" }, { nombre: "limite", derecha: true }, { nombre: "usado", derecha: true }, { nombre: "bloqueada" }, { nombre: "lista_blanca" }],
      filas: estado.clientes.map((c) => ({
        id: c.id,
        celdas: [c.codigo, c.nombre, c.ciudad, monto(c.limite), monto(c.usado), c.bloqueada, c.lista_blanca],
        registro: { codigo: c.codigo, nombre: c.razon_social, rnc: c.rnc, ciudad: c.ciudad, tipo: c.tipo, lista: c.lista, vendedor: c.vendedor, limite: c.limite, usado: c.usado, bloqueada: c.bloqueada, lista_blanca: c.lista_blanca, correo: c.correo || null },
      })),
    },
    {
      nombre: "articulos",
      cuenta: catalogo.length,
      orden: "codigo",
      columnas: [{ nombre: "codigo" }, { nombre: "nombre" }, { nombre: "marca" }, { nombre: "referencia" }, { nombre: "precio", derecha: true }],
      filas: (ultimo ? ultimo.lineas.map((l) => catalogo.find((p) => p.codigo === l.pieza.codigo)!).filter(Boolean) : catalogo.slice(0, 8)).map((p) => ({
        id: p.codigo,
        celdas: [p.codigo, p.nombre, p.marca, p.referencia, monto(p.precio)],
        registro: { codigo: p.codigo, nombre: p.nombre, marca: p.marca, referencia: p.referencia, precio: p.precio, ruta: p.ruta.join(" › "), foto: p.foto },
      })),
    },
    {
      nombre: "existencias",
      cuenta: catalogo.length * 3,
      orden: "codigo",
      columnas: [{ nombre: "codigo" }, { nombre: "almacen" }, { nombre: "disponible", derecha: true }, { nombre: "comprometido", derecha: true }],
      filas: (ultimo?.lineas ?? []).slice(0, 3).flatMap((l) =>
        existencias(l.pieza.codigo).map((e) => ({
          id: `${l.pieza.codigo}-${e.almacen}`,
          celdas: [l.pieza.codigo, e.almacen, e.disponible, e.comprometido],
          registro: { codigo: l.pieza.codigo, almacen: e.almacen, disponible: e.disponible, comprometido: e.comprometido },
        })),
      ),
    },
    {
      nombre: "facturas",
      cuenta: facturas.length,
      orden: "fecha",
      columnas: [{ nombre: "numero" }, { nombre: "cliente" }, { nombre: "fecha" }, { nombre: "vence" }, { nombre: "monto", derecha: true }, { nombre: "saldo", derecha: true }],
      filas: [...facturas].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8).map((f) => ({
        id: f.numero,
        celdas: [f.numero, f.cliente, f.fecha, f.vence, monto(f.monto), monto(f.saldo)],
        registro: { numero: f.numero, cliente: f.cliente, tipo: f.tipo, fecha: f.fecha, vence: f.vence, monto: f.monto, saldo: f.saldo, estado: f.estado },
      })),
    },
    {
      nombre: "cola_sap",
      cuenta: estado.cola.length,
      orden: "entro",
      columnas: [{ nombre: "pedido" }, { nombre: "intentos", derecha: true }, { nombre: "proximo_intento" }, { nombre: "ultimo_error" }],
      filas: estado.cola.map((e) => ({
        id: e.pedido,
        celdas: [e.pedido, `${e.intentos}/5`, fechaSQL(e.proximo), e.error],
        registro: { pedido: e.pedido, tienda: e.tienda, entro: fechaSQL(e.entro), intentos: e.intentos, proximo_intento: fechaSQL(e.proximo), ultimo_error: e.error },
      })),
    },
    {
      nombre: "correos",
      cuenta: estado.correos.length,
      orden: "enviado",
      columnas: [{ nombre: "para" }, { nombre: "asunto" }, { nombre: "enviado" }],
      filas: estado.correos.slice(0, 8).map((c) => ({
        id: c.id,
        celdas: [c.para, c.asunto, fechaSQL(c.fecha)],
        registro: { id: c.id, para: c.para, asunto: c.asunto, enviado: fechaSQL(c.fecha), adjunto: c.adjunto },
      })),
    },
    {
      nombre: "pagos",
      cuenta: estado.pagos.length,
      orden: "fecha",
      columnas: [{ nombre: "id" }, { nombre: "tienda" }, { nombre: "monto", derecha: true }, { nombre: "resultado" }, { nombre: "autorizacion" }],
      filas: estado.pagos.map((p) => ({
        id: p.id,
        celdas: [p.id, p.tienda, monto(p.monto), p.resultado, p.autorizacion],
        registro: { id: p.id, tienda: p.tienda, concepto: p.concepto, monto: p.monto, tarjeta: `**** ${p.tarjeta.slice(-4)}`, resultado: p.resultado, autorizacion: p.autorizacion, rrn: p.rrn, motivo: p.motivo, fecha: fechaSQL(p.fecha) },
      })),
    },
    {
      nombre: "devoluciones",
      cuenta: estado.devoluciones.length,
      orden: "recibida",
      columnas: [{ nombre: "id" }, { nombre: "tienda" }, { nombre: "codigo" }, { nombre: "cantidad", derecha: true }, { nombre: "estado" }, { nombre: "nota_credito" }],
      filas: estado.devoluciones.map((d) => ({
        id: d.id,
        celdas: [d.id, d.tienda_id, d.codigo, d.cantidad, d.estado, d.nota_credito],
        registro: { id: d.id, tienda: d.tienda_id, factura: d.factura, codigo: d.codigo, pieza: d.nombre_pieza, cantidad: d.cantidad, motivo: d.motivo, estado: d.estado, nota_credito: d.nota_credito },
      })),
    },
  ];
}

function Valor({ v }: { v: Celda }) {
  if (v === null || v === "") return <span className="text-texto-3">—</span>;
  if (typeof v === "boolean") return <span className={v ? "font-semibold text-tinta" : "text-texto-3"}>{v ? "true" : "false"}</span>;
  return <>{v}</>;
}

export function VisorBaseDatos() {
  const { estado } = useConsola();
  const tablas = useMemo(() => construir(estado), [estado]);
  const [nombre, setNombre] = useState("pedidos");
  const [registro, setRegistro] = useState<Fila | null>(null);
  const tabla = tablas.find((t) => t.nombre === nombre) ?? tablas[0];
  const mod = estado.modificacion;

  return (
    <>
      <Encabezado titulo="Visor de base de datos" subtitulo="PostgreSQL de la plataforma · solo lectura · se resalta la última modificación." />
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav className="h-fit rounded-[3px] border border-linea bg-white p-3" aria-label="Tablas">
          <h2 className="px-2 pb-2 pt-1 text-sm font-bold text-texto-2">Tablas</h2>
          <ul className="space-y-0.5">
            {tablas.map((t) => {
              const activa = t.nombre === tabla.nombre;
              return (
                <li key={t.nombre}>
                  <button
                    type="button"
                    onClick={() => setNombre(t.nombre)}
                    aria-pressed={activa}
                    className={cn("relative flex h-11 w-full items-center justify-between gap-3 rounded-[3px] px-3 text-left transition-colors", activa ? "text-white" : "hover:bg-lienzo")}
                  >
                    {activa && <motion.span layoutId="tabla-activa" className="absolute inset-0 rounded-[3px] bg-tinta" transition={{ type: "spring", stiffness: 520, damping: 46 }} />}
                    <span className="relative font-mono text-sm font-semibold">{t.nombre}</span>
                    <span className={cn("cifra relative text-sm", activa ? "text-white/70" : "text-texto-3")}>{t.cuenta.toLocaleString("en-US")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          <div className="overflow-x-auto rounded-[3px] bg-black px-4 py-3 font-mono text-sm text-[#7EE2A8]">
            SELECT * FROM {tabla.nombre} ORDER BY {tabla.orden} DESC LIMIT {Math.max(tabla.filas.length, 1)};
          </div>
          {tabla.filas.length ? (
            <div className="overflow-x-auto rounded-[3px] border border-linea bg-white">
              <table className="w-full min-w-[720px] text-left text-sm" key={tabla.nombre}>
                <thead>
                  <tr>
                    {tabla.columnas.map((c) => (
                      <th key={c.nombre} className={cn("etiqueta-tabla h-11 border-b border-linea bg-[#F2F2F2] px-4", c.derecha && "text-right")}>
                        {c.nombre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tabla.filas.map((f, i) => {
                    const resaltada = mod && mod.id === f.id;
                    return (
                      <tr
                        key={resaltada ? `${f.id}-${mod.fecha}` : f.id}
                        onClick={() => setRegistro(f)}
                        className={cn("aparecer cursor-pointer border-b border-linea-suave transition-colors last:border-0 hover:bg-[#FAFAFA]", resaltada && "resalte relative")}
                        style={{ ["--i" as string]: i }}
                      >
                        {f.celdas.map((v, j) => (
                          <td
                            key={j}
                            className={cn(
                              "whitespace-nowrap px-4 py-3",
                              j === 0 && "font-semibold",
                              tabla.columnas[j]?.derecha && "cifra text-right font-bold",
                              resaltada && j === f.celdas.length - 1 && "font-bold text-rojo-oscuro",
                              resaltada && j === 0 && "shadow-[inset_3px_0_0_#ED1821]",
                            )}
                          >
                            <Valor v={v} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-[3px] border border-linea bg-white">
              <EstadoVacio icono="est-aprobado" titulo={`${tabla.nombre} está vacía`} texto={tabla.nombre === "cola_sap" ? "SAP responde y no hay pedidos esperando." : "Todavía no hay registros en esta sesión."} />
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {mod && (
              <motion.button
                type="button"
                key={`${mod.tabla}-${mod.id}-${mod.fecha}`}
                onClick={() => tablas.some((t) => t.nombre === mod.tabla) && setNombre(mod.tabla)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
                transition={{ duration: 0.32, ease: EASE_PISTA }}
                className="block w-full rounded-[3px] bg-rojo-suave px-5 py-4 text-left shadow-[inset_3px_0_0_#ED1821] transition-colors hover:bg-[#fbdcde]"
              >
                <span className="block font-bold">
                  Última modificación · {mod.tabla}.{mod.id}
                </span>
                <span className="mt-1 block text-texto-2">{mod.texto}</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      <PanelLateral
        abierto={Boolean(registro)}
        alCambiar={(v) => !v && setRegistro(null)}
        titulo={registro ? `${tabla.nombre}.${registro.id}` : "Registro"}
        descripcion="Registro completo · solo lectura"
        ancho="md"
      >
        {registro && (
          <dl className="divide-y divide-linea-suave bg-white">
            {Object.entries(registro.registro).map(([clave, valor]) => (
              <div key={clave} className="grid grid-cols-[140px_minmax(0,1fr)] gap-4 px-5 py-3">
                <dt className="font-mono text-sm text-texto-3">{clave}</dt>
                <dd className="break-words text-sm font-semibold">
                  <Valor v={valor} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </PanelLateral>
    </>
  );
}
