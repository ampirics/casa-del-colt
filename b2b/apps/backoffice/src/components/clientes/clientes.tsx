"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Chip, Filtro } from "@/components/ui/controles";
import { EstadoVacio, Tabla, Td, Th } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { EstadoCliente } from "./panel-cliente";
import { DialogoCliente } from "./formulario-cliente";
import { useDemo, creditoDe, esContado, vendedoresActivos, TEXTO_CONTADO } from "@/datos/demo";
import { LISTAS, TIPOS } from "@/datos/semilla";
import type { TipoCliente, TipoPago } from "@/lib/mayoreo";
import { cifra } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Vista = "todos" | "activos" | "bloqueados" | "pendientes" | "piloto";

export function Clientes() {
  const { estado } = useDemo();
  const { abrir, cliente: abierto } = usePaneles();
  const [vista, setVista] = useState<Vista>("todos");
  const [tipo, setTipo] = useState<"todos" | TipoCliente>("todos");
  const [vendedor, setVendedor] = useState("todos");
  const [lista, setLista] = useState("todas");
  const [pago, setPago] = useState<"todos" | TipoPago>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [nuevo, setNuevo] = useState(false);

  const pendientes = estado.solicitudes.filter((s) => s.estado === "pendiente" && s.tipo === "tienda_nueva");
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return estado.clientes.filter((c) => {
      if (vista === "activos" && (c.bloqueada || c.estado !== "activo")) return false;
      if (vista === "bloqueados" && !c.bloqueada) return false;
      if (vista === "piloto" && !c.piloto) return false;
      if (vista === "pendientes") return false;
      if (tipo !== "todos" && c.tipo !== tipo) return false;
      if (vendedor !== "todos" && c.vendedor !== vendedor) return false;
      if (lista !== "todas" && c.lista !== lista) return false;
      if (pago !== "todos" && c.pago !== pago) return false;
      if (q && !`${c.nombre} ${c.codigo} ${c.rnc} ${c.ciudad}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [estado.clientes, vista, tipo, vendedor, lista, pago, busqueda]);
  const mostrarPendientes = (vista === "todos" || vista === "pendientes") && tipo === "todos" && vendedor === "todos" && lista === "todas" && pago === "todos" && !busqueda;
  const vendedores = [...new Set([...vendedoresActivos(estado), ...estado.clientes.map((c) => c.vendedor)])];

  const vistas: { valor: Vista; texto: string; cuenta: number }[] = [
    { valor: "todos", texto: "Todos", cuenta: estado.clientes.length + pendientes.length },
    { valor: "activos", texto: "Activos", cuenta: estado.clientes.filter((c) => !c.bloqueada).length },
    { valor: "bloqueados", texto: "Bloqueados", cuenta: estado.clientes.filter((c) => c.bloqueada).length },
    { valor: "pendientes", texto: "Pendientes", cuenta: pendientes.length },
    { valor: "piloto", texto: "Piloto", cuenta: estado.clientes.filter((c) => c.piloto).length },
  ];

  return (
    <>
      <Encabezado
        titulo="Clientes"
        subtitulo={`${estado.clientes.length} clientes en la demo · ${estado.clientes.filter((c) => c.piloto).length} en piloto · ${pendientes.length} solicitudes pendientes`}
        acciones={
          <Boton variante="rojo" onClick={() => setNuevo(true)}>
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            Nuevo cliente
          </Boton>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {vistas.map((v) => (
          <Chip key={v.valor} activo={vista === v.valor} alCambiar={() => setVista(v.valor)} cuenta={v.cuenta}>
            {v.texto}
          </Chip>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-linea-fuerte md:block" aria-hidden="true" />
        <Filtro etiqueta="Tipo" valor={tipo} alCambiar={setTipo} opciones={[{ valor: "todos" as const, texto: "Todos" }, ...TIPOS.map((t) => ({ valor: t, texto: t }))]} />
        <Filtro etiqueta="Vendedor" valor={vendedor} alCambiar={setVendedor} opciones={[{ valor: "todos", texto: "Todos" }, ...vendedores.map((t) => ({ valor: t, texto: t }))]} />
        <Filtro etiqueta="Lista" valor={lista} alCambiar={setLista} opciones={[{ valor: "todas", texto: "Todas" }, ...LISTAS.map((t) => ({ valor: t, texto: t }))]} />
        <Filtro
          etiqueta="Pago"
          valor={pago}
          alCambiar={setPago}
          opciones={[
            { valor: "todos", texto: "Todos" },
            { valor: "credito", texto: "Crédito" },
            { valor: "contado", texto: "Contado" },
          ]}
        />
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Buscar cliente</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texto-3" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Nombre, código o RNC"
            className="h-10 w-full rounded-md border border-linea-fuerte bg-white pl-9 pr-3 text-sm font-medium placeholder:text-texto-3 hover:border-[#8F8F8F] focus:border-tinta focus:outline-none"
          />
        </label>
      </div>

      {filtrados.length === 0 && !(mostrarPendientes && pendientes.length) ? (
        <div className="rounded-md border border-linea bg-white">
          <EstadoVacio icono="nav-cuenta" titulo="Ningún cliente con estos filtros" texto="Prueba con «Todos» o busca por código o RNC." />
        </div>
      ) : (
        <Tabla minimo={980} key={`${vista}-${tipo}-${vendedor}-${lista}-${pago}`}>
          <thead>
            <tr>
              <Th>Cliente</Th>
              <Th>Tipo</Th>
              <Th>Lista</Th>
              <Th>Vendedor</Th>
              <Th alinear="der">Crédito</Th>
              <Th>Estado</Th>
              <Th className="w-20">
                <span className="sr-only">Acción</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((c, i) => {
              const credito = creditoDe(c, estado.ahora, estado.reglas);
              return (
              <tr
                key={c.id}
                tabIndex={0}
                aria-label={`Abrir la ficha de ${c.nombre}`}
                onClick={() => abrir("cliente", c.id)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    abrir("cliente", c.id);
                  }
                }}
                className={cn(
                  "aparecer cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-tinta",
                  abierto === c.id ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]",
                )}
                style={{ ["--i" as string]: Math.min(i, 10) }}
              >
                <Td>
                  <div className="font-bold leading-tight">{c.razon_social}</div>
                  <div className="text-sm text-texto-3">
                    {c.codigo} · {c.ciudad}
                  </div>
                </Td>
                <Td className="whitespace-nowrap">{c.tipo}</Td>
                <Td className="whitespace-nowrap">{c.lista}</Td>
                <Td className="whitespace-nowrap">{c.vendedor}</Td>
                <Td alinear="der">
                  {esContado(c) ? (
                    <span className="text-sm font-semibold">{TEXTO_CONTADO}</span>
                  ) : (
                    <>
                      <div className="cifra font-bold">{cifra(c.limite)}</div>
                      <div className="cifra whitespace-nowrap text-sm text-texto-3">Disponible {cifra(credito.disponible)}</div>
                    </>
                  )}
                  {credito.vencido > 0 && <div className="cifra whitespace-nowrap text-sm font-semibold text-rojo-oscuro">Vencido {cifra(credito.vencido)}</div>}
                </Td>
                <Td>
                  <span className="flex flex-wrap items-center gap-2">
                    {c.piloto && <span className="titular text-sm text-rojo-oscuro">Piloto</span>}
                    <EstadoCliente cliente={c} />
                  </span>
                </Td>
                <Td>
                  <Boton tamano="sm" onClick={(e) => (e.stopPropagation(), abrir("cliente", c.id))}>
                    Abrir
                  </Boton>
                </Td>
              </tr>
              );
            })}
            {mostrarPendientes &&
              pendientes.map((s) => (
                <tr key={s.id} className="bg-[#FFFCF5]">
                  <Td>
                    <div className="font-bold leading-tight">{s.razon_social}</div>
                    <div className="text-sm text-texto-3">
                      {s.id} · {s.direccion.split(",").pop()?.trim()}
                    </div>
                  </Td>
                  <Td className="text-texto-3">—</Td>
                  <Td className="text-texto-3">—</Td>
                  <Td className="whitespace-nowrap">{s.sugerido.vendedor}</Td>
                  <Td alinear="der" className="text-texto-3">
                    —
                  </Td>
                  <Td>
                    <Insignia tono="aviso">Pendiente</Insignia>
                  </Td>
                  <Td>
                    <Boton asChild tamano="sm">
                      <Link href={`/solicitudes?id=${s.id}`}>Revisar</Link>
                    </Boton>
                  </Td>
                </tr>
              ))}
          </tbody>
        </Tabla>
      )}
      <DialogoCliente abierto={nuevo} alCambiar={setNuevo} />
    </>
  );
}
