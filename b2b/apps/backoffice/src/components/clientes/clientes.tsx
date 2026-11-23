"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Chip, Etiqueta, Filtro, Interruptor, Selector } from "@/components/ui/controles";
import { EstadoVacio, Tabla, Td, Th } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { EstadoCliente } from "./panel-cliente";
import { useDemo } from "@/datos/demo";
import { LISTAS, TIPOS, VENDEDORES } from "@/datos/semilla";
import type { Cliente, TipoCliente } from "@/lib/mayoreo";
import { cifra } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";

type Vista = "todos" | "activos" | "bloqueados" | "pendientes" | "piloto";

function DialogoNuevo({ abierto, alCambiar }: { abierto: boolean; alCambiar: (v: boolean) => void }) {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const vacio = { razon: "", rnc: "", ciudad: "", tipo: "Mayorista B" as TipoCliente, lista: "Mayoreo 3", vendedor: VENDEDORES[0], limite: "100000", blanca: false };
  const [d, setD] = useState(vacio);
  const [guardando, setGuardando] = useState(false);
  const rncValido = /^\d-\d{2}-\d{5}-\d$/.test(d.rnc.trim()) || /^\d{9}$/.test(d.rnc.replace(/-/g, ""));
  const listo = d.razon.trim().length > 3 && rncValido && d.ciudad.trim().length > 1;

  async function crear() {
    setGuardando(true);
    await esperar(800);
    const numero = Math.max(...estado.clientes.map((c) => Number(c.codigo.replace("C-", "")))) + 1;
    const codigo = `C-${String(numero).padStart(5, "0")}`;
    const nombre = d.razon.replace(/,?\s*(SRL|EIRL|SA|SAS)\.?$/i, "").trim();
    const limite = Number(d.limite.replace(/[^\d]/g, "")) || 0;
    const cliente: Cliente = {
      id: `nuevo-${numero}`,
      codigo,
      nombre,
      razon_social: d.razon.trim(),
      rnc: d.rnc.trim(),
      direccion: "",
      ciudad: d.ciudad.trim(),
      correo: "",
      tipo: d.tipo,
      lista: d.lista,
      vendedor: d.vendedor,
      ruta_vendedor: "",
      limite,
      usado: 0,
      plazo_dias: limite ? 30 : 0,
      bloqueada: false,
      piloto: d.blanca,
      lista_blanca: d.blanca,
      bloqueo_automatico: true,
      pide_sin_vendedor: true,
      estado: "activo",
      usuarios: [],
      facturas: [],
      ultimo_pedido: null,
      promedio_mes: 0,
    };
    enviar({ tipo: "cliente/nuevo", cliente });
    setGuardando(false);
    alCambiar(false);
    setD(vacio);
    toast(`${nombre} creado en SAP`, { description: `Socio de negocio ${codigo} con ${d.lista} y vendedor ${d.vendedor}.` });
    abrir("cliente", cliente.id);
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      ancho="lg"
      titulo="Nuevo cliente"
      descripcion="Se crea como socio de negocio en SAP con su lista de precios y su vendedor."
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" disabled={!listo} cargando={guardando} onClick={crear}>
            Crear en SAP
          </Boton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Etiqueta htmlFor="n-razon">Razón social</Etiqueta>
          <Campo id="n-razon" value={d.razon} onChange={(e) => setD({ ...d, razon: e.target.value })} placeholder="Repuestos La Unión, SRL" />
        </div>
        <div>
          <Etiqueta htmlFor="n-rnc">RNC</Etiqueta>
          <Campo
            id="n-rnc"
            value={d.rnc}
            onChange={(e) => setD({ ...d, rnc: e.target.value })}
            placeholder="1-31-00000-0"
            className="cifra"
            aria-invalid={d.rnc.length > 0 && !rncValido}
          />
          {d.rnc.length > 0 && !rncValido && <p className="mt-1.5 text-sm text-rojo-oscuro">El RNC tiene 9 dígitos, por ejemplo 1-31-48207-5.</p>}
        </div>
        <div>
          <Etiqueta htmlFor="n-ciudad">Ciudad</Etiqueta>
          <Campo id="n-ciudad" value={d.ciudad} onChange={(e) => setD({ ...d, ciudad: e.target.value })} placeholder="Santiago" />
        </div>
        <div>
          <Etiqueta htmlFor="n-tipo">Tipo de cliente</Etiqueta>
          <Selector id="n-tipo" value={d.tipo} onChange={(e) => setD({ ...d, tipo: e.target.value as TipoCliente })}>
            {TIPOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="n-lista">Lista de precios</Etiqueta>
          <Selector id="n-lista" value={d.lista} onChange={(e) => setD({ ...d, lista: e.target.value })}>
            {LISTAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="n-vendedor">Vendedor asignado</Etiqueta>
          <Selector id="n-vendedor" value={d.vendedor} onChange={(e) => setD({ ...d, vendedor: e.target.value })}>
            {VENDEDORES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor="n-limite">Límite inicial (RD$)</Etiqueta>
          <Campo id="n-limite" inputMode="numeric" className="cifra" value={d.limite} onChange={(e) => setD({ ...d, limite: e.target.value })} />
        </div>
      </div>
      <div className="mt-5 flex items-start gap-4 border-t border-linea-suave pt-4">
        <div className="flex-1">
          <div className="font-bold">Agregar a la lista blanca del piloto</div>
          <p className="text-sm text-texto-2">Puede pedir aunque el modo piloto esté en «solo lista blanca».</p>
        </div>
        <Interruptor etiqueta="Agregar a la lista blanca" activo={d.blanca} alCambiar={(v) => setD({ ...d, blanca: v })} />
      </div>
    </Dialogo>
  );
}

export function Clientes() {
  const { estado } = useDemo();
  const { abrir, cliente: abierto } = usePaneles();
  const [vista, setVista] = useState<Vista>("todos");
  const [tipo, setTipo] = useState<"todos" | TipoCliente>("todos");
  const [vendedor, setVendedor] = useState("todos");
  const [lista, setLista] = useState("todas");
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
      if (q && !`${c.nombre} ${c.codigo} ${c.rnc} ${c.ciudad}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [estado.clientes, vista, tipo, vendedor, lista, busqueda]);
  const mostrarPendientes = (vista === "todos" || vista === "pendientes") && tipo === "todos" && vendedor === "todos" && lista === "todas" && !busqueda;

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
        <Filtro etiqueta="Vendedor" valor={vendedor} alCambiar={setVendedor} opciones={[{ valor: "todos", texto: "Todos" }, ...VENDEDORES.map((t) => ({ valor: t, texto: t }))]} />
        <Filtro etiqueta="Lista" valor={lista} alCambiar={setLista} opciones={[{ valor: "todas", texto: "Todas" }, ...LISTAS.map((t) => ({ valor: t, texto: t }))]} />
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
        <Tabla minimo={900} key={`${vista}-${tipo}-${vendedor}-${lista}`}>
          <thead>
            <tr>
              <Th>Cliente</Th>
              <Th>Tipo</Th>
              <Th>Lista</Th>
              <Th>Vendedor</Th>
              <Th alinear="der">Límite</Th>
              <Th>Estado</Th>
              <Th className="w-20">
                <span className="sr-only">Acción</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((c, i) => (
              <tr
                key={c.id}
                onClick={() => abrir("cliente", c.id)}
                className={cn("aparecer cursor-pointer transition-colors", abierto === c.id ? "bg-rojo-suave/60" : "hover:bg-[#FAFAFA]")}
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
                <Td alinear="der" className="cifra font-bold">
                  {c.limite ? cifra(c.limite) : "Sin crédito"}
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
            ))}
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
      <DialogoNuevo abierto={nuevo} alCambiar={setNuevo} />
    </>
  );
}
