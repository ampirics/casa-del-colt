"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { NumeroAnimado, Tabla, Td, Th } from "@/components/ui/datos";
import { Punto } from "@/components/ui/insignia";
import { SAPChip } from "@/components/pedidos/bandeja";
import { DialogoCorregir } from "@/components/pedidos/dialogos";
import { useDemo } from "@/datos/demo";
import type { EventoSAP, PedidoBO } from "@/lib/mayoreo";
import { diasEntre, horaExacta } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";
import { EASE_PISTA } from "@/lib/movimiento";

function Accion({ evento, pedido }: { evento: EventoSAP; pedido: PedidoBO | undefined }) {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const [ocupado, setOcupado] = useState(false);
  const [corregir, setCorregir] = useState(false);
  if (evento.resultado === "en_cola" && pedido) {
    return (
      <Boton
        tamano="sm"
        cargando={ocupado}
        onClick={async () => {
          setOcupado(true);
          await esperar(900);
          enviar({ tipo: "pedido/reintentar", id: pedido.id });
          setOcupado(false);
          toast(estado.sap.estado === "caido" ? "SAP sigue sin responder" : `${pedido.id} entró a SAP`, {
            description: estado.sap.estado === "caido" ? "Queda en la cola; se reintenta solo." : "Se creó la orden de venta.",
          });
        }}
      >
        Reintentar
      </Boton>
    );
  }
  if (evento.resultado === "error" && pedido) {
    return (
      <>
        <Boton tamano="sm" variante="primario" onClick={() => setCorregir(true)}>
          Corregir
        </Boton>
        <DialogoCorregir pedido={pedido} abierto={corregir} alCambiar={setCorregir} />
      </>
    );
  }
  if (pedido) {
    return (
      <Boton tamano="sm" onClick={() => abrir("pedido", pedido.id)}>
        Ver
      </Boton>
    );
  }
  return null;
}

export function Bitacora() {
  const { estado, enviar } = useDemo();
  const [resaltar, setResaltar] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const esAdmin = estado.cuenta.rol === "ampirics-admin";

  useEffect(() => {
    setResaltar(new URLSearchParams(window.location.search).get("pedido"));
  }, []);

  const hoy = estado.eventos.filter((e) => diasEntre(e.fecha, estado.ahora) === 0);
  const enviados = hoy.filter((e) => e.resultado === "ok").length;
  const errores = estado.eventos.filter((e) => e.resultado === "error").length;
  const cola = estado.pedidos.filter((p) => p.en_cola).length;

  return (
    <>
      <Encabezado
        titulo="Bitácora de integración"
        subtitulo="Cada pedido con su envío a SAP B1 9.3 a través del servidor puente (DI API)."
        acciones={
          <>
            <SAPChip />
            {esAdmin && (
              <Boton
                onClick={() => {
                  const caer = estado.sap.estado !== "caido";
                  enviar({ tipo: "sap/estado", estado: caer ? "caido" : "lento" });
                  toast(caer ? "SAP simulado fuera de línea" : "SAP simulado de vuelta", { description: caer ? "Los pedidos nuevos quedan en la cola." : "Reintenta la cola para vaciarla." });
                }}
              >
                {estado.sap.estado === "caido" ? "Restaurar SAP (demo)" : "Simular caída (demo)"}
              </Boton>
            )}
            <Boton
              variante="primario"
              disabled={cola === 0}
              cargando={procesando}
              onClick={async () => {
                setProcesando(true);
                await esperar(1200);
                enviar({ tipo: "cola/procesar" });
                setProcesando(false);
                toast(`Cola vacía: ${cola} pedido${cola === 1 ? "" : "s"} entraron a SAP`, { description: "SAP responde en 2.1 s." });
              }}
            >
              Reintentar cola
            </Boton>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { t: "Enviados hoy", v: enviados, tono: "" },
          { t: "Errores", v: errores, tono: errores ? "border-rojo-borde bg-rojo-suave" : "" },
          { t: "En cola", v: cola, tono: cola ? "border-[#F1D9A6] bg-aviso-suave" : "" },
          { t: "Tiempo medio a SAP", v: estado.sap.respuesta_s, tono: "", f: (n: number) => `${n.toFixed(1)} s` },
        ].map((k, i) => (
          <div key={k.t} className={cn("aparecer rounded-md border border-linea bg-white p-5 transition-colors duration-500", k.tono)} style={{ ["--i" as string]: i }}>
            <div className="text-sm text-texto-3">{k.t}</div>
            <NumeroAnimado valor={k.v} formato={k.f ?? ((n) => String(Math.round(n)))} className="cifra mt-1.5 block text-[34px] font-extrabold leading-none" />
          </div>
        ))}
      </div>

      <Tabla minimo={1000}>
        <thead>
          <tr>
            <Th>Hora</Th>
            <Th>Pedido</Th>
            <Th>Operación</Th>
            <Th>Documento SAP</Th>
            <Th alinear="der">Intentos</Th>
            <Th>Resultado</Th>
            <Th className="w-28">
              <span className="sr-only">Acción</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {estado.eventos.slice(0, 14).map((e) => {
              const pedido = estado.pedidos.find((p) => p.id === e.pedido);
              const marcado = resaltar === e.pedido;
              return (
                <motion.tr
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, backgroundColor: "#FDE8E9" }}
                  animate={{ opacity: 1, backgroundColor: e.resultado === "error" ? "#FDE8E9" : marcado ? "#F4F4F4" : "rgba(255,255,255,0)" }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8, ease: EASE_PISTA }}
                  className="relative"
                >
                  <Td className="cifra relative whitespace-nowrap">
                    {e.resultado === "error" && <span className="absolute inset-y-0 left-0 w-[3px] bg-rojo" />}
                    {horaExacta(e.fecha)}
                  </Td>
                  <Td className="whitespace-nowrap font-medium">{e.pedido}</Td>
                  <Td>{e.operacion}</Td>
                  <Td className="whitespace-nowrap">{e.documento ?? "—"}</Td>
                  <Td alinear="der" className="cifra whitespace-nowrap">
                    {e.resultado === "ok" && e.intentos === 1 ? "1" : `${e.intentos} / ${e.maximo}`}
                  </Td>
                  <Td>
                    <span className={cn("inline-flex items-center gap-2 font-semibold", e.resultado === "error" && "text-rojo-oscuro")}>
                      <Punto tipo={e.resultado === "ok" ? "ok" : e.resultado === "en_cola" ? "aviso" : "error"} />
                      {e.detalle}
                    </span>
                  </Td>
                  <Td>
                    <Accion evento={e} pedido={pedido} />
                  </Td>
                </motion.tr>
              );
            })}
          </AnimatePresence>
        </tbody>
      </Tabla>

      <section className="mt-6 rounded-md bg-black p-5 text-white" aria-label="Registro técnico">
        <h2 className="text-base font-bold">Registro técnico</h2>
        <ul className="mt-3 space-y-2 font-mono text-xs leading-relaxed">
          {[
            ...(estado.sap.estado === "caido"
              ? [{ id: "caido", fecha: estado.sap.desde ?? estado.ahora, nivel: "ERROR" as const, texto: "Servidor puente sin respuesta de la DI API · los pedidos nuevos van a la cola" }]
              : []),
            ...estado.registro,
          ].map((l) => (
            <li key={l.id} className="flex gap-4">
              <span className="shrink-0 text-white/50">{horaExacta(l.fecha)}</span>
              <span className={cn("w-12 shrink-0 font-bold", l.nivel === "WARN" ? "text-[#F5B544]" : l.nivel === "ERROR" ? "text-[#FF6B70]" : "text-[#6FD39B]")}>{l.nivel}</span>
              <span className="min-w-0 break-words">{l.texto}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
