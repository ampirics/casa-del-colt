"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "@/lib/avisos";
import { Encabezado } from "@/components/shell/encabezado";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Etiqueta, Interruptor, Selector } from "@/components/ui/controles";
import { Tabla, Td, Th } from "@/components/ui/datos";
import { Insignia } from "@/components/ui/insignia";
import { useDemo } from "@/datos/demo";
import type { Rol } from "@/lib/contrato";
import type { UsuarioBO } from "@/lib/mayoreo";
import { ALCANCE_ROL, NOMBRE_ROL } from "@/lib/permisos";
import { cuando } from "@/lib/formato";
import { cn, esperar } from "@/lib/utils";

const ROLES: Rol[] = ["lcdc-ventas", "lcdc-credito", "lcdc-almacen", "lcdc-gerencia", "ampirics-admin"];

function DialogoUsuario({ abierto, alCambiar, usuario }: { abierto: boolean; alCambiar: (v: boolean) => void; usuario: UsuarioBO | null }) {
  const { enviar } = useDemo();
  const [d, setD] = useState({ nombre: "", correo: "", rol: "lcdc-ventas" as Rol, dos_pasos: true, activo: true });
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setD(usuario ? { nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, dos_pasos: usuario.dos_pasos, activo: usuario.estado !== "inactivo" } : { nombre: "", correo: "", rol: "lcdc-ventas", dos_pasos: true, activo: true });
  }, [abierto, usuario]);
  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo);
  const listo = d.nombre.trim().length > 2 && correoValido;

  async function guardar() {
    setGuardando(true);
    await esperar(600);
    if (usuario) {
      enviar({ tipo: "usuario/editar", id: usuario.id, cambios: { nombre: d.nombre, rol: d.rol, dos_pasos: d.dos_pasos, estado: d.activo ? (usuario.estado === "invitado" ? "invitado" : "activo") : "inactivo" } });
      toast(`${d.nombre} actualizado`);
    } else {
      enviar({ tipo: "usuario/invitar", usuario: { id: `u-${Date.now()}`, nombre: d.nombre.trim(), correo: d.correo.trim(), detalle: null, rol: d.rol, ultimo_acceso: null, dos_pasos: d.dos_pasos, estado: "invitado" } });
      toast(`Invitación enviada a ${d.correo}`, { description: `Entra como ${NOMBRE_ROL[d.rol].toLowerCase()} al módulo Mayoreo.` });
    }
    setGuardando(false);
    alCambiar(false);
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={usuario ? `Editar a ${usuario.nombre}` : "Invitar usuario"}
      descripcion={usuario ? usuario.correo : "Recibe un correo para crear su clave. Entra con el mismo inicio de sesión de Ora."}
      pie={
        <>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" disabled={!listo} cargando={guardando} onClick={guardar}>
            {usuario ? "Guardar" : "Enviar invitación"}
          </Boton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor="u-nombre">Nombre</Etiqueta>
          <Campo id="u-nombre" value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} />
        </div>
        <div>
          <Etiqueta htmlFor="u-correo">Correo</Etiqueta>
          <Campo id="u-correo" type="email" value={d.correo} disabled={Boolean(usuario)} onChange={(e) => setD({ ...d, correo: e.target.value })} placeholder="nombre@lcdc.demo" />
        </div>
        <div className="sm:col-span-2">
          <Etiqueta htmlFor="u-rol">Rol</Etiqueta>
          <Selector id="u-rol" value={d.rol} onChange={(e) => setD({ ...d, rol: e.target.value as Rol })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {NOMBRE_ROL[r]} · {ALCANCE_ROL[r]}
              </option>
            ))}
          </Selector>
        </div>
      </div>
      <div className="mt-5 space-y-4 border-t border-linea-suave pt-4">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="font-bold">Verificación en dos pasos</div>
            <p className="text-sm text-texto-2">Pide un código además de la clave.</p>
          </div>
          <Interruptor etiqueta="Verificación en dos pasos" activo={d.dos_pasos} alCambiar={(v) => setD({ ...d, dos_pasos: v })} />
        </div>
        {usuario && (
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="font-bold">Acceso activo</div>
              <p className="text-sm text-texto-2">Si lo apagas, no puede entrar hasta que lo vuelvas a activar.</p>
            </div>
            <Interruptor etiqueta="Acceso activo" activo={d.activo} alCambiar={(v) => setD({ ...d, activo: v })} />
          </div>
        )}
      </div>
    </Dialogo>
  );
}

export function Usuarios() {
  const { estado } = useDemo();
  const [rol, setRol] = useState<Rol | null>(null);
  const [dialogo, setDialogo] = useState<{ abierto: boolean; usuario: UsuarioBO | null }>({ abierto: false, usuario: null });
  const lista = estado.usuarios.filter((u) => !rol || u.rol === rol);

  return (
    <>
      <Encabezado
        titulo="Usuarios y roles"
        subtitulo="Personal del Colt con acceso al módulo Mayoreo"
        acciones={
          <Boton variante="rojo" onClick={() => setDialogo({ abierto: true, usuario: null })}>
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            Invitar usuario
          </Boton>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {ROLES.map((r, i) => {
          const cuantos = estado.usuarios.filter((u) => u.rol === r).length;
          const activo = rol === r;
          const admin = r === "ampirics-admin";
          return (
            <button
              key={r}
              type="button"
              aria-pressed={activo}
              onClick={() => setRol(activo ? null : r)}
              className={cn(
                "aparecer rounded-md border p-4 text-left transition-[border-color,transform,box-shadow] duration-200 ease-pista hover:-translate-y-0.5",
                admin ? "zona-oscura border-black bg-black text-white" : "border-linea bg-white",
                activo && (admin ? "ring-2 ring-rojo ring-offset-2" : "border-tinta shadow-[inset_0_0_0_1px_#111]"),
              )}
              style={{ ["--i" as string]: i }}
            >
              <div className="titular text-xl">{NOMBRE_ROL[r]}</div>
              <div className={cn("mt-1 text-sm leading-snug", admin ? "text-white/75" : "text-texto-2")}>{ALCANCE_ROL[r]}</div>
              <div className="mt-2 text-sm font-bold">
                {cuantos} usuario{cuantos === 1 ? "" : "s"}
              </div>
            </button>
          );
        })}
      </div>
      <Tabla minimo={860} key={rol ?? "todos"}>
        <thead>
          <tr>
            <Th>Usuario</Th>
            <Th>Rol</Th>
            <Th>Último acceso</Th>
            <Th>2 pasos</Th>
            <Th>Estado</Th>
            <Th className="w-24">
              <span className="sr-only">Acción</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {lista.map((u, i) => (
            <tr key={u.id} className="aparecer" style={{ ["--i" as string]: i }}>
              <Td>
                <div className="font-bold leading-tight">{u.nombre}</div>
                <div className="text-sm text-texto-3">{u.detalle ?? u.correo}</div>
              </Td>
              <Td>{NOMBRE_ROL[u.rol]}</Td>
              <Td className="whitespace-nowrap">{u.ultimo_acceso ? cuando(u.ultimo_acceso, estado.ahora) : "Nunca"}</Td>
              <Td className={cn("font-bold", u.dos_pasos ? "text-exito" : "text-rojo-oscuro")}>{u.dos_pasos ? "Sí" : "No"}</Td>
              <Td>
                {u.estado === "activo" && <Insignia tono="exito">Activo</Insignia>}
                {u.estado === "invitado" && <Insignia tono="aviso">Invitado</Insignia>}
                {u.estado === "inactivo" && <Insignia tono="neutro">Inactivo</Insignia>}
              </Td>
              <Td>
                <Boton tamano="sm" onClick={() => setDialogo({ abierto: true, usuario: u })}>
                  Editar
                </Boton>
              </Td>
            </tr>
          ))}
        </tbody>
      </Tabla>
      <DialogoUsuario abierto={dialogo.abierto} usuario={dialogo.usuario} alCambiar={(v) => setDialogo((d) => ({ ...d, abierto: v }))} />
    </>
  );
}
