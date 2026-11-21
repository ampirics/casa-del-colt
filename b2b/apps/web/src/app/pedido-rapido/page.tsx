"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Icono } from "@/components/marca/icono";
import { Boton } from "@/components/ui/boton";
import { AvisoBloque, Titulo } from "@/components/ui/piezas";
import type { ResultadoRapido } from "@/lib/contrato";
import { monto, rd } from "@/lib/formato";
import { fuente, usePortal } from "@/lib/portal";
import { cn } from "@/lib/utils";

interface Fila {
  id: number;
  codigo: string;
  cantidad: string;
}

let siguienteId = 1;
const nueva = (codigo = "", cantidad = ""): Fila => ({ id: siguienteId++, codigo, cantidad });

/** Lee texto pegado desde Excel (tabulado) o un CSV: código en la columna A, cantidad en la B. */
function leerTabla(texto: string): Fila[] {
  return texto
    .split(/\r?\n/)
    .map((l) => l.split(/\t|;|,/).map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter(([codigo]) => codigo && !/^c[oó]digo$/i.test(codigo))
    .map(([codigo, cantidad]) => nueva(codigo.toUpperCase(), String(Math.max(1, Math.round(Number(cantidad) || 1)))));
}

const ESTADO_FILA = {
  encontrado: { texto: "Lista", punto: "bg-exito-punto", clase: "" },
  sin_existencia: { texto: "Sin existencia · por confirmar", punto: "bg-aviso-punto", clase: "bg-aviso-suave/50" },
  no_existe: { texto: "Código no existe", punto: "bg-rojo", clase: "bg-rojo-suave/50" },
};

export default function PedidoRapido() {
  const router = useRouter();
  const { carrito, setCarrito, credito, esDueno, avisar } = usePortal();
  const [filas, setFilas] = useState<Fila[]>(() => [nueva(), nueva(), nueva()]);
  const [resultados, setResultados] = useState<Record<string, ResultadoRapido>>({});
  const [validando, setValidando] = useState(false);
  const [errorValidar, setErrorValidar] = useState<string | null>(null);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
  const entradas = useRef(new Map<string, HTMLInputElement>());
  const archivoRef = useRef<HTMLInputElement>(null);

  const completas = filas.filter((f) => f.codigo.trim() && Number(f.cantidad) > 0);
  const clave = (f: Fila) => `${f.codigo.trim().toUpperCase()}|${Number(f.cantidad)}`;
  const firma = completas.map(clave).join(",");

  useEffect(() => {
    if (!completas.length) {
      setResultados({});
      return;
    }
    const t = setTimeout(async () => {
      setValidando(true);
      setErrorValidar(null);
      try {
        const r = await fuente.validarRapido(completas.map((f) => ({ codigo: f.codigo.trim().toUpperCase(), cantidad: Number(f.cantidad) })));
        const mapa: Record<string, ResultadoRapido> = {};
        completas.forEach((f, i) => r[i] && (mapa[clave(f)] = r[i]));
        setResultados(mapa);
      } catch (e) {
        setErrorValidar((e as Error).message);
      } finally {
        setValidando(false);
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  const resultadoDe = (f: Fila) => (f.codigo.trim() && Number(f.cantidad) > 0 ? resultados[clave(f)] : undefined);
  const validas = completas.map((f) => ({ f, r: resultadoDe(f) })).filter((x) => x.r && x.r.resultado !== "no_existe" && x.r.pieza);
  const unidades = validas.reduce((a, x) => a + x.r!.cantidad, 0);
  const subtotal = validas.reduce((a, x) => a + x.r!.pieza!.precio * x.r!.cantidad, 0);
  const itbis = Math.round(subtotal * 18) / 100;
  const total = subtotal + itbis;
  const listas = validas.filter((x) => x.r!.resultado === "encontrado").length;
  const porConfirmar = validas.length - listas;
  const conError = completas.filter((f) => resultadoDe(f)?.resultado === "no_existe").length;
  const pasa = esDueno && credito && credito.limite > 0 ? (carrito?.total ?? 0) + total - credito.disponible : 0;

  const cambiar = (id: number, campo: "codigo" | "cantidad", valor: string) => {
    setFilas((fs) => {
      const nuevas = fs.map((f) => (f.id === id ? { ...f, [campo]: campo === "cantidad" ? valor.replace(/\D/g, "") : valor.toUpperCase() } : f));
      return nuevas[nuevas.length - 1].codigo ? [...nuevas, nueva()] : nuevas;
    });
  };

  const quitar = (id: number) => setFilas((fs) => (fs.length > 1 ? fs.filter((f) => f.id !== id) : [nueva()]));

  const enfocar = (id: number, campo: string) => setTimeout(() => entradas.current.get(`${id}-${campo}`)?.focus(), 0);

  const teclas = (e: KeyboardEvent<HTMLInputElement>, i: number, campo: "codigo" | "cantidad") => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (campo === "codigo") return enfocar(filas[i].id, "cantidad");
    if (!filas[i].cantidad) cambiar(filas[i].id, "cantidad", "1");
    const siguiente = filas[i + 1];
    if (siguiente) enfocar(siguiente.id, "codigo");
    else {
      const f = nueva();
      setFilas((fs) => [...fs, f]);
      enfocar(f.id, "codigo");
    }
  };

  const pegar = (e: ClipboardEvent<HTMLInputElement>, i: number) => {
    const texto = e.clipboardData.getData("text");
    if (!/[\n\t]/.test(texto)) return;
    e.preventDefault();
    const leidas = leerTabla(texto);
    setFilas((fs) => [...fs.slice(0, i), ...leidas, ...fs.slice(i + 1).filter((f) => f.codigo), nueva()]);
  };

  const importar = async (file: File) => {
    const leidas = leerTabla(await file.text());
    if (!leidas.length) {
      avisar({ tono: "error", titulo: "No encontramos líneas", texto: "El archivo debe tener el código en la columna A y la cantidad en la B." });
      return;
    }
    setArchivo(`${file.name} · ${leidas.length} líneas importadas`);
    setFilas([...leidas, nueva()]);
  };

  const plantilla = () => {
    const blob = new Blob(["﻿Codigo,Cantidad\nLC101689,4\n"], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "plantilla-pedido-rapido.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const agregarTodo = async () => {
    setAgregando(true);
    try {
      let c = carrito;
      for (const { r } of validas) {
        const actual = c?.lineas.find((l) => l.pieza.codigo === r!.codigo)?.cantidad ?? 0;
        c = await fuente.ponerLinea(r!.codigo, actual + r!.cantidad);
      }
      if (c) setCarrito(c);
      avisar({ tono: "exito", titulo: `${validas.length} líneas en el carrito` });
      router.push("/carrito");
    } catch (e) {
      avisar({ tono: "error", titulo: "No se pudo agregar todo", texto: (e as Error).message });
      setAgregando(false);
    }
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <Titulo>Pedido rápido por código</Titulo>
            <p className="mt-2 text-texto-2">Escribe o pega desde Excel: una línea por pieza. Validamos cada código al momento.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Boton onClick={() => archivoRef.current?.click()}>
              <Icono nombre="nav-facturas" className="h-6 w-6" /> Importar CSV
            </Boton>
            <Boton onClick={plantilla}>Descargar plantilla</Boton>
            <input
              ref={archivoRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importar(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {archivo && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-2 border-dashed border-linea-fuerte bg-lienzo p-4">
            <p className="font-bold">{archivo}</p>
            <p className="text-sm text-texto-2">Columnas: código (A) y cantidad (B). Desde Excel: Guardar como CSV.</p>
          </div>
        )}

        <div className="relative mt-4 overflow-x-auto border-2 border-tinta bg-white">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-tinta text-white">
              <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:text-2xs [&>th]:font-semibold [&>th]:uppercase [&>th]:tracking-[0.06em]">
                <th className="w-10">#</th>
                <th className="w-44">Código</th>
                <th className="w-24 text-right">Cant.</th>
                <th>Descripción</th>
                <th>Existencia</th>
                <th className="text-right">Precio</th>
                <th className="text-right">Subtotal</th>
                <th className="w-12">
                  <span className="sr-only">Quitar</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {filas.map((f, i) => {
                const r = resultadoDe(f);
                const estado = r ? ESTADO_FILA[r.resultado] : null;
                return (
                  <tr key={f.id} className={cn("[&>td]:px-3", estado?.clase)}>
                    <td className="cifra text-texto-3">{i + 1}</td>
                    <td className="py-1">
                      <input
                        ref={(el) => {
                          if (el) entradas.current.set(`${f.id}-codigo`, el);
                        }}
                        aria-label={`Código, línea ${i + 1}`}
                        value={f.codigo}
                        placeholder={i === filas.length - 1 ? "Escribe un código" : ""}
                        onChange={(e) => cambiar(f.id, "codigo", e.target.value)}
                        onKeyDown={(e) => teclas(e, i, "codigo")}
                        onPaste={(e) => pegar(e, i)}
                        className="cifra h-11 w-full rounded border border-transparent bg-transparent px-2 font-bold uppercase outline-none focus:border-rojo focus:bg-white"
                      />
                    </td>
                    <td className="py-1">
                      <input
                        ref={(el) => {
                          if (el) entradas.current.set(`${f.id}-cantidad`, el);
                        }}
                        aria-label={`Cantidad, línea ${i + 1}`}
                        inputMode="numeric"
                        value={f.cantidad}
                        onChange={(e) => cambiar(f.id, "cantidad", e.target.value)}
                        onKeyDown={(e) => teclas(e, i, "cantidad")}
                        className="cifra h-11 w-full rounded border border-transparent bg-transparent px-2 text-right font-bold outline-none focus:border-rojo focus:bg-white"
                      />
                    </td>
                    <td className="max-w-[280px] py-2">
                      <span className="line-clamp-2 break-words">{r?.pieza ? `${r.pieza.nombre} · ${r.pieza.marca}` : null}</span>
                    </td>
                    <td className="py-2">
                      {estado && (
                        <span className={cn("inline-flex items-center gap-2 text-sm font-medium", r!.resultado === "no_existe" && "text-rojo-oscuro")}>
                          <span className={cn("h-2 w-2 shrink-0 rounded-full", estado.punto)} aria-hidden="true" />
                          {estado.texto}
                        </span>
                      )}
                    </td>
                    <td className="cifra py-2 text-right">{r?.pieza ? monto(r.pieza.precio) : ""}</td>
                    <td className="cifra py-2 text-right font-bold">{r?.pieza ? monto(r.pieza.precio * r.cantidad) : ""}</td>
                    <td>
                      {(f.codigo || filas.length > 1) && (
                        <button type="button" aria-label={`Quitar línea ${i + 1}`} onClick={() => quitar(f.id)} className="flex h-11 w-11 items-center justify-center text-texto-3 hover:text-rojo">
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3" aria-live="polite">
          <span className="flex h-12 items-center gap-2 border border-linea bg-white px-4">
            <span className="cifra text-2xl font-bold text-exito">{listas}</span> listas
          </span>
          <span className="flex h-12 items-center gap-2 border border-linea bg-white px-4">
            <span className="cifra text-2xl font-bold text-aviso">{porConfirmar}</span> por confirmar
          </span>
          <span className="flex h-12 items-center gap-2 border border-linea bg-white px-4">
            <span className="cifra text-2xl font-bold text-rojo-oscuro">{conError}</span> con error
          </span>
          {validando && <span className="text-sm text-texto-3">Validando…</span>}
          {errorValidar && <span className="text-sm font-semibold text-rojo-oscuro">{errorValidar}</span>}
        </div>
      </section>

      <aside>
        <div className="sticky top-6 border-2 border-tinta bg-white p-5 sm:p-6">
          <h2 className="titular text-2xl">Resumen</h2>
          <dl className="mt-4 space-y-3">
            {[
              ["Líneas válidas", String(validas.length)],
              ["Unidades", String(unidades)],
              ["Subtotal", rd(subtotal, "siempre")],
              ["ITBIS 18 %", rd(itbis, "siempre")],
            ].map(([e, v]) => (
              <div key={e} className="flex justify-between gap-4">
                <dt className="text-texto-2">{e}</dt>
                <dd className="cifra font-bold">{v}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 border-t border-linea pt-3">
              <dt className="titular text-xl">Total</dt>
              <dd className="cifra text-2xl font-bold">{rd(total, "siempre")}</dd>
            </div>
          </dl>
          {pasa > 0 && (
            <div className="mt-4">
              <AvisoBloque titulo={`Con tu carrito pasas el disponible por ${rd(pasa, "siempre")}`}>Quedará en espera de aprobación de crédito.</AvisoBloque>
            </div>
          )}
          <Boton variante="rojo" tamano="lg" ancho="completo" className="mt-5" disabled={!validas.length || validando} cargando={agregando} onClick={agregarTodo}>
            <Icono nombre="nav-carrito" className="h-6 w-6 text-white" />
            Agregar {validas.length} {validas.length === 1 ? "línea" : "líneas"} al carrito
          </Boton>
          {conError > 0 && <p className="mt-3 text-sm text-texto-2">Las líneas con error no se agregan. Corrige el código o quítalas.</p>}
          <p className="mt-4 text-sm text-texto-3">Enter pasa a la cantidad y luego a la siguiente línea. Pega varias filas desde Excel en cualquier código.</p>
          <p className="mt-2 text-sm">
            <Link href="/catalogo" className="font-semibold hover:underline">
              Buscar en el catálogo
            </Link>
          </p>
        </div>
      </aside>
    </div>
  );
}
