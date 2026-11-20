"use client";

import { useMemo, useState } from "react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Segmentado } from "@/components/ui/controles";
import { GraficaBarras, Leyenda, TarjetaGrafica, type Barra } from "@/components/ui/grafica";
import { useDemo } from "@/datos/demo";
import { buscarPieza, nombreCorto } from "@/datos/catalogo";
import { cifra, compacto, diasEntre, fechaCorta, horaLocal, mesLargo } from "@/lib/formato";
import { CANALES } from "@/components/pedidos/estado";
import { descargarCSV } from "@/lib/exportar";
import { cn } from "@/lib/utils";

type Periodo = "mes" | "trimestre";

export function Reportes() {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const dias = periodo === "mes" ? 30 : 90;
  const pedidos = useMemo(
    () => estado.pedidos.filter((p) => p.estado !== "rechazado" && diasEntre(p.recibido, estado.ahora) < dias),
    [estado.pedidos, estado.ahora, dias],
  );
  const diasConDatos = Math.max(1, new Set(pedidos.map((p) => p.recibido.slice(0, 10))).size);

  const top = useMemo(() => {
    const mapa = new Map<string, { monto: number; unidades: number }>();
    for (const p of pedidos) {
      for (const l of p.lineas) {
        const actual = mapa.get(l.pieza.codigo) ?? { monto: 0, unidades: 0 };
        actual.monto += l.subtotal;
        actual.unidades += l.cantidad;
        mapa.set(l.pieza.codigo, actual);
      }
    }
    return [...mapa.entries()].sort((a, b) => b[1].monto - a[1].monto).slice(0, 6);
  }, [pedidos]);
  const maxTop = top[0]?.[1].monto ?? 1;

  const clientes = useMemo(() => {
    const filas = estado.clientes
      .map((c) => {
        const propios = pedidos.filter((p) => p.tienda_id === c.id);
        const canales = propios.reduce<Record<string, number>>((s, p) => ((s[p.canal] = (s[p.canal] ?? 0) + 1), s), {});
        const principal = Object.entries(canales).sort((a, b) => b[1] - a[1])[0]?.[0];
        const venta = propios.length ? propios.reduce((s, p) => s + p.total, 0) : c.promedio_mes * (dias / 30);
        return { cliente: c, pedidos: propios.length, venta, canal: principal ? CANALES[principal as keyof typeof CANALES] : "Vendedor" };
      })
      .filter((x) => x.venta > 0 && (!x.cliente.ultimo_pedido || diasEntre(x.cliente.ultimo_pedido, estado.ahora) <= 30));
    return filas.sort((a, b) => b.venta - a.venta).slice(0, 6);
  }, [estado.clientes, pedidos, estado.ahora, dias]);

  const barras: Barra[] = Array.from({ length: 24 }, (_, h) => {
    const cuantos = pedidos.filter((p) => horaLocal(p.recibido) === h).length;
    const fuera = h < 7 || h >= 19;
    return { clave: String(h), eje: String(h), valor: cuantos / diasConDatos, tono: fuera ? "rojo" : "negro", nombre: fuera ? "Fuera de horario" : "Horario de oficina" };
  });
  const fueraPct = Math.round((pedidos.filter((p) => p.fuera_de_horario).length / Math.max(1, pedidos.length)) * 100);
  const picoNoche = [19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6].reduce((mejor, h) => (barras[h].valor > barras[mejor].valor ? h : mejor), 19);

  const inactivos = estado.clientes.filter((c) => c.ultimo_pedido && diasEntre(c.ultimo_pedido, estado.ahora) > 30).sort((a, b) => b.promedio_mes - a.promedio_mes);

  return (
    <>
      <Encabezado
        titulo="Reportes"
        subtitulo={`${mesLargo(estado.ahora)} · módulo Mayoreo · ${cifra(pedidos.length)} pedidos de la plataforma`}
        acciones={
          <>
            <Segmentado
              etiqueta="Periodo"
              valor={periodo}
              alCambiar={setPeriodo}
              opciones={[
                { valor: "mes", texto: "Este mes" },
                { valor: "trimestre", texto: "Trimestre" },
              ]}
            />
            <Boton
              onClick={() => {
                descargarCSV(`reporte-${periodo}.csv`, [
                  ["seccion", "nombre", "monto", "unidades_o_pedidos"],
                  ...top.map(([codigo, v]) => ["top_productos", codigo, v.monto.toFixed(2), v.unidades]),
                  ...clientes.map((c) => ["top_clientes", c.cliente.nombre, c.venta.toFixed(2), c.pedidos]),
                ]);
                toast("Reporte exportado", { description: "Se descargó el archivo CSV." });
              }}
            >
              Exportar
            </Boton>
          </>
        }
      />
      <div className="grid gap-6 [&>*]:min-w-0 xl:grid-cols-2">
        <TarjetaGrafica titulo="Top productos">
          <ul className="space-y-4" key={periodo}>
            {top.map(([codigo, v], i) => {
              const p = buscarPieza(codigo);
              return (
                <li key={codigo} className="aparecer" style={{ ["--i" as string]: i }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 font-semibold leading-snug">
                      {p ? nombreCorto(p) : codigo} · {p?.marca}
                    </span>
                    <span className="cifra shrink-0 text-sm font-bold">
                      RD$ {compacto(v.monto)} · {cifra(v.unidades)} und.
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 bg-[#F0F0F0]">
                    <span className={cn("trazo block h-full", i === 0 ? "bg-rojo" : "bg-tinta")} style={{ width: `${(v.monto / maxTop) * 100}%`, animationDelay: `${i * 60}ms` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </TarjetaGrafica>

        <TarjetaGrafica titulo="Top clientes">
          <div className="overflow-x-auto rounded-md border border-linea">
            <table className="w-full min-w-[460px] text-left">
              <thead>
                <tr>
                  <th className="etiqueta-tabla h-10 bg-[#F2F2F2] px-4">Cliente</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Pedidos</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-4 text-right">Venta</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-4">Canal</th>
                </tr>
              </thead>
              <tbody>
                {clientes.map((c) => (
                  <tr key={c.cliente.id} onClick={() => abrir("cliente", c.cliente.id)} className="cursor-pointer border-t border-linea-suave transition-colors hover:bg-[#FAFAFA]">
                    <td className="px-4 py-2.5">{c.cliente.nombre}</td>
                    <td className="cifra px-4 text-right">{c.pedidos || "—"}</td>
                    <td className="cifra px-4 text-right font-bold">{cifra(Math.round(c.venta))}</td>
                    <td className="px-4">{c.canal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-texto-3">Clientes fuera del piloto compran por su vendedor; su venta es el promedio mensual de SAP.</p>
        </TarjetaGrafica>

        <TarjetaGrafica
          titulo={`Pedidos por hora del día · promedio ${periodo === "mes" ? "del mes" : "del trimestre"}`}
          accion={<Leyenda elementos={[{ tono: "rojo", texto: "Fuera de horario" }, { tono: "negro", texto: "Horario de oficina" }]} />}
        >
          <GraficaBarras key={periodo} barras={barras} titulo="Pedidos por hora" formato={(n) => `${n.toFixed(2)} pedidos por día`} formatoCorto={(n) => n.toFixed(1)} etiquetas={2} cada={2} />
          <p className="mt-3 text-base text-texto-2">
            El <strong className="text-tinta">{fueraPct} %</strong> de los pedidos entra fuera de horario (7:00 p.m. – 7:00 a.m.); la hora más fuerte de la noche es la de las{" "}
            {picoNoche === 0 ? "12" : picoNoche > 12 ? picoNoche - 12 : picoNoche}:00 {picoNoche >= 12 ? "p.m." : "a.m."}
          </p>
        </TarjetaGrafica>

        <TarjetaGrafica titulo="Clientes que dejaron de comprar">
          <div className="overflow-x-auto rounded-md border border-linea">
            <table className="w-full min-w-[440px] text-left">
              <thead>
                <tr>
                  <th className="etiqueta-tabla h-10 bg-[#F2F2F2] px-4">Cliente</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-3">Último pedido</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-3 text-right">Prom./mes</th>
                  <th className="etiqueta-tabla bg-[#F2F2F2] px-4">Vendedor</th>
                </tr>
              </thead>
              <tbody>
                {inactivos.map((c, i) => (
                  <tr
                    key={c.id}
                    onClick={() => abrir("cliente", c.id)}
                    className={cn("relative cursor-pointer border-t border-linea-suave transition-colors hover:bg-[#FAFAFA]", i === 0 && "bg-rojo-suave/50")}
                  >
                    <td className="px-4 py-2.5">{c.nombre}</td>
                    <td className="whitespace-nowrap px-3">
                      <span className="block">{fechaCorta(c.ultimo_pedido!)}</span>
                      <span className="block text-sm text-texto-3">hace {diasEntre(c.ultimo_pedido!, estado.ahora)} días</span>
                    </td>
                    <td className="cifra px-3 text-right font-bold">{cifra(c.promedio_mes)}</td>
                    <td className="px-4">{c.vendedor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TarjetaGrafica>
      </div>
    </>
  );
}
