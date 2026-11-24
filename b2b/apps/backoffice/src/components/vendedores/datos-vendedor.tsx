"use client";

import { useEffect, useState } from "react";
import { toast } from "@/lib/avisos";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Etiqueta } from "@/components/ui/controles";
import { useDemo } from "@/datos/demo";
import { TOPE_DESCUENTO } from "@/datos/semilla";
import type { DatosVendedor, Vendedor } from "@/lib/mayoreo";
import { rd } from "@/lib/formato";
import { esperar } from "@/lib/utils";

export interface TextoVendedor {
  nombre: string;
  telefono: string;
  ruta: string;
  comision: string;
  meta: string;
  tope: string;
}

export const VENDEDOR_VACIO: TextoVendedor = { nombre: "", telefono: "", ruta: "", comision: "2.5", meta: "", tope: String(TOPE_DESCUENTO) };

export function textoDe(v: Vendedor): TextoVendedor {
  return { nombre: v.nombre, telefono: v.telefono, ruta: v.ruta, comision: String(v.comision_pct), meta: String(v.meta_mes), tope: String(v.tope_descuento_pct) };
}

function porciento(texto: string) {
  return texto.trim() === "" ? NaN : Number(texto.replace(",", "."));
}

export function revisarVendedor(t: TextoVendedor, otros: Vendedor[]) {
  const telefono = t.telefono.replace(/\D/g, "");
  const comision = porciento(t.comision);
  const tope = porciento(t.tope);
  const meta = t.meta.trim() === "" ? NaN : Number(t.meta.replace(/[^\d]/g, ""));
  const nombre = t.nombre.trim().replace(/\s+/g, " ");
  const errores = {
    nombre: nombre.length < 3 ? "Escribe nombre y apellido." : otros.some((v) => v.nombre.toLowerCase() === nombre.toLowerCase()) ? "Ya hay un vendedor con ese nombre." : null,
    telefono: telefono.length !== 10 ? "El teléfono tiene 10 dígitos." : null,
    ruta: t.ruta.trim().length < 3 ? "Falta la ruta o zona." : null,
    comision: !(comision >= 0 && comision <= 20) ? "La comisión va de 0 a 20 %." : null,
    meta: !(meta >= 0) ? "Escribe la meta en pesos; puede ser 0." : null,
    tope: !(tope >= 0 && tope <= 30) ? "El tope va de 0 a 30 %." : null,
  };
  const datos: DatosVendedor = { nombre, telefono, ruta: t.ruta.trim(), comision_pct: comision, meta_mes: meta, tope_descuento_pct: tope };
  return { errores, datos, listo: Object.values(errores).every((e) => e === null) };
}

type Errores = ReturnType<typeof revisarVendedor>["errores"];

export function CamposVendedor({
  prefijo,
  valor,
  alCambiar,
  errores,
  mostrarTodo,
  disabled,
  columnas = true,
}: {
  prefijo: string;
  valor: TextoVendedor;
  alCambiar: (v: TextoVendedor) => void;
  errores: Errores;
  mostrarTodo: boolean;
  disabled?: boolean;
  columnas?: boolean;
}) {
  const campo = (clave: keyof TextoVendedor, etiqueta: string, extra: { ancho?: boolean; numerico?: "numeric" | "decimal" | "tel"; ejemplo?: string; ayuda?: string } = {}) => {
    const error = mostrarTodo || valor[clave].trim() ? errores[clave] : null;
    return (
      <div className={extra.ancho && columnas ? "sm:col-span-2" : undefined}>
        <Etiqueta htmlFor={`${prefijo}-${clave}`}>{etiqueta}</Etiqueta>
        <Campo
          id={`${prefijo}-${clave}`}
          value={valor[clave]}
          disabled={disabled}
          inputMode={extra.numerico}
          className={extra.numerico ? "cifra" : undefined}
          placeholder={extra.ejemplo}
          aria-invalid={Boolean(error)}
          onChange={(e) => alCambiar({ ...valor, [clave]: e.target.value })}
        />
        {error ? <p className="mt-1.5 text-sm text-rojo-oscuro">{error}</p> : extra.ayuda ? <p className="mt-1.5 text-sm text-texto-2">{extra.ayuda}</p> : null}
      </div>
    );
  };
  return (
    <div className={columnas ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
      {campo("nombre", "Nombre", { ancho: true, ejemplo: "Nombre y apellido" })}
      {campo("telefono", "Teléfono", { numerico: "tel", ejemplo: "809-555-0000" })}
      {campo("ruta", "Ruta", { ejemplo: "Santiago norte" })}
      {campo("comision", "Comisión (%)", { numerico: "decimal", ayuda: "Sobre sus ventas del mes." })}
      {campo("meta", "Meta mensual (RD$)", { numerico: "numeric", ejemplo: "500000" })}
      {campo("tope", "Tope de descuento (%)", { ancho: true, numerico: "decimal", ayuda: "Hasta ese porcentaje el descuento pasa solo. Por encima, el pedido espera a gerencia." })}
    </div>
  );
}

export function DialogoNuevoVendedor({ abierto, alCambiar, alCrear }: { abierto: boolean; alCambiar: (v: boolean) => void; alCrear: (codigo: string) => void }) {
  const { estado, enviar } = useDemo();
  const [texto, setTexto] = useState(VENDEDOR_VACIO);
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setTexto(VENDEDOR_VACIO);
    setIntentado(false);
  }, [abierto]);
  const { errores, datos, listo } = revisarVendedor(texto, estado.vendedores);

  async function crear() {
    if (!listo) {
      setIntentado(true);
      return;
    }
    setGuardando(true);
    await esperar(600);
    const codigo = String(Math.max(0, ...estado.vendedores.map((v) => Number(v.codigo) || 0)) + 1);
    enviar({ tipo: "vendedor/nuevo", datos });
    setGuardando(false);
    alCambiar(false);
    toast(`${datos.nombre} agregado como vendedor`, { description: `Código ${codigo} · comisión de ${datos.comision_pct} % · meta de ${rd(datos.meta_mes)}.` });
    alCrear(codigo);
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      ancho="lg"
      titulo="Nuevo vendedor"
      descripcion="Entra a la lista sin clientes; asígnale su cartera desde su panel."
      pie={
        <>
          {intentado && !listo && <span className="mr-auto text-sm font-semibold text-rojo-oscuro">Revisa los campos marcados.</span>}
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" cargando={guardando} onClick={crear}>
            Crear vendedor
          </Boton>
        </>
      }
    >
      <CamposVendedor prefijo="nv" valor={texto} alCambiar={setTexto} errores={errores} mostrarTodo={intentado} />
    </Dialogo>
  );
}
