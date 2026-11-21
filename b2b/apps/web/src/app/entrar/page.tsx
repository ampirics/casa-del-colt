"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { PanelMarca } from "@/components/shell/panel-marca";
import { Boton } from "@/components/ui/boton";
import { Campo, Entrada } from "@/components/ui/campos";
import cuentas from "@/datos/generado/cuentas.json";
import { FUENTE } from "@/lib/api";
import { usePortal } from "@/lib/portal";

const DEMO = [
  { usuario: "dueno@rap.demo", texto: "Dueño · Repuestos Rap" },
  { usuario: "compras@rap.demo", texto: "Comprador · Repuestos Rap" },
];
const CLAVE_DEMO = cuentas.clave_demo;

function Formulario() {
  const { entrar } = usePortal();
  const router = useRouter();
  const params = useSearchParams();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await entrar(usuario, clave);
      const volver = params.get("volver");
      router.replace(volver?.startsWith("/") ? volver : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos entrar.");
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="w-full max-w-md" noValidate>
      <h1 className="titular text-4xl">Entrar al portal</h1>
      <p className="mt-3 text-texto-2">Usa el correo registrado de tu tienda.</p>

      <div className="mt-8 space-y-5">
        <Campo etiqueta="Correo" htmlFor="usuario">
          <Entrada id="usuario" type="email" autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Contraseña" htmlFor="clave">
          <div className="relative">
            <Entrada
              id="clave"
              type={ver ? "text" : "password"}
              autoComplete="current-password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              className="pr-16"
              required
            />
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              className="absolute right-1 top-1/2 h-11 -translate-y-1/2 px-3 text-sm font-semibold text-texto-2 hover:text-tinta"
              aria-pressed={ver}
            >
              {ver ? "Ocultar" : "Ver"}
            </button>
          </div>
        </Campo>
      </div>

      {error && (
        <p role="alert" className="mt-4 border-l-4 border-rojo bg-rojo-suave px-4 py-3 text-sm font-semibold text-rojo-oscuro">
          {error}
        </p>
      )}

      <Boton type="submit" variante="rojo" tamano="lg" ancho="completo" cargando={enviando} disabled={!usuario || !clave} className="mt-6">
        Entrar
      </Boton>

      <p className="mt-6 text-center text-texto-2">
        ¿Tu tienda aún no tiene acceso?{" "}
        <Link href="/registro" className="font-bold text-rojo-fuerte hover:underline">
          Regístrala
        </Link>
      </p>

      <div className="mt-10 border-t border-linea pt-6">
        <p className="etiqueta-tabla">Cuentas de la demo{FUENTE === "local" ? " · datos locales" : ""}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <Boton
              key={d.usuario}
              tamano="sm"
              onClick={() => {
                setUsuario(d.usuario);
                setClave(CLAVE_DEMO);
              }}
            >
              {d.texto}
            </Boton>
          ))}
        </div>
      </div>
    </form>
  );
}

export default function Entrar() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.2fr_1fr]">
      <PanelMarca>
        <p className="titular max-w-xl text-3xl leading-[1.05] sm:text-4xl lg:text-5xl">Pide a cualquier hora. El almacén lo despacha a primera hora.</p>
        <p className="mt-4 max-w-lg text-lg text-menu-texto">Portal mayorista para tiendas de repuestos, con tu crédito y tus precios.</p>
      </PanelMarca>
      <div className="flex items-center justify-center bg-white px-4 py-10 sm:px-6">
        <Suspense>
          <Formulario />
        </Suspense>
      </div>
    </div>
  );
}
