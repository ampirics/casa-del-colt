"use client";

import { useEffect, useState } from "react";
import { toast } from "@/lib/avisos";
import { usePaneles } from "@/components/shell/paneles";
import { Boton } from "@/components/ui/boton";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo, Etiqueta, Interruptor, Segmentado, Selector } from "@/components/ui/controles";
import { useDemo, vendedoresActivos, TEXTO_CONTADO } from "@/datos/demo";
import { LISTAS, TIPOS } from "@/datos/semilla";
import type { Cliente, PreciosCliente, TipoCliente, TipoPago } from "@/lib/mayoreo";
import { rd } from "@/lib/formato";
import { gestionaVendedores } from "@/lib/permisos";
import { esperar } from "@/lib/utils";

export const PRECIOS_CLIENTE: { valor: PreciosCliente; texto: string }[] = [
  { valor: "regla", texto: "Usa la regla general" },
  { valor: "ver", texto: "Ver precios" },
  { valor: "ocultar", texto: "Ocultar precios" },
];

export function soloDigitos(texto: string) {
  return texto.replace(/\D/g, "");
}

export function formatoRnc(texto: string) {
  const d = soloDigitos(texto);
  if (d.length === 9) return `${d[0]}-${d.slice(1, 3)}-${d.slice(3, 8)}-${d[8]}`;
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 10)}-${d[10]}`;
  return texto.trim();
}

export function formatoTelefono(texto: string) {
  const d = soloDigitos(texto);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : texto.trim();
}

export function correoValido(texto: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim());
}

interface Datos {
  razon: string;
  nombre: string;
  rnc: string;
  ciudad: string;
  direccion: string;
  telefono: string;
  correo: string;
  contacto: string;
  tipo: TipoCliente;
  lista: string;
  vendedor: string;
  pago: TipoPago;
  limite: string;
  plazo: string;
  precios: PreciosCliente;
  blanca: boolean;
}

function desde(cliente: Cliente | null, vendedor: string): Datos {
  if (!cliente) {
    return {
      razon: "", nombre: "", rnc: "", ciudad: "", direccion: "", telefono: "", correo: "", contacto: "",
      tipo: "Mayorista B", lista: "Mayoreo 3", vendedor, pago: "credito", limite: "100000", plazo: "30", precios: "regla", blanca: false,
    };
  }
  return {
    razon: cliente.razon_social,
    nombre: cliente.nombre,
    rnc: cliente.rnc,
    ciudad: cliente.ciudad,
    direccion: cliente.direccion,
    telefono: cliente.telefono,
    correo: cliente.correo,
    contacto: cliente.contacto,
    tipo: cliente.tipo,
    lista: cliente.lista,
    vendedor: cliente.vendedor,
    pago: cliente.pago,
    limite: cliente.limite ? String(cliente.limite) : "",
    plazo: cliente.plazo_dias ? String(cliente.plazo_dias) : "",
    precios: cliente.precios,
    blanca: cliente.lista_blanca,
  };
}

function MensajeError({ children }: { children: string }) {
  return <p className="mt-1.5 text-sm text-rojo-oscuro">{children}</p>;
}

export function DialogoCliente({ abierto, alCambiar, cliente = null }: { abierto: boolean; alCambiar: (v: boolean) => void; cliente?: Cliente | null }) {
  const { estado, enviar } = useDemo();
  const { abrir } = usePaneles();
  const vendedores = vendedoresActivos(estado);
  const [d, setD] = useState<Datos>(() => desde(cliente, vendedores[0] ?? ""));
  const [guardando, setGuardando] = useState(false);
  const [intentado, setIntentado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setD(desde(cliente, vendedoresActivos(estado)[0] ?? ""));
    setIntentado(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, cliente?.id]);

  const poner = (cambios: Partial<Datos>) => setD((previo) => ({ ...previo, ...cambios }));
  const mueveCartera = gestionaVendedores(estado.cuenta.rol);
  const listaVendedores = vendedores.includes(d.vendedor) || !d.vendedor ? vendedores : [d.vendedor, ...vendedores];

  const rnc = soloDigitos(d.rnc);
  const telefono = soloDigitos(d.telefono);
  const limite = Number(soloDigitos(d.limite));
  const plazo = Number(soloDigitos(d.plazo));
  const repetido = estado.clientes.find((c) => c.id !== cliente?.id && soloDigitos(c.rnc) === rnc);

  const errores = {
    razon: d.razon.trim().length < 4 ? "Escribe la razón social completa." : null,
    rnc: rnc.length !== 9 && rnc.length !== 11 ? "El RNC tiene 9 dígitos (empresa) u 11 (cédula), por ejemplo 1-31-48207-5." : repetido ? `Ese RNC ya es de ${repetido.nombre} (${repetido.codigo}).` : null,
    ciudad: d.ciudad.trim().length < 2 ? "Falta la ciudad." : null,
    direccion: d.direccion.trim().length < 4 ? "Falta la dirección." : null,
    telefono: telefono.length !== 10 ? "El teléfono tiene 10 dígitos, por ejemplo 809-555-0142." : null,
    correo: d.correo.trim() && !correoValido(d.correo) ? "Ese correo no es válido." : null,
    contacto: d.contacto.trim().length < 3 ? "Falta la persona de contacto." : null,
    limite: d.pago === "credito" && !(limite > 0) ? "A crédito, el límite debe ser mayor que cero." : null,
    plazo: d.pago === "credito" && !(plazo > 0 && plazo <= 180) ? "El plazo va de 1 a 180 días." : null,
  };
  const listo = Object.values(errores).every((e) => e === null);
  const ver = (clave: keyof typeof errores, valor: string) => (intentado || valor.trim().length > 0 ? errores[clave] : null);

  async function guardar() {
    if (!listo) {
      setIntentado(true);
      return;
    }
    setGuardando(true);
    await esperar(700);
    const razon_social = d.razon.trim();
    const nombre = d.nombre.trim() || razon_social.replace(/,?\s*(SRL|EIRL|SA|SAS)\.?$/i, "").trim();
    const comunes = {
      nombre,
      razon_social,
      rnc: formatoRnc(d.rnc),
      direccion: d.direccion.trim(),
      ciudad: d.ciudad.trim(),
      telefono: formatoTelefono(d.telefono),
      correo: d.correo.trim(),
      contacto: d.contacto.trim(),
      tipo: d.tipo,
      lista: d.lista,
      vendedor: d.vendedor,
      pago: d.pago,
      precios: d.precios,
      limite: d.pago === "credito" ? limite : 0,
      plazo_dias: d.pago === "credito" ? plazo : 0,
    };
    const condicion = d.pago === "credito" ? `Crédito de ${rd(limite)} a ${plazo} días` : TEXTO_CONTADO;
    if (cliente) {
      enviar({ tipo: "cliente/cambiar", id: cliente.id, cambios: comunes });
      toast(`${nombre} actualizado`, { description: `${condicion} · ${d.lista} · vendedor ${d.vendedor}.` });
    } else {
      const numero = Math.max(...estado.clientes.map((c) => Number(c.codigo.replace("C-", "")))) + 1;
      const codigo = `C-${String(numero).padStart(5, "0")}`;
      const nuevo: Cliente = {
        ...comunes,
        id: `nuevo-${numero}`,
        codigo,
        ruta_vendedor: estado.vendedores.find((v) => v.nombre === d.vendedor)?.ruta ?? "",
        usado: 0,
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
      enviar({ tipo: "cliente/nuevo", cliente: nuevo });
      toast(`${nombre} creado en SAP`, { description: `Socio de negocio ${codigo} · ${condicion} · vendedor ${d.vendedor}.` });
      abrir("cliente", nuevo.id);
    }
    setGuardando(false);
    alCambiar(false);
  }

  const p = cliente ? "ed" : "n";

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      ancho="lg"
      titulo={cliente ? `Editar ${cliente.nombre}` : "Nuevo cliente"}
      descripcion={cliente ? "Los cambios se escriben en el socio de negocio de SAP." : "Se crea como socio de negocio en SAP con su forma de pago, su lista de precios y su vendedor."}
      pie={
        <>
          {intentado && !listo && <span className="mr-auto text-sm font-semibold text-rojo-oscuro">Revisa los campos marcados.</span>}
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          <Boton variante="primario" cargando={guardando} onClick={guardar}>
            {cliente ? "Guardar en SAP" : "Crear en SAP"}
          </Boton>
        </>
      }
    >
      <h3 className="mb-3 text-lg font-bold">Datos del cliente</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Etiqueta htmlFor={`${p}-razon`}>Razón social</Etiqueta>
          <Campo id={`${p}-razon`} value={d.razon} onChange={(e) => poner({ razon: e.target.value })} placeholder="Repuestos La Unión, SRL" aria-invalid={Boolean(ver("razon", d.razon))} />
          {ver("razon", d.razon) && <MensajeError>{ver("razon", d.razon)!}</MensajeError>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-nombre`}>Nombre comercial</Etiqueta>
          <Campo id={`${p}-nombre`} value={d.nombre} onChange={(e) => poner({ nombre: e.target.value })} placeholder="Repuestos La Unión" />
          <p className="mt-1.5 text-sm text-texto-2">Vacío, se usa la razón social sin «SRL».</p>
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-rnc`}>RNC</Etiqueta>
          <Campo id={`${p}-rnc`} value={d.rnc} onChange={(e) => poner({ rnc: e.target.value })} placeholder="1-31-00000-0" className="cifra" inputMode="numeric" aria-invalid={Boolean(ver("rnc", d.rnc))} />
          {ver("rnc", d.rnc) && <MensajeError>{ver("rnc", d.rnc)!}</MensajeError>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-ciudad`}>Ciudad</Etiqueta>
          <Campo id={`${p}-ciudad`} value={d.ciudad} onChange={(e) => poner({ ciudad: e.target.value })} placeholder="Santiago" aria-invalid={Boolean(ver("ciudad", d.ciudad))} />
          {ver("ciudad", d.ciudad) && <MensajeError>{ver("ciudad", d.ciudad)!}</MensajeError>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-direccion`}>Dirección</Etiqueta>
          <Campo id={`${p}-direccion`} value={d.direccion} onChange={(e) => poner({ direccion: e.target.value })} placeholder="Av. Estrella Sadhalá 112" aria-invalid={Boolean(ver("direccion", d.direccion))} />
          {ver("direccion", d.direccion) && <MensajeError>{ver("direccion", d.direccion)!}</MensajeError>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-contacto`}>Persona de contacto</Etiqueta>
          <Campo id={`${p}-contacto`} value={d.contacto} onChange={(e) => poner({ contacto: e.target.value })} placeholder="Nombre y apellido" aria-invalid={Boolean(ver("contacto", d.contacto))} />
          {ver("contacto", d.contacto) && <MensajeError>{ver("contacto", d.contacto)!}</MensajeError>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-telefono`}>Teléfono</Etiqueta>
          <Campo id={`${p}-telefono`} value={d.telefono} onChange={(e) => poner({ telefono: e.target.value })} placeholder="809-555-0000" className="cifra" inputMode="tel" aria-invalid={Boolean(ver("telefono", d.telefono))} />
          {ver("telefono", d.telefono) && <MensajeError>{ver("telefono", d.telefono)!}</MensajeError>}
        </div>
        <div className="sm:col-span-2">
          <Etiqueta htmlFor={`${p}-correo`}>Correo</Etiqueta>
          <Campo id={`${p}-correo`} type="email" value={d.correo} onChange={(e) => poner({ correo: e.target.value })} placeholder="compras@tienda.com" aria-invalid={Boolean(errores.correo)} />
          {errores.correo && <MensajeError>{errores.correo}</MensajeError>}
        </div>
      </div>

      <h3 className="mb-3 mt-6 border-t border-linea-suave pt-5 text-lg font-bold">Condiciones de venta</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor={`${p}-tipo`}>Tipo de cliente</Etiqueta>
          <Selector id={`${p}-tipo`} value={d.tipo} onChange={(e) => poner({ tipo: e.target.value as TipoCliente })}>
            {TIPOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-lista`}>Lista de precios</Etiqueta>
          <Selector id={`${p}-lista`} value={d.lista} onChange={(e) => poner({ lista: e.target.value })}>
            {LISTAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-vendedor`}>Vendedor asignado</Etiqueta>
          <Selector id={`${p}-vendedor`} value={d.vendedor} disabled={Boolean(cliente) && !mueveCartera} onChange={(e) => poner({ vendedor: e.target.value })}>
            {listaVendedores.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Selector>
          {cliente && !mueveCartera && <p className="mt-1.5 text-sm text-texto-2">Mover un cliente de cartera lo hace gerencia.</p>}
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-precios`}>Precios en la app y el portal</Etiqueta>
          <Selector id={`${p}-precios`} value={d.precios} onChange={(e) => poner({ precios: e.target.value as PreciosCliente })}>
            {PRECIOS_CLIENTE.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </Selector>
        </div>
      </div>

      <h3 className="mb-3 mt-6 border-t border-linea-suave pt-5 text-lg font-bold">Tipo de pago</h3>
      <Segmentado
        etiqueta="Tipo de pago"
        valor={d.pago}
        alCambiar={(pago) => poner({ pago })}
        opciones={[
          { valor: "credito", texto: "Crédito" },
          { valor: "contado", texto: "Contado" },
        ]}
      />
      {d.pago === "credito" ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <Etiqueta htmlFor={`${p}-limite`}>Límite de crédito (RD$)</Etiqueta>
            <Campo id={`${p}-limite`} inputMode="numeric" className="cifra" value={d.limite} onChange={(e) => poner({ limite: e.target.value })} aria-invalid={Boolean(ver("limite", d.limite))} />
            {ver("limite", d.limite) && <MensajeError>{ver("limite", d.limite)!}</MensajeError>}
          </div>
          <div>
            <Etiqueta htmlFor={`${p}-plazo`}>Plazo (días)</Etiqueta>
            <Campo id={`${p}-plazo`} inputMode="numeric" className="cifra" value={d.plazo} onChange={(e) => poner({ plazo: e.target.value })} aria-invalid={Boolean(ver("plazo", d.plazo))} />
            {ver("plazo", d.plazo) && <MensajeError>{ver("plazo", d.plazo)!}</MensajeError>}
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-[3px] bg-lienzo px-3 py-2.5 text-sm text-texto-2">
          <strong className="text-tinta">{TEXTO_CONTADO}.</strong> Sin límite ni plazo: cada pedido espera su pago con tarjeta o transferencia.
          {cliente && cliente.usado > 0 && ` Lo que ya debe (${rd(cliente.usado)}) se sigue cobrando.`}
        </p>
      )}

      {!cliente && (
        <div className="mt-6 flex items-start gap-4 border-t border-linea-suave pt-5">
          <div className="flex-1">
            <div className="font-bold">Agregar a la lista blanca del piloto</div>
            <p className="text-sm text-texto-2">Puede pedir aunque el modo piloto esté en «solo lista blanca».</p>
          </div>
          <Interruptor etiqueta="Agregar a la lista blanca" activo={d.blanca} alCambiar={(v) => poner({ blanca: v })} />
        </div>
      )}
    </Dialogo>
  );
}
