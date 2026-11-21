"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { PanelMarca } from "@/components/shell/panel-marca";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada } from "@/components/ui/campos";
import { AvisoBloque } from "@/components/ui/piezas";
import { cn } from "@/lib/utils";

// El contrato todavía no trae registro (ver CONTRATO-PROPUESTO.md). La pantalla guía el flujo
// completo y deja la solicitud pendiente de alta interna, como dice el documento 360.

const PASOS = ["RNC de la tienda", "Datos de contacto", "Código por WhatsApp", "Solicitud enviada"];

const soloDigitos = (t: string) => t.replace(/\D/g, "");

function formatoRnc(t: string) {
  const d = soloDigitos(t);
  if (d.length === 9) return `${d.slice(0, 1)}-${d.slice(1, 3)}-${d.slice(3, 8)}-${d.slice(8)}`;
  return d;
}

export default function Registro() {
  const [paso, setPaso] = useState(0);
  const [rnc, setRnc] = useState("");
  const [negocio, setNegocio] = useState("");
  const [nombre, setNombre] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");

  const rncValido = [9, 11].includes(soloDigitos(rnc).length);
  const datosValidos = negocio.trim() && nombre.trim() && soloDigitos(whatsapp).length === 10 && /.+@.+\..+/.test(correo);

  const siguiente = (e: FormEvent) => {
    e.preventDefault();
    setPaso((p) => p + 1);
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(320px,1fr)_2fr]">
      <PanelMarca>
        <ol className="space-y-6">
          {PASOS.map((p, i) => (
            <li key={p} className="flex items-start gap-4">
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center font-black italic",
                  i < paso ? "bg-white text-tinta" : i === paso ? "bg-rojo text-white" : "bg-white/10 text-menu-tenue",
                )}
                aria-hidden="true"
              >
                {i < paso ? <Check className="h-5 w-5" /> : i + 1}
              </span>
              <span className="min-w-0 pt-2">
                <span className={cn("titular block text-lg", i > paso && "text-menu-tenue")}>{p}</span>
                {i === 0 && paso > 0 && <span className="text-sm text-menu-texto">{formatoRnc(rnc)}</span>}
                {i === 1 && paso > 1 && <span className="block break-words text-sm text-menu-texto">{negocio}</span>}
                <span className="sr-only">{i < paso ? "Hecho" : i === paso ? "Paso actual" : "Pendiente"}</span>
              </span>
            </li>
          ))}
        </ol>
      </PanelMarca>

      <div className="bg-white px-4 py-10 sm:px-6 lg:px-16 lg:py-16">
        <div className="max-w-2xl">
          <p className="font-bold text-rojo-fuerte">
            Paso {paso + 1} de {PASOS.length}
          </p>

          {paso === 0 && (
            <form onSubmit={siguiente}>
              <h1 className="titular mt-3 text-4xl">Registra tu tienda</h1>
              <p className="mt-3 text-texto-2">El portal es solo para mayoristas registrados en La Casa del Colt. Empieza con el RNC de tu negocio.</p>
              <Campo etiqueta="RNC" htmlFor="rnc" ayuda="9 dígitos para empresas, 11 para persona física." className="mt-8 max-w-sm">
                <Entrada id="rnc" inputMode="numeric" value={rnc} onChange={(e) => setRnc(e.target.value)} placeholder="1-31-48207-5" />
              </Campo>
              <div className="mt-8 flex flex-wrap gap-3">
                <Boton asChild>
                  <Link href="/entrar">Ya tengo acceso</Link>
                </Boton>
                <Boton type="submit" variante="rojo" disabled={!rncValido}>
                  Continuar
                </Boton>
              </div>
            </form>
          )}

          {paso === 1 && (
            <form onSubmit={siguiente}>
              <h1 className="titular mt-3 text-4xl">Datos de tu tienda</h1>
              <p className="mt-3 text-texto-2">RNC {formatoRnc(rnc)}. El Colt confirma estos datos con su sistema antes de dar el alta.</p>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <Campo etiqueta="Nombre del negocio" htmlFor="negocio" className="sm:col-span-2">
                  <Entrada id="negocio" value={negocio} onChange={(e) => setNegocio(e.target.value)} autoComplete="organization" />
                </Campo>
                <Campo etiqueta="Tu nombre" htmlFor="nombre">
                  <Entrada id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
                </Campo>
                <Campo etiqueta="WhatsApp" htmlFor="whatsapp" ayuda="10 dígitos, por ejemplo 809 555 0142.">
                  <Entrada id="whatsapp" type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel-national" />
                </Campo>
                <Campo etiqueta="Correo" htmlFor="correo" className="sm:col-span-2">
                  <Entrada id="correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" />
                </Campo>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Boton onClick={() => setPaso(0)}>Atrás</Boton>
                <Boton type="submit" variante="rojo" disabled={!datosValidos}>
                  Enviar código por WhatsApp
                </Boton>
              </div>
            </form>
          )}

          {paso === 2 && (
            <form onSubmit={siguiente}>
              <h1 className="titular mt-3 text-4xl">Escribe el código</h1>
              <p className="mt-3 text-texto-2">Te lo enviamos por WhatsApp al {whatsapp}. En la demo sirve cualquier código de 6 dígitos.</p>
              <Campo etiqueta="Código" htmlFor="codigo" className="mt-8 max-w-xs">
                <Entrada
                  id="codigo"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => setCodigo(soloDigitos(e.target.value))}
                  className="cifra text-center text-2xl tracking-[0.4em]"
                />
              </Campo>
              <div className="mt-8 flex flex-wrap gap-3">
                <Boton onClick={() => setPaso(1)}>Cambiar número</Boton>
                <Boton type="submit" variante="rojo" disabled={codigo.length !== 6}>
                  Validar
                </Boton>
              </div>
            </form>
          )}

          {paso === 3 && (
            <div>
              <h1 className="titular mt-3 text-4xl">Solicitud enviada</h1>
              <p className="mt-3 text-texto-2">
                {negocio} queda pendiente de alta interna. Ventas revisa la solicitud y te avisa por WhatsApp cuando tu usuario esté listo.
              </p>
              <div className="mt-8">
                <AvisoBloque tono="aviso" titulo="Piloto con lista blanca">
                  Durante el piloto solo entran las tiendas de la lista blanca. Si la tuya no está, la solicitud queda guardada para la siguiente etapa.
                </AvisoBloque>
              </div>
              <Boton asChild variante="primario" className="mt-8">
                <Link href="/entrar">Volver a la entrada</Link>
              </Boton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
