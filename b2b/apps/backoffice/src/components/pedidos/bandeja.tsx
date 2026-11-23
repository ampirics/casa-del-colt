"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Moon, Search, X } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Casilla, Chip, Consejo, Filtro } from "@/components/ui/controles";
import { Icono } from "@/components/marca/icono";
import { EstadoVacio, Tabla, Td, Th } from "@/components/ui/datos";
import { Insignia, Punto } from "@/components/ui/insignia";
import { CANALES, ESTADOS, EstadoPedidoInsignia, EstadoSAPCelda, estadoSAPDe, etiquetaEstado, TEXTO_SAP } from "./estado";
import { useDemo, contadores } from "@/datos/demo";
import { enDuarte } from "@/datos/catalogo";
import type { Canal, EstadoPedido } from "@/lib/contrato";
import type { PedidoBO } from "@/lib/mayoreo";
import { cifra, cuando, diasEntre, hora } from "@/lib/formato";
import { descargarCSV } from "@/lib/exportar";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA, transicion } from "@/lib/movimiento";

const POR_PAGINA = 12;

type Periodo = "hoy" | "7" | "todo";

function llevaTodo(p: PedidoBO) {
  return p.motivo_espera === "todo_el_stock" || p.lineas.some((l) => !l.por_confirmar && enDuarte(l.pieza.codigo) === l.cantidad);
}

export function SAPChip() {
  const { estado } = useDemo();
  const cola = estado.pedidos.filter((p) => p.en_cola).length;
  const tipo = estado.sap.estado === "en_linea" ? "ok" : estado.sap.estado === "lento" ? "aviso" : "error";
  return (
    <Link
      href="/bitacora"
      className={cn(
        "inline-flex h-11 items-center gap-2.5 rounded-md px-4 text-sm font-bold transition-colors",
        tipo === "ok" && "bg-exito-suave text-exito hover:bg-[#d5eedd]",
        tipo === "aviso" && "bg-aviso-suave text-aviso hover:bg-[#fbe8bd]",
        tipo === "error" && "bg-rojo-suave text-rojo-oscuro hover:bg-[#fbd5d7]",
      )}
    >
      <Punto tipo={tipo} vivo={tipo !== "ok"} />
      {TEXTO_SAP[estado.sap.estado]} · {cola ? `${cola} en cola` : "cola vacía"}
    </Link>
  );
}

export function BandejaPedidos() {
  const { estado, enviar } = useDemo();
  const { abrir, pedido: abierto, fijarLista } = usePaneles();
  const [canal, setCanal] = useState<"todos" | Canal>("todos");
  const [estadoF, setEstadoF] = useState<"todos" | EstadoPedido>("todos");
  const [periodo, setPeriodo] = useState<Periodo>("7");
  const [fuera, setFuera] = useState(false);
  const [espera, setEspera] = useState(false);
  const [porConfirmar, setPorConfirmar] = useState(false);
  const [todoStock, setTodoStock] = useState(false);
  const [conVendedor, setConVendedor] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [moviendo, setMoviendo] = useState(false);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return estado.pedidos.filter((p) => {
      if (canal !== "todos" && p.canal !== canal) return false;
      if (estadoF !== "todos" && p.estado !== estadoF) return false;
      if (periodo === "hoy" && diasEntre(p.recibido, estado.ahora) !== 0) return false;
      if (periodo === "7" && diasEntre(p.recibido, estado.ahora) > 6) return false;
      if (fuera && !p.fuera_de_horario) return false;
      if (espera && p.estado !== "en_espera_de_credito") return false;
      if (porConfirmar && !p.lineas.some((l) => l.por_confirmar)) return false;
      if (todoStock && !llevaTodo(p)) return false;
      if (conVendedor && !p.tomado_por) return false;
      if (q && !`${p.id} ${p.tienda}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [estado.pedidos, estado.ahora, canal, estadoF, periodo, fuera, espera, porConfirmar, todoStock, conVendedor, busqueda]);

  const firma = [canal, estadoF, periodo, fuera, espera, porConfirmar, todoStock, conVendedor, busqueda].join("|");
  useEffect(() => {
    setPagina(1);
    setSeleccion([]);
  }, [firma]);
  useEffect(() => {
    fijarLista(filtrados.map((p) => p.id));
  }, [filtrados, fijarLista]);
  useEffect(() => () => fijarLista([]), [fijarLista]);

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const visibles = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const hoy = estado.pedidos.filter((p) => diasEntre(p.recibido, estado.ahora) === 0);
  const hayFiltros = firma !== ["todos", "todos", "7", false, false, false, false, false, ""].join("|");
  const todosMarcados = visibles.length > 0 && visibles.every((p) => seleccion.includes(p.id));
  const seleccionados = estado.pedidos.filter((p) => seleccion.includes(p.id));
  const aprobados = seleccionados.filter((p) => p.estado === "aprobado");
  const puedeMover = ["lcdc-almacen", "lcdc-gerencia", "ampirics-admin"].includes(estado.cuenta.rol);

  function limpiar() {
    setCanal("todos");
    setEstadoF("todos");
    setPeriodo("7");
    setFuera(false);
    setEspera(false);
    setPorConfirmar(false);
    setTodoStock(false);
    setConVendedor(false);
    setBusqueda("");
  }

  function exportar(lista: PedidoBO[]) {
    descargarCSV(`pedidos-${estado.ahora.slice(0, 10)}.csv`, [
      ["pedido", "recibido", "tienda", "canal", "tomado_por", "descuento_pct", "lineas", "total", "estado", "sap"],
      ...lista.map((p) => [p.id, p.recibido, p.tienda, CANALES[p.canal], p.tomado_por ?? "", p.descuento_pct ?? "", p.lineas.length, p.total.toFixed(2), etiquetaEstado(p).texto, estadoSAPDe(p).texto]),
    ]);
    toast(`${lista.length} pedidos exportados`, { description: "Se descargó el archivo CSV." });
  }

  const cuentas = contadores(estado);

  return (
    <>
      <Encabezado
        titulo="Bandeja de pedidos"
        subtitulo={`${hoy.length} pedidos hoy · ${hoy.filter((p) => p.fuera_de_horario).length} entraron fuera de horario · ${cuentas.aprobaciones} esperan crédito`}
        acciones={
          <>
            <SAPChip />
            <Boton onClick={() => exportar(filtrados)}>Exportar</Boton>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Buscar pedido o tienda</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texto-3" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Pedido o tienda"
            className="h-10 w-full rounded-md border border-linea-fuerte bg-white pl-9 pr-9 text-sm font-medium placeholder:text-texto-3 hover:border-[#8F8F8F] focus:border-tinta focus:outline-none"
          />
          {busqueda && (
            <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar búsqueda" className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-texto-3 hover:text-tinta">
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        <Filtro
          etiqueta="Canal"
          valor={canal}
          alCambiar={setCanal}
          opciones={[
            { valor: "todos", texto: "Todos" },
            { valor: "app", texto: "App" },
            { valor: "web", texto: "Web" },
            { valor: "whatsapp", texto: "WhatsApp" },
          ]}
        />
        <Filtro
          etiqueta="Estado"
          valor={estadoF}
          alCambiar={setEstadoF}
          opciones={[{ valor: "todos" as const, texto: "Todos" }, ...(Object.keys(ESTADOS) as EstadoPedido[]).map((e) => ({ valor: e, texto: ESTADOS[e].texto }))]}
        />
        <Chip activo={fuera} alCambiar={setFuera}>
          Fuera de horario
        </Chip>
        <Chip activo={espera} alCambiar={setEspera} cuenta={cuentas.aprobaciones}>
          En espera de crédito
        </Chip>
        <Chip activo={porConfirmar} alCambiar={setPorConfirmar}>
          Con líneas por confirmar
        </Chip>
        <Chip activo={todoStock} alCambiar={setTodoStock}>
          Se lleva todo el stock
        </Chip>
        <Chip activo={conVendedor} alCambiar={setConVendedor}>
          Tomados por vendedor
        </Chip>
        <Filtro
          etiqueta="Periodo"
          valor={periodo}
          alCambiar={setPeriodo}
          opciones={[
            { valor: "7", texto: "Últimos 7 días" },
            { valor: "hoy", texto: "Hoy" },
            { valor: "todo", texto: "Todo" },
          ]}
        />
        <AnimatePresence>
          {hayFiltros && (
            <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={transicion.normal}>
              <Boton variante="fantasma" tamano="sm" onClick={limpiar}>
                Limpiar filtros
              </Boton>
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {seleccion.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.16 } }}
            transition={{ duration: 0.26, ease: EASE_PISTA }}
            className="sticky top-16 z-20 overflow-hidden lg:top-0"
          >
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-tinta px-4 py-3 text-white" role="region" aria-label="Acciones con la selección">
              <span className="font-bold">
                {seleccion.length} seleccionado{seleccion.length === 1 ? "" : "s"}
              </span>
              <span className="ml-auto flex flex-wrap gap-2">
                {puedeMover && aprobados.length > 0 && (
                  <Boton
                    variante="rojo"
                    tamano="sm"
                    cargando={moviendo}
                    onClick={async () => {
                      setMoviendo(true);
                      await esperar(500);
                      for (const p of aprobados) enviar({ tipo: "pedido/estado", id: p.id, estado: "en_preparacion" });
                      setMoviendo(false);
                      setSeleccion([]);
                      toast(`${aprobados.length} pedidos pasaron a preparación`, { description: "Almacén Duarte." });
                    }}
                  >
                    Pasar a preparación ({aprobados.length})
                  </Boton>
                )}
                <Boton variante="oscuro" tamano="sm" onClick={() => exportar(seleccionados)}>
                  Exportar
                </Boton>
                <Boton variante="oscuro" tamano="sm" onClick={() => setSeleccion([])}>
                  Quitar selección
                </Boton>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {estado.sap.estado === "caido" && (
        <div className="entrar mb-4 flex flex-wrap items-center gap-3 rounded-md bg-black px-5 py-4 text-white">
          <span className="font-bold">SAP no responde.</span>
          <span className="text-white/75">Los pedidos nuevos quedan en la cola y entran solos cuando SAP vuelva.</span>
          <Boton asChild variante="rojo" tamano="sm" className="ml-auto">
            <Link href="/bitacora">Ver bitácora SAP</Link>
          </Boton>
        </div>
      )}

      {filtrados.length === 0 ? (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio
            icono="nav-carrito"
            titulo="No hay pedidos con estos filtros"
            texto="Prueba con todos los canales o amplía el periodo."
            accion={
              <Boton variante="primario" onClick={limpiar}>
                Limpiar filtros
              </Boton>
            }
          />
        </div>
      ) : (
        <Tabla minimo={1000} key={`${firma}-${pagina}`}>
          <thead>
            <tr>
              <Th className="w-12">
                <Casilla
                  marcada={todosMarcados}
                  etiqueta="Seleccionar los pedidos de esta página"
                  alCambiar={(v) => setSeleccion(v ? [...new Set([...seleccion, ...visibles.map((p) => p.id)])] : seleccion.filter((id) => !visibles.some((p) => p.id === id)))}
                />
              </Th>
              <Th>Pedido</Th>
              <Th>Recibido</Th>
              <Th>Tienda</Th>
              <Th>Canal</Th>
              <Th alinear="der">Lín.</Th>
              <Th alinear="der">Total</Th>
              <Th>Estado</Th>
              <Th>SAP</Th>
              <Th className="w-20">
                <span className="sr-only">Acción</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((p, i) => {
              const activo = abierto === p.id;
              const marcado = seleccion.includes(p.id);
              return (
                <tr
                  key={p.id}
                  onClick={() => abrir("pedido", p.id)}
                  className={cn(
                    "aparecer group relative cursor-pointer transition-colors duration-150",
                    activo ? "bg-rojo-suave/60" : marcado ? "bg-[#F7F7F7]" : "hover:bg-[#FAFAFA]",
                  )}
                  style={{ ["--i" as string]: Math.min(i, 10) }}
                >
                  <Td className="relative" onClick={(e) => e.stopPropagation()}>
                    {activo && <motion.span layoutId="fila-activa" className="absolute inset-y-0 left-0 w-[3px] bg-rojo" transition={transicion.resorte} />}
                    <Casilla marcada={marcado} etiqueta={`Seleccionar ${p.id}`} alCambiar={(v) => setSeleccion(v ? [...seleccion, p.id] : seleccion.filter((x) => x !== p.id))} />
                  </Td>
                  <Td className="whitespace-nowrap font-medium">{p.id}</Td>
                  <Td className={cn("whitespace-nowrap", p.fuera_de_horario && "font-bold text-rojo-oscuro")}>
                    <span className="inline-flex items-center gap-1.5">
                      {p.fuera_de_horario && <Moon className="h-3.5 w-3.5" aria-label="Fuera de horario" />}
                      {diasEntre(p.recibido, estado.ahora) === 0 ? hora(p.recibido) : cuando(p.recibido, estado.ahora)}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">{p.tienda}</Td>
                  <Td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {CANALES[p.canal]}
                      {p.tomado_por && (
                        <Consejo texto={`Tomado por ${p.tomado_por}${p.descuento_pct ? ` · descuento ${p.descuento_pct} %` : ""}`}>
                          <span className="inline-flex" aria-label={`Tomado por ${p.tomado_por}`}>
                            <Icono nombre="nav-vendedor" className="h-5 w-5" />
                          </span>
                        </Consejo>
                      )}
                    </span>
                  </Td>
                  <Td alinear="der" className="cifra">
                    {p.lineas.length}
                  </Td>
                  <Td alinear="der" className="cifra whitespace-nowrap font-bold">
                    {cifra(p.total)}
                  </Td>
                  <Td>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <EstadoPedidoInsignia pedido={p} />
                      {p.descuento_estado === "por_aprobar" && (
                        <Insignia tono="aviso" punto={false}>
                          Descuento por aprobar
                        </Insignia>
                      )}
                    </span>
                  </Td>
                  <Td>
                    <EstadoSAPCelda pedido={p} />
                  </Td>
                  <Td>
                    <Boton
                      tamano="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        abrir("pedido", p.id);
                      }}
                    >
                      Abrir
                    </Boton>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Tabla>
      )}

      {filtrados.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-texto-2">
            Mostrando {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, filtrados.length)} de {filtrados.length}
          </p>
          {paginas > 1 && (
            <nav className="flex items-center gap-1" aria-label="Páginas">
              <Boton tamano="icono-sm" aria-label="Página anterior" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Boton>
              {Array.from({ length: paginas }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === paginas || Math.abs(n - pagina) <= 1)
                .map((n, i, lista) => (
                  <span key={n} className="flex items-center gap-1">
                    {i > 0 && n - lista[i - 1] > 1 && <span className="px-1 text-texto-3">…</span>}
                    <button
                      type="button"
                      onClick={() => setPagina(n)}
                      aria-current={n === pagina ? "page" : undefined}
                      className={cn(
                        "cifra relative h-9 min-w-9 rounded-md border px-2 text-sm font-bold transition-colors after:absolute after:-inset-1 after:content-['']",
                        n === pagina ? "border-tinta bg-tinta text-white" : "border-linea-fuerte bg-white hover:border-tinta",
                      )}
                    >
                      {n}
                    </button>
                  </span>
                ))}
              <Boton tamano="icono-sm" aria-label="Página siguiente" disabled={pagina === paginas} onClick={() => setPagina(pagina + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Boton>
            </nav>
          )}
        </div>
      )}

    </>
  );
}
