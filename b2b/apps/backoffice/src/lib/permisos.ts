import type { Rol } from "./contrato";
import type { NombreIcono } from "@/datos/generado/iconos";

export interface Modulo {
  ruta: string;
  nombre: string;
  icono: NombreIcono;
  roles: Rol[];
  contador?: "pedidos" | "aprobaciones" | "solicitudes" | "devoluciones" | "pagos";
  urgente?: boolean;
}

const LCDC: Rol[] = ["lcdc-ventas", "lcdc-credito", "lcdc-almacen", "lcdc-gerencia", "ampirics-admin"];

export const MODULOS: Modulo[] = [
  { ruta: "/", nombre: "Dashboard", icono: "nav-inicio", roles: ["lcdc-gerencia", "lcdc-ventas", "lcdc-credito", "ampirics-admin"] },
  { ruta: "/pedidos", nombre: "Bandeja de pedidos", icono: "nav-pedidos", roles: LCDC, contador: "pedidos" },
  { ruta: "/credito", nombre: "Aprobaciones de crédito", icono: "est-credito-espera", roles: ["lcdc-credito", "lcdc-gerencia", "ampirics-admin"], contador: "aprobaciones", urgente: true },
  { ruta: "/clientes", nombre: "Clientes", icono: "nav-cuenta", roles: ["lcdc-ventas", "lcdc-credito", "lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/vendedores", nombre: "Vendedores", icono: "nav-vendedor", roles: ["lcdc-ventas", "lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/solicitudes", nombre: "Solicitudes de registro", icono: "est-recibido", roles: ["lcdc-ventas", "lcdc-gerencia", "ampirics-admin"], contador: "solicitudes" },
  { ruta: "/catalogo", nombre: "Catálogo (SAP)", icono: "nav-buscar-vehiculo", roles: LCDC },
  { ruta: "/devoluciones", nombre: "Devoluciones", icono: "nav-devolucion", roles: ["lcdc-almacen", "lcdc-ventas", "lcdc-gerencia", "ampirics-admin"], contador: "devoluciones" },
  { ruta: "/demanda", nombre: "Demanda no atendida", icono: "nav-buscar", roles: ["lcdc-ventas", "lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/reportes", nombre: "Reportes", icono: "nav-facturas", roles: ["lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/pagos", nombre: "Pagos por validar", icono: "nav-pagar", roles: ["lcdc-credito", "lcdc-gerencia", "ampirics-admin"], contador: "pagos" },
  { ruta: "/configuracion", nombre: "Configuración", icono: "nav-pedido-rapido", roles: ["lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/usuarios", nombre: "Usuarios y roles", icono: "est-bloqueado", roles: ["lcdc-gerencia", "ampirics-admin"] },
  { ruta: "/bitacora", nombre: "Bitácora SAP", icono: "est-despachado", roles: ["lcdc-gerencia", "ampirics-admin"] },
];

export const NOMBRE_ROL: Record<Rol, string> = {
  "tienda-dueno": "Tienda · dueño",
  "tienda-comprador": "Tienda · comprador",
  "lcdc-ventas": "Ventas",
  "lcdc-credito": "Crédito",
  "lcdc-almacen": "Almacén",
  "lcdc-gerencia": "Gerencia",
  "ampirics-admin": "Administrador",
};

export const ALCANCE_ROL: Partial<Record<Rol, string>> = {
  "lcdc-ventas": "Bandeja, clientes, solicitudes y catálogo",
  "lcdc-credito": "Aprobaciones, pagos y bloqueos",
  "lcdc-almacen": "Preparación, despacho y devoluciones",
  "lcdc-gerencia": "Todo el módulo, reportes y reglas",
  "ampirics-admin": "Usuarios, integración y configuración",
};

export function puedeVer(rol: Rol, ruta: string) {
  const modulo = MODULOS.find((m) => (m.ruta === "/" ? ruta === "/" : ruta.startsWith(m.ruta)));
  return modulo ? modulo.roles.includes(rol) : true;
}

export function modulosDe(rol: Rol) {
  return MODULOS.filter((m) => m.roles.includes(rol));
}

const GESTIONA_VENDEDORES: Rol[] = ["lcdc-gerencia", "ampirics-admin"];

export function gestionaVendedores(rol: Rol) {
  return GESTIONA_VENDEDORES.includes(rol);
}
