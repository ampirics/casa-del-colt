"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Icono, type NombreIcono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { Segmentado } from "@/components/ui/controles";
import { NumeroAnimado, Tabla, Td, Th, TituloSeccion } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { BarraApilada, GraficaBarras, Leyenda, TarjetaGrafica, type Barra } from "@/components/ui/grafica";
import { AprobacionCompacta } from "@/components/credito/aprobacion";
import { CANALES, EstadoPedidoInsignia } from "@/components/pedidos/estado";
import { useDemo, resumenDashboard } from "@/datos/demo";
import type { Canal } from "@/lib/contrato";
import { cifra, compacto, diasEntre, etiquetaHora, fechaCorta, fechaLarga, hora, horaLocal, rd, saludo, sumarMinutos, diaSemana } from "@/lib/formato";
import { NOMBRE_ROL } from "@/lib/permisos";
import { descargarCSV } from "@/lib/exportar";
import { cn } from "@/lib/utils";

type Periodo = "hoy" | "ayer" | "7";

const ICONO_CANAL: Record<Canal, NombreIcono> = { app: "nav-inicio", web: "nav-buscar", whatsapp: "nav-chat" };
const NOMBRE_CANAL: Record<Canal, string> = { app: "App móvil", web: "Portal web", whatsapp: "WhatsApp" };
const TONO_CANAL = { app: "negro", web: "gris", whatsapp: "rojo" } as const;

function Indicador({
  href,
  icono,
  titulo,
  valor,
  detalle,
  tono = "blanco",
  formato = cifra,
  i,
  prefijo,
  className,
}: {
  href: string;
  icono: NombreIcono;
  titulo: string;
  valor: number;
  detalle: string;
  tono?: "blanco" | "negro" | "rojo";
  formato?: (n: number) => string;
  i: number;
  prefijo?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "aparecer group relative flex min-h-[156px] flex-col rounded-md border p-5 transition-[transform,box-shadow,border-color] duration-200 ease-pista hover:-translate-y-0.5 hover:shadow-flotante",
        tono === "blanco" && "border-linea bg-white hover:border-[#BDBDBD]",
        tono === "negro" && "zona-oscura border-black bg-black text-white",
        tono === "rojo" && "border-rojo-fuerte bg-rojo-fuerte text-white",
        className,
      )}
      style={{ ["--i" as string]: i }}
    >
      <span className="flex items-center gap-2.5 text-base font-semibold">
        <Icono nombre={icono} className={cn("h-7 w-7", tono !== "blanco" && "text-white")} />
        {titulo}
      </span>
      <span className="titular mt-4 flex items-baseline gap-1.5 whitespace-nowrap leading-none">
        {prefijo && <span className="text-xl">{prefijo}</span>}
        <NumeroAnimado valor={valor} formato={formato} className="cifra text-[34px]" />
      </span>
      <span className={cn("mt-3 text-sm leading-snug", tono === "blanco" ? "text-texto-2" : "text-white/85")}>{detalle}</span>
      <ArrowRight className={cn("absolute right-5 top-5 h-4 w-4 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100", tono === "blanco" ? "text-texto-3" : "text-white")} />
    </Link>
  );
}

export function Dashboard() {
  const { estado } = useDemo();
  const { abrir } = usePaneles();
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const r = resumenDashboard(estado);
  const nombre = estado.cuenta.nombre.split(" ")[0];

  const referencia = periodo === "ayer" ? sumarMinutos(estado.ahora, -24 * 60) : estado.ahora;
  const vigentes = estado.pedidos.filter((p) => p.estado !== "rechazado");

  const barras: Barra[] = useMemo(() => {
    if (periodo === "7") {
      return Array.from({ length: 7 }, (_, i) => {
        const dia = sumarMinutos(estado.ahora, -(6 - i) * 24 * 60);
        const monto = vigentes.filter((p) => diasEntre(p.recibido, dia) === 0).reduce((s, p) => s + p.total, 0);
        return { clave: dia, eje: i === 6 ? "Hoy" : diaSemana(dia).slice(0, 3), valor: monto, tono: "negro", nombre: fechaCorta(dia) } satisfies Barra;
      });
    }
    const hActual = periodo === "hoy" ? horaLocal(estado.ahora) : 23;
    return Array.from({ length: 24 }, (_, h) => {
      const monto = vigentes.filter((p) => diasEntre(p.recibido, referencia) === 0 && horaLocal(p.recibido) === h).reduce((s, p) => s + p.total, 0);
      const fuera = h < 7 || h >= 19;
      return {
        clave: String(h),
        eje: etiquetaHora(h),
        valor: monto,
        tono: fuera ? "rojo" : "negro",
        nombre: fuera ? "Fuera de horario" : "Horario de oficina",
        vacia: h > hActual,
      } satisfies Barra;
    });
  }, [periodo, vigentes, referencia, estado.ahora]);

  const delDia = vigentes.filter((p) => diasEntre(p.recibido, referencia) === 0);
  const ventas = periodo === "7" ? barras.reduce((s, b) => s + b.valor, 0) : delDia.reduce((s, p) => s + p.total, 0);
  const pedidosPeriodo = periodo === "7" ? vigentes.filter((p) => diasEntre(p.recibido, estado.ahora) <= 6).length : delDia.length;
  const conFoto = r.devolucionesAbiertas.filter((d) => d.foto).length;
  const activas = r.tiendas.filter((t) => t.semana > 0).length;
  const canales = (Object.keys(r.porCanal) as Canal[]).map((c) => ({ canal: c, ...r.porCanal[c] }));
  const totalCanal = canales.reduce((s, c) => s + c.total, 0) || 1;
  const demanda = [...estado.demanda].sort((a, b) => b.veces - a.veces).slice(0, 4);

  return (
    <>
      <Encabezado
        titulo={`${saludo(estado.ahora)}, ${nombre}`}
        subtitulo={`${fechaLarga(estado.ahora)} · ${hora(estado.ahora)} · ${estado.cuenta.titulo || NOMBRE_ROL[estado.cuenta.rol]}`}
        acciones={
          <>
            <Segmentado
              etiqueta="Periodo"
              valor={periodo}
              alCambiar={setPeriodo}
              opciones={[
                { valor: "hoy", texto: "Hoy" },
                { valor: "ayer", texto: "Ayer" },
                { valor: "7", texto: "7 días" },
              ]}
            />
            <Boton
              onClick={() => {
                descargarCSV(`ventas-${periodo}.csv`, [["periodo", "eje", "monto"], ...barras.filter((b) => !b.vacia).map((b) => [periodo, b.eje, b.valor.toFixed(2)])]);
                toast("Resumen exportado", { description: "Se descargó el archivo CSV." });
              }}
            >
              Exportar
            </Boton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-[1.35fr_1fr_1fr_1fr_1fr]">
        <Indicador
          i={0}
          className="sm:col-span-2 xl:col-span-1"
          href="/pedidos"
          icono="nav-pagar"
          titulo={periodo === "hoy" ? "Ventas de hoy" : periodo === "ayer" ? "Ventas de ayer" : "Ventas, 7 días"}
          valor={ventas}
          prefijo="RD$"
          formato={(n) => cifra(Math.round(n))}
          detalle={
            periodo === "hoy" && r.variacion !== null
              ? `${r.variacion >= 0 ? "+" : "−"}${Math.abs(Math.round(r.variacion))} % vs. ${diaSemana(estado.ahora)} pasado · ${pedidosPeriodo} pedidos`
              : `${pedidosPeriodo} pedidos`
          }
        />
        <Indicador
          i={1}
          href="/pedidos"
          tono="negro"
          icono="nav-notificaciones"
          titulo="Fuera de horario anoche"
          valor={r.anoche.length}
          detalle={`Entre 7:00 p.m. y 7:00 a.m. · ${rd(Math.round(r.montoAnoche))}`}
        />
        <Indicador i={2} href="/credito" tono="rojo" icono="est-credito-espera" titulo="Por aprobar" valor={r.espera.length} detalle={`${rd(Math.round(r.montoEspera))} en espera de crédito`} />
        <Indicador
          i={3}
          href="/devoluciones"
          icono="nav-devolucion"
          titulo="Devoluciones abiertas"
          valor={r.devolucionesAbiertas.length}
          detalle={`${conFoto} con foto por revisar`}
        />
        <Indicador
          i={4}
          href="/clientes"
          icono="nav-cuenta"
          titulo="Tiendas piloto activas"
          valor={activas}
          formato={(n) => `${Math.round(n)} de ${r.tiendas.length}`}
          detalle={activas === r.tiendas.length ? "Todas pidieron esta semana" : `${r.tiendas.length - activas} sin pedidos esta semana`}
        />
      </div>

      <div className="mt-6 grid gap-6 [&>*]:min-w-0 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <TarjetaGrafica
          titulo={periodo === "7" ? "Ventas de los últimos 7 días" : `Ventas de ${periodo === "hoy" ? "hoy" : "ayer"} por hora`}
          accion={periodo !== "7" && <Leyenda elementos={[{ tono: "rojo", texto: "Fuera de horario" }, { tono: "negro", texto: "Horario de oficina" }]} />}
        >
          <GraficaBarras
            key={periodo}
            barras={barras}
            titulo="Ventas por hora"
            formato={(n) => rd(Math.round(n))}
            formatoCorto={compacto}
            cada={periodo === "7" ? 1 : 1}
          />
        </TarjetaGrafica>

        <TarjetaGrafica titulo={`Pedidos por canal · ${periodo === "hoy" ? "hoy" : periodo === "ayer" ? "ayer" : "7 días"}`}>
          <BarraApilada etiqueta="Pedidos por canal" partes={canales.map((c) => ({ clave: c.canal, valor: c.total, tono: TONO_CANAL[c.canal], nombre: NOMBRE_CANAL[c.canal] }))} />
          <ul className="mt-4 divide-y divide-linea-suave">
            {canales.map((c) => (
              <li key={c.canal} className="flex items-center gap-3 py-3.5">
                <span className={cn("h-3 w-3 shrink-0 rounded-[2px]", c.canal === "app" ? "bg-tinta" : c.canal === "web" ? "bg-[#8A8A8A]" : "bg-rojo")} aria-hidden="true" />
                <Icono nombre={ICONO_CANAL[c.canal]} className="h-7 w-7" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-tight">{NOMBRE_CANAL[c.canal]}</div>
                  <div className="text-sm text-texto-3">{c.fuera} fuera de horario</div>
                </div>
                <span className="cifra text-sm text-texto-2">{Math.round((c.total / totalCanal) * 100)} %</span>
                <NumeroAnimado valor={c.total} formato={(n) => cifra(Math.round(n))} className="titular cifra w-8 text-right text-2xl" />
              </li>
            ))}
          </ul>
        </TarjetaGrafica>
      </div>

      <div className="mt-8 grid gap-6 [&>*]:min-w-0 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <section>
          <TituloSeccion
            accion={
              <Link href="/pedidos" className="text-sm font-bold italic underline-offset-4 hover:underline">
                Ver los {r.anoche.length}
              </Link>
            }
          >
            {r.anoche.length} pedidos fuera de horario anoche
          </TituloSeccion>
          <Tabla minimo={620}>
            <thead>
              <tr>
                <Th>Hora</Th>
                <Th>Tienda</Th>
                <Th>Canal</Th>
                <Th alinear="der">Total</Th>
                <Th>Estado</Th>
              </tr>
            </thead>
            <tbody>
              {r.anoche.slice(0, 6).map((p, i) => (
                <tr key={p.id} onClick={() => abrir("pedido", p.id)} className="aparecer cursor-pointer transition-colors hover:bg-[#FAFAFA]" style={{ ["--i" as string]: i }}>
                  <Td className="whitespace-nowrap">{hora(p.recibido)}</Td>
                  <Td className="whitespace-nowrap">{p.tienda}</Td>
                  <Td>{CANALES[p.canal]}</Td>
                  <Td alinear="der" className="cifra font-bold">
                    {cifra(p.total)}
                  </Td>
                  <Td>
                    <EstadoPedidoInsignia pedido={p} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </section>

        <section>
          <TituloSeccion>{r.espera.length ? `${r.espera.length} por aprobar` : "Nada por aprobar"}</TituloSeccion>
          <ul className="space-y-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {r.espera.map((p) => (
                <AprobacionCompacta key={p.id} pedido={p} />
              ))}
            </AnimatePresence>
          </ul>
          {!r.espera.length && (
            <p className="entrar rounded-md border border-dashed border-linea-fuerte bg-white px-4 py-8 text-center text-texto-2">
              Crédito está al día. Los pedidos nuevos sobre el límite aparecen aquí.
            </p>
          )}
        </section>
      </div>

      <div className="mt-8 grid gap-6 [&>*]:min-w-0 xl:grid-cols-2">
        <section>
          <TituloSeccion>Tiendas del piloto</TituloSeccion>
          <Tabla minimo={520}>
            <thead>
              <tr>
                <Th>Tienda</Th>
                <Th>Vendedor</Th>
                <Th alinear="der">Semana</Th>
                <Th>Estado</Th>
              </tr>
            </thead>
            <tbody>
              {r.tiendas.map(({ cliente, semana }) => (
                <tr key={cliente.id} onClick={() => abrir("cliente", cliente.id)} className="cursor-pointer transition-colors hover:bg-[#FAFAFA]">
                  <Td>
                    <div className="font-bold leading-tight">{cliente.nombre}</div>
                    <div className="text-sm text-texto-3">{cliente.ciudad}</div>
                  </Td>
                  <Td className="whitespace-nowrap">{cliente.vendedor}</Td>
                  <Td alinear="der" className="cifra">
                    {semana}
                  </Td>
                  <Td>
                    {cliente.bloqueada ? (
                      <Insignia tono="alerta">Bloqueada por atraso</Insignia>
                    ) : cliente.pago === "contado" ? (
                      <Insignia tono="aviso">Contado</Insignia>
                    ) : (
                      <Insignia tono="exito">Activa</Insignia>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </section>
        <section>
          <TituloSeccion
            accion={
              <Link href="/demanda" className="text-sm font-bold italic underline-offset-4 hover:underline">
                Ver todo
              </Link>
            }
          >
            Demanda no atendida
          </TituloSeccion>
          <Tabla minimo={520}>
            <thead>
              <tr>
                <Th>Pieza</Th>
                <Th alinear="der">Veces</Th>
                <Th alinear="der">Tiendas</Th>
                <Th>Motivo</Th>
              </tr>
            </thead>
            <tbody>
              {demanda.map((d) => (
                <tr key={d.id}>
                  <Td>{d.descripcion}</Td>
                  <Td alinear="der" className="cifra">
                    {d.veces}
                  </Td>
                  <Td alinear="der" className="cifra">
                    {d.tiendas}
                  </Td>
                  <Td className={cn("whitespace-nowrap", d.motivo === "no_vendemos" && "font-bold text-rojo-oscuro")}>
                    {d.motivo === "no_vendemos" ? `No vendemos ${d.marca}` : d.motivo === "sin_existencia" ? "Sin existencia" : "No en catálogo"}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        </section>
      </div>
    </>
  );
}
