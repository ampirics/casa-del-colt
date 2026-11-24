"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Boton } from "@/components/ui/boton";
import { Campo, Etiqueta } from "@/components/ui/controles";
import { Tarjeta } from "@/components/ui/datos";
import { Punto } from "@/components/ui/insignia";
import { useDemo } from "@/datos/demo";
import { guardarApiKey, probarApiKey, useApiKeyMapa } from "@/lib/mapa";

export function ApiKeyMapa() {
  const { enviar } = useDemo();
  const guardada = useApiKeyMapa() ?? "";
  const [valor, setValor] = useState("");
  const [visible, setVisible] = useState(false);
  const [probando, setProbando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setValor(guardada), [guardada]);

  const limpia = valor.trim();

  async function guardar() {
    setProbando(true);
    const motivo = await probarApiKey(limpia);
    setProbando(false);
    setError(motivo);
    if (motivo) return;
    guardarApiKey(limpia);
    enviar({ tipo: "mapa/clave", quitada: false });
    toast("API key del mapa guardada", { description: "MapTiler la aceptó. El mapa de vendedores ya la usa." });
  }

  function quitar() {
    guardarApiKey("");
    setValor("");
    setError(null);
    enviar({ tipo: "mapa/clave", quitada: true });
    toast("API key del mapa quitada", { description: "El mapa de vendedores vuelve a OpenFreeMap." });
  }

  return (
    <Tarjeta className="p-5 md:p-6">
      <h2 className="titular text-xl">API key del mapa</h2>
      <p className="mt-1 text-sm text-texto-2">El mapa de vendedores funciona sin clave, con OpenFreeMap. Con una API key de MapTiler usa los mapas de esa cuenta.</p>
      <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <Punto tipo={guardada ? "ok" : "neutro"} />
        {guardada ? "Hay una API key de MapTiler guardada" : "Sin API key: se usa OpenFreeMap"}
      </p>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
        <Etiqueta htmlFor="mapa-api-key">API key de MapTiler</Etiqueta>
        <div className="flex gap-2">
          <Campo
            id="mapa-api-key"
            type={visible ? "text" : "password"}
            value={valor}
            onChange={(e) => {
              setValor(e.target.value);
              setError(null);
            }}
            placeholder="Pega aquí la API key"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "mapa-api-key-error mapa-api-key-nota" : "mapa-api-key-nota"}
            className="min-w-0 flex-1"
          />
          <Boton className="h-12 w-12 shrink-0 px-0" onClick={() => setVisible(!visible)} aria-label={visible ? "Ocultar la API key" : "Mostrar la API key"}>
            {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </Boton>
        </div>
        {error && (
          <p id="mapa-api-key-error" role="alert" className="mt-2 text-sm font-semibold text-rojo-oscuro">
            {error}
          </p>
        )}
        <p id="mapa-api-key-nota" className="mt-2 text-sm text-texto-3">
          Se guarda solo en este navegador. La clave viaja en cada pedido al mapa, así que limítala a tu dominio en la cuenta de MapTiler.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Boton asChild variante="fantasma" className="mr-auto">
            <Link href="/vendedores?vista=mapa">Ver el mapa</Link>
          </Boton>
          {guardada && (
            <Boton variante="peligro" onClick={quitar}>
              Quitar API key
            </Boton>
          )}
          <Boton type="submit" variante="primario" disabled={!limpia || limpia === guardada} cargando={probando}>
            Probar y guardar
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
