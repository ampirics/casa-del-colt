"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import cuentasJson from "@/datos/generado/cuentas.json";
import { Logotipo } from "@/components/marca/logotipo";
import { Boton } from "@/components/ui/boton";
import { cn } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100";
const BACKOFFICE = process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? "http://localhost:4120";
const PORTAL = process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:4110";
const DEMO = process.env.NEXT_PUBLIC_CONSOLA_URL ?? "http://localhost:4130";
const CLAVE_CONSOLA = "lcdc-demo-consola-v1";
const CLAVE_GUION = "lcdc-guion-v1";

interface Paso {
  id: string;
  titulo: string;
  decir: string[];
  hacer: string[];
  ver: string;
  enlaces?: { texto: string; href: string }[];
  ensayar?: boolean;
}

interface Acto {
  numero: string;
  titulo: string;
  donde: string;
  minutos: number;
  pasos: Paso[];
}

const bo = (ruta: string, cuenta: string) => `${BACKOFFICE}${ruta}?cuenta=${encodeURIComponent(cuenta)}`;

const ACTOS: Acto[] = [
  {
    numero: "1",
    titulo: "El problema de hoy",
    donde: "Sin pantalla. Mirando a Luis.",
    minutos: 2,
    pasos: [
      {
        id: "1a",
        titulo: "Abrir con su día a día",
        decir: [
          "Hoy sus mayoristas piden por llamada o por WhatsApp, y alguien de ventas tiene que digitar cada pedido en SAP.",
          "Lo que llega de noche o el fin de semana espera hasta el otro día. Y el crédito de cada tienda se revisa a mano.",
          "Les voy a contar un día completo de una de sus tiendas, Repuestos Rap, usando la plataforma. Todo lo que van a ver ya funciona, con su catálogo real.",
        ],
        hacer: ["No abrir nada todavía."],
        ver: "Luis y Francis asienten: reconocen el problema.",
      },
    ],
  },
  {
    numero: "2",
    titulo: "Ramón pide de noche desde el celular",
    donde: "App móvil, en el simulador de iPhone.",
    minutos: 4,
    pasos: [
      {
        id: "2a",
        titulo: "El inicio de la tienda",
        decir: [
          "Él es Ramón, el dueño de Repuestos Rap. Son las once de la noche y se dio cuenta de que le faltan amortiguadores.",
          "Al abrir la app ve su crédito disponible con ustedes y su último pedido. No tiene que llamar a nadie para saber cuánto puede pedir.",
        ],
        hacer: ["En la pantalla de acceso, tocar «Repuestos Rap · dueño».", "Mostrar el crédito disponible y el último pedido."],
        ver: "Inicio con «Repuestos Rap» y el crédito disponible en grande.",
      },
      {
        id: "2b",
        titulo: "Buscar y agregar",
        decir: [
          "Busca por código, por referencia de fábrica, por nombre o por vehículo. Estas son sus piezas, con sus precios y sus fotos.",
          "Cada pieza muestra las marcas alternativas y la existencia. Y abajo, lo que se suele comprar junto con ella.",
        ],
        hacer: ["Pestaña «Buscar».", "Tocar una pieza para ver su detalle y bajar hasta «Se compra junto con».", "Volver y tocar «+ Agregar» en dos piezas."],
        ver: "El contador del carrito sube a 2.",
      },
      {
        id: "2c",
        titulo: "Enviar el pedido",
        decir: [
          "El carrito le dice cuánto de su límite está usando. Si se pasa, el pedido no se pierde: queda en espera de que crédito lo apruebe.",
          "Envía el pedido y listo. No habló con nadie y son las once de la noche.",
        ],
        hacer: ["Tocar el carrito, arriba a la derecha.", "Tocar «Enviar pedido»."],
        ver: "Pantalla «¡Pedido recibido!» con su número.",
      },
      {
        id: "2d",
        titulo: "El asistente",
        decir: ["Si tiene una duda, le pregunta al asistente: cuánto debe, dónde va su pedido o si hay una pieza. Responde con los datos de su cuenta."],
        hacer: ["Tocar el botón rojo del asistente.", "Tocar «¿Dónde va mi pedido?»."],
        ver: "El asistente responde con el pedido que acaba de enviar.",
      },
    ],
  },
  {
    numero: "3",
    titulo: "La compradora pide desde la computadora",
    donde: "Portal web.",
    minutos: 3,
    pasos: [
      {
        id: "3a",
        titulo: "El mismo catálogo, en grande",
        decir: [
          "Ella es Yokasta, la compradora de la misma tienda. Prefiere la computadora.",
          "Es la misma cuenta y el mismo catálogo. Pero ella no ve el estado de cuenta ni puede pagar: eso es solo del dueño. Ustedes deciden qué ve cada quien.",
        ],
        hacer: ["Abrir el portal.", "Tocar «Comprador · Repuestos Rap» y luego «Entrar».", "Ir a «Catálogo» y filtrar por «Amortiguadores»."],
        ver: "Catálogo con fotos. En el menú no aparecen «Estado de cuenta» ni «Pagos».",
        enlaces: [{ texto: "Abrir el portal", href: `${PORTAL}/entrar` }],
      },
      {
        id: "3b",
        titulo: "Pedido rápido",
        decir: ["La tienda que ya sabe lo que quiere no navega: pega sus códigos y cantidades, como en Excel, y el sistema valida cada línea al momento."],
        hacer: ["Ir a «Pedido rápido».", "Escribir un código y una cantidad."],
        ver: "La línea aparece validada, con su precio y su existencia.",
        enlaces: [{ texto: "Abrir pedido rápido", href: `${PORTAL}/pedido-rapido` }],
        ensayar: true,
      },
    ],
  },
  {
    numero: "4",
    titulo: "Otra tienda pide por WhatsApp",
    donde: "WhatsApp simulado.",
    minutos: 4,
    pasos: [
      {
        id: "4a",
        titulo: "El pedido completo por chat",
        decir: [
          "Hay tiendas que nunca van a bajar una app. Para ellas, el mismo pedido se hace por WhatsApp, a cualquier hora.",
          "No es una persona contestando: es el sistema. Consulta la pieza, el precio y la existencia, y arma el pedido.",
        ],
        hacer: [
          "Escribir «Hola» y Enviar.",
          "«Ver menú» → «Consultar pieza por código» → «Enviar».",
          "Escribir «LC201115» y Enviar.",
          "Escribir «12» y Enviar.",
          "«Agregar 12 × KAYABA» → «Ver resumen» → «Confirmar pedido».",
        ],
        ver: "«Pedido P-26-10874 recibido · RD$ 42,182.64. Está aprobado y ya entró a SAP.»",
        enlaces: [{ texto: "Abrir WhatsApp simulado", href: `${DEMO}/whatsapp` }],
      },
      {
        id: "4b",
        titulo: "Lo que pasa por detrás",
        decir: [
          "Miren la derecha. En el momento en que la tienda confirmó, el pedido entró a SAP como una orden de venta, se le avisó al cliente y salió el correo.",
          "Nadie de ventas lo digitó. Eso es lo que hoy les toma tiempo y errores.",
        ],
        hacer: ["Señalar el panel «Lo que pasa por detrás»."],
        ver: "Cuatro eventos nuevos: pedido creado, orden de venta en SAP, mensaje de WhatsApp y correo.",
        enlaces: [{ texto: "Abrir WhatsApp simulado", href: `${DEMO}/whatsapp` }],
      },
    ],
  },
  {
    numero: "5",
    titulo: "La mañana siguiente en La Casa del Colt",
    donde: "Backoffice.",
    minutos: 5,
    pasos: [
      {
        id: "5a",
        titulo: "Ventas abre su bandeja",
        decir: [
          "Son las ocho de la mañana. Ventas abre el sistema y ya tiene todo lo que entró de noche, por app, por web y por WhatsApp, en una sola bandeja.",
          "Ve qué entró fuera de horario y qué está esperando por crédito.",
        ],
        hacer: ["Abrir el backoffice como ventas.", "Recorrer la bandeja de pedidos.", "Abrir un pedido para ver sus líneas y su línea de tiempo."],
        ver: "Bandeja con los pedidos, el canal de cada uno y su estado.",
        enlaces: [{ texto: "Abrir backoffice · ventas", href: bo("/pedidos", "ventas@lcdc.demo") }],
      },
      {
        id: "5b",
        titulo: "Crédito aprueba",
        decir: [
          "Los pedidos que pasan el límite no se rechazan solos ni se cuelan: le llegan a crédito, con el saldo y las facturas de la tienda al lado.",
          "Aprueba o rechaza con un clic, y queda registrado quién lo hizo.",
        ],
        hacer: ["Abrir el backoffice como crédito.", "Entrar a «Aprobaciones de crédito».", "Abrir una y aprobarla."],
        ver: "El pedido sale de la lista de aprobaciones y pasa a aprobado.",
        enlaces: [{ texto: "Abrir backoffice · crédito", href: bo("/credito", "credito@lcdc.demo") }],
        ensayar: true,
      },
      {
        id: "5c",
        titulo: "Las reglas son de ustedes",
        decir: [
          "Hubo cosas en las que Luis y Francis respondieron distinto en el cuestionario. No las decidimos nosotros: son interruptores que ustedes encienden o apagan.",
          "Por ejemplo, si los precios se ven sin iniciar sesión, o a quién se le paga la comisión de un pedido que entra solo.",
        ],
        hacer: ["Abrir el backoffice como gerencia.", "Entrar a «Configuración» y mostrar las reglas."],
        ver: "Lista de reglas con sus interruptores.",
        enlaces: [{ texto: "Abrir backoffice · gerencia", href: bo("/configuracion", "gerencia@lcdc.demo") }],
        ensayar: true,
      },
    ],
  },
  {
    numero: "6",
    titulo: "El vendedor en la calle",
    donde: "App móvil y backoffice.",
    minutos: 5,
    pasos: [
      {
        id: "6a",
        titulo: "Su día",
        decir: [
          "Él es Luis Almonte, uno de sus ocho vendedores. Usa la misma app, pero ve otra cosa: su meta del mes, su comisión y su ruta de hoy.",
          "Los clientes de su cartera vienen de SAP. No hay que crearlos otra vez.",
        ],
        hacer: ["En la app: «Cuenta» → «Perfil» → «Cerrar sesión».", "Tocar «Vendedor · Luis Almonte».", "Mostrar la meta, la comisión y la ruta. Tocar «Registrar visita» en Repuestos Rap."],
        ver: "«Mi día» con la meta del mes y la visita marcada.",
      },
      {
        id: "6b",
        titulo: "Toma el pedido por el cliente",
        decir: [
          "Está en la tienda y toma el pedido ahí mismo, a nombre del cliente. Puede dar un descuento hasta el tope que ustedes le fijen.",
          "Si se pasa del tope, el pedido se envía, pero el descuento queda esperando a que gerencia lo apruebe.",
        ],
        hacer: ["Tocar «Tomar pedido» en Repuestos Rap.", "Agregar dos piezas y abrir el carrito.", "Bajar hasta «Descuento del vendedor» y subirlo a 4 %.", "Tocar «Enviar pedido»."],
        ver: "«¡Pedido recibido!» con «Tomado por Luis Almonte» y el descuento.",
      },
      {
        id: "6c",
        titulo: "Ustedes los ven a todos",
        decir: [
          "En el backoffice, gerencia ve a cada vendedor: cuánto lleva vendido, cuánto le falta para la meta y cuánto va de comisión.",
          "Y en el mapa, dónde está cada uno y a quién está visitando.",
        ],
        hacer: ["Abrir «Vendedores» en el backoffice.", "Tocar un vendedor para ver su cartera y cambiarle la meta.", "Tocar «Dónde están»."],
        ver: "Lista de nueve vendedores y el mapa con sus posiciones.",
        enlaces: [{ texto: "Abrir backoffice · vendedores", href: bo("/vendedores", "gerencia@lcdc.demo") }],
      },
      {
        id: "6d",
        titulo: "Un descuento por aprobar",
        decir: ["Este pedido lo tomó una vendedora con 8 % de descuento, y su tope es 5 %. Gerencia decide: lo aprueba o lo deja a precio de lista."],
        hacer: ["Ir a «Bandeja de pedidos» y abrir el P-26-10892.", "Tocar «Aprobar descuento»."],
        ver: "El aviso del descuento desaparece y el pedido se puede aprobar.",
        enlaces: [{ texto: "Abrir la bandeja", href: bo("/pedidos", "gerencia@lcdc.demo") }],
      },
    ],
  },
  {
    numero: "7",
    titulo: "¿Y si SAP se cae?",
    donde: "Consola de la demo y WhatsApp simulado.",
    minutos: 3,
    pasos: [
      {
        id: "7a",
        titulo: "Apagar SAP a propósito",
        decir: [
          "Esta es la pregunta que más nos importa. SAP se cae, o está en mantenimiento, o se va el internet de la oficina. ¿Se pierde el pedido?",
          "Voy a apagarlo ahora mismo.",
        ],
        hacer: ["Abrir el panel de control.", "Tocar «Simular caída de SAP»."],
        ver: "SAP aparece caído.",
        enlaces: [{ texto: "Abrir el panel de control", href: `${DEMO}/consola/control` }],
        ensayar: true,
      },
      {
        id: "7b",
        titulo: "El pedido no se pierde",
        decir: [
          "La tienda pide igual. Le decimos que su pedido quedó guardado y que entra solo cuando SAP vuelva.",
          "El pedido espera en una cola y se reintenta: al minuto, a los dos, a los cuatro.",
        ],
        hacer: ["Hacer un pedido por WhatsApp, igual que antes.", "Abrir «Cola» en la consola y mostrar el pedido esperando."],
        ver: "El bot dice «SAP no responde ahora mismo: tu pedido quedó guardado».",
        enlaces: [{ texto: "Abrir WhatsApp simulado", href: `${DEMO}/whatsapp` }, { texto: "Abrir la cola", href: `${DEMO}/consola/cola` }],
        ensayar: true,
      },
      {
        id: "7c",
        titulo: "SAP vuelve",
        decir: ["Prendo SAP y los pedidos entran en orden, sin que nadie haga nada. Ningún pedido se pierde."],
        hacer: ["Volver al panel de control y tocar «Restaurar SAP»."],
        ver: "La cola se vacía y aparecen las órdenes de venta.",
        enlaces: [{ texto: "Abrir el panel de control", href: `${DEMO}/consola/control` }],
        ensayar: true,
      },
    ],
  },
  {
    numero: "8",
    titulo: "Cobrar",
    donde: "App móvil.",
    minutos: 3,
    pasos: [
      {
        id: "8a",
        titulo: "La tienda bloqueada",
        decir: [
          "Esta otra tienda tiene una factura con más de sesenta días. Con su regla, no puede pedir.",
          "No tiene que llamar a cobros para enterarse: la app se lo dice y le deja pagar ahí mismo.",
        ],
        hacer: ["Cerrar sesión y tocar «Rep. y Accesorios Santiago».", "Mostrar el aviso «Tu cuenta está bloqueada»."],
        ver: "Aviso de cuenta bloqueada y la factura vencida.",
      },
      {
        id: "8b",
        titulo: "Paga y se desbloquea",
        decir: [
          "Paga con tarjeta por Azul. La tarjeta nunca pasa por nuestros servidores: la cobra Azul.",
          "En cuanto el pago se aprueba, la cuenta se desbloquea sola y el pago se aplica a la factura.",
        ],
        hacer: ["Tocar «Pagar facturas vencidas».", "Usar la tarjeta de prueba 4242 4242 4242 4242 y pagar."],
        ver: "Pago aprobado y la cuenta sin el aviso de bloqueo.",
      },
    ],
  },
  {
    numero: "9",
    titulo: "La propuesta",
    donde: "El PDF de la propuesta.",
    minutos: 6,
    pasos: [
      {
        id: "9a",
        titulo: "Qué se implementa",
        decir: [
          "Lo que vieron ya existe. No les vamos a cobrar por construirlo: lo que se contrata es implementarlo en La Casa del Colt.",
          "Eso es conectarlo con su SAP, configurarlo con sus reglas, cargar sus clientes y sus vendedores, y acompañarlos en un piloto con cuatro tiendas.",
        ],
        hacer: ["Abrir la propuesta en la página 2."],
        ver: "Página «Una plataforma, cinco piezas».",
        enlaces: [{ texto: "Abrir la propuesta", href: `${DEMO}/propuesta.pdf#page=2` }],
      },
      {
        id: "9b",
        titulo: "Cuándo",
        decir: [
          "Son ocho semanas de trabajo, con un avance que ustedes ven cada viernes.",
          "Si firmamos antes del primero de diciembre y tenemos los accesos a SAP, el piloto sale en vivo el 29 de enero.",
          "Lo único que puede mover esa fecha es el acceso a SAP, que depende de Advisory Group.",
        ],
        hacer: ["Pasar a la página 3."],
        ver: "Plan de implementación con fechas.",
        enlaces: [{ texto: "Abrir la propuesta", href: `${DEMO}/propuesta.pdf#page=3` }],
      },
      {
        id: "9c",
        titulo: "Cuánto y cómo se paga",
        decir: [
          "Les traemos tres formas de contratarlo. La que recomendamos es que nosotros la operemos: ustedes no necesitan personal técnico.",
          "La implementación se paga en tres partes, y cada una va atada a algo que ustedes ya vieron funcionando.",
          "La nube, WhatsApp y Azul van a su nombre. Nosotros no les revendemos nada.",
        ],
        hacer: ["Pasar por las páginas 4 y 5, y detenerse en el resumen de la 7."],
        ver: "Tabla «Las tres opciones, lado a lado».",
        enlaces: [{ texto: "Abrir la propuesta", href: `${DEMO}/propuesta.pdf#page=4` }],
      },
      {
        id: "9d",
        titulo: "Sin sorpresas",
        decir: [
          "Esta página dice qué garantiza cada parte. La plataforma vive en su nube, con respaldo diario. Si quieren que un segundo servidor tome el relevo solo, es opcional y está cotizado aparte.",
          "Y detrás de esto hay un equipo, no una sola persona.",
        ],
        hacer: ["Mostrar la página 6."],
        ver: "Página «Qué garantiza cada parte».",
        enlaces: [{ texto: "Abrir la propuesta", href: `${DEMO}/propuesta.pdf#page=6` }],
      },
      {
        id: "9e",
        titulo: "Cerrar",
        decir: ["¿Cuál de las tres opciones se parece más a como ustedes quieren trabajar?", "Para arrancar el primero de diciembre necesitamos dos cosas: la firma y el contacto de Advisory Group."],
        hacer: ["Callar y dejar que respondan.", "Anotar lo que pidan cambiar."],
        ver: "Salen de la reunión con una fecha para la respuesta.",
      },
    ],
  },
];

const SERVICIOS = [
  { nombre: "API", url: `${API}/docs` },
  { nombre: "Portal web", url: `${PORTAL}/entrar` },
  { nombre: "Backoffice", url: BACKOFFICE },
  { nombre: "Simulador de SAP", url: "http://localhost:4140/docs" },
];

type Resultado = { texto: string; bien: boolean };

async function reiniciarApi(): Promise<Resultado[]> {
  const admin = cuentasJson.cuentas.find((c) => c.rol === "ampirics-admin");
  const sesion = await fetch(`${API}/v1/sesion`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ usuario: admin?.usuario, clave: cuentasJson.clave_demo }) });
  if (!sesion.ok) throw new Error("sesion");
  const { token } = (await sesion.json()) as { token: string };
  const accion = async (nombre: string, texto: string): Promise<Resultado> => {
    const r = await fetch(`${API}/v1/demo/acciones`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ accion: nombre }) });
    return { texto, bien: r.ok };
  };
  return [await accion("reiniciar_datos", "Datos de la API y del portal web reiniciados"), await accion("restaurar_sap", "SAP conectado")];
}

export default function Guion() {
  const [hechos, setHechos] = useState<string[]>([]);
  const [cargado, setCargado] = useState(false);
  const [reiniciando, setReiniciando] = useState(false);
  const [resultado, setResultado] = useState<Resultado[] | null>(null);
  const [servicios, setServicios] = useState<Record<string, boolean | null>>({});

  useEffect(() => {
    try {
      setHechos(JSON.parse(window.localStorage.getItem(CLAVE_GUION) ?? "[]") as string[]);
    } catch {
      setHechos([]);
    }
    setCargado(true);
  }, []);

  useEffect(() => {
    if (cargado) window.localStorage.setItem(CLAVE_GUION, JSON.stringify(hechos));
  }, [hechos, cargado]);

  async function revisarServicios() {
    setServicios(Object.fromEntries(SERVICIOS.map((s) => [s.nombre, null])));
    for (const s of SERVICIOS) {
      const bien = await fetch(s.url, { mode: "no-cors", cache: "no-store" }).then(
        () => true,
        () => false,
      );
      setServicios((v) => ({ ...v, [s.nombre]: bien }));
    }
  }

  useEffect(() => {
    void revisarServicios();
  }, []);

  async function reiniciar() {
    setReiniciando(true);
    const lista: Resultado[] = [];
    window.localStorage.removeItem(CLAVE_CONSOLA);
    lista.push({ texto: "Consola y WhatsApp simulado reiniciados", bien: true });
    try {
      lista.push(...(await reiniciarApi()));
    } catch {
      lista.push({ texto: "No se pudo reiniciar la API: revisa que esté arriba", bien: false });
    }
    setHechos([]);
    lista.push({ texto: "Guion desmarcado", bien: true });
    setResultado(lista);
    setReiniciando(false);
    void revisarServicios();
  }

  const alternar = (id: string) => setHechos((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));
  const total = ACTOS.reduce((a, x) => a + x.pasos.length, 0);
  const minutos = ACTOS.reduce((a, x) => a + x.minutos, 0);

  return (
    <div className="min-h-dvh bg-lienzo pb-24">
      <header className="zona-oscura sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 bg-black px-4 py-3 text-white md:px-8">
        <Link href="/" aria-label="Volver al selector de cuentas">
          <Logotipo />
        </Link>
        <div className="mr-auto leading-tight">
          <p className="titular text-xl">Guion de la presentación</p>
          <p className="text-sm text-white/70">
            {hechos.length} de {total} pasos validados · unos {minutos} minutos
          </p>
        </div>
        <Boton variante="rojo" onClick={reiniciar} disabled={reiniciando}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          {reiniciando ? "Reiniciando…" : "Reiniciar"}
        </Boton>
      </header>

      <main className="mx-auto max-w-4xl px-4 md:px-8">
        <section className="mt-6 border border-linea bg-white p-5">
          <h2 className="titular text-lg">Antes de empezar</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-texto-2">
            <li>
              Toca <b className="text-texto">Reiniciar</b>, arriba. Deja la consola, el WhatsApp, la API y el portal como al principio, y conecta SAP.
            </li>
            <li>El backoffice se reinicia solo cada vez que lo abres desde los botones de este guion.</li>
            <li>
              En la app móvil: «Cuenta» → «Perfil» → <b className="text-texto">Reiniciar datos de la demo</b>.
            </li>
            <li>
              Ten la app abierta en el simulador y este guion en otra ventana: <span className="cifra text-texto">{DEMO}/guion</span>
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {SERVICIOS.map((s) => (
              <span key={s.nombre} className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 rounded-full", servicios[s.nombre] == null ? "bg-linea-fuerte" : servicios[s.nombre] ? "bg-[#178A4C]" : "bg-rojo-fuerte")} />
                {s.nombre}
                {servicios[s.nombre] === false ? <span className="font-semibold text-rojo-oscuro">no responde</span> : null}
              </span>
            ))}
          </div>
          {resultado ? (
            <ul className="mt-4 space-y-1 border-t border-linea pt-3 text-sm" role="status">
              {resultado.map((r) => (
                <li key={r.texto} className={cn("flex items-center gap-2", r.bien ? "text-[#178A4C]" : "font-semibold text-rojo-oscuro")}>
                  {r.bien ? <Check className="h-4 w-4" aria-hidden /> : <span aria-hidden>×</span>}
                  {r.texto}
                </li>
              ))}
              <li className="text-texto-3">Si tenías la consola o el WhatsApp abiertos en otra pestaña, recárgalos.</li>
            </ul>
          ) : null}
        </section>

        {ACTOS.map((acto) => (
          <section key={acto.numero} className="mt-10">
            <div className="flex items-baseline gap-3">
              <span className="titular text-4xl text-rojo-fuerte">{acto.numero}</span>
              <div>
                <h2 className="titular text-2xl">{acto.titulo}</h2>
                <p className="text-sm text-texto-3">
                  {acto.donde} · {acto.minutos} min
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-4">
              {acto.pasos.map((p) => {
                const hecho = hechos.includes(p.id);
                return (
                  <article key={p.id} className={cn("border bg-white p-5 transition-colors", hecho ? "border-[#178A4C]" : "border-linea")}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-bold">{p.titulo}</h3>
                      {p.ensayar ? <span className="bg-[#FFF1D6] px-2 py-1 text-xs font-bold text-[#8A5300]">Ensayar antes</span> : null}
                    </div>

                    <p className="mt-4 text-xs font-bold uppercase tracking-wider text-rojo-oscuro">Qué decir</p>
                    <div className="mt-1.5 space-y-2 text-lg leading-relaxed">
                      {p.decir.map((d) => (
                        <p key={d}>{d}</p>
                      ))}
                    </div>

                    <p className="mt-5 text-xs font-bold uppercase tracking-wider text-texto-3">Qué hacer</p>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-texto-2">
                      {p.hacer.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ol>
                    {p.enlaces ? (
                      <ul className="mt-3 space-y-2">
                        {p.enlaces.map((e) => (
                          <li key={e.href} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <Boton asChild tamano="sm">
                              <a href={e.href} target="_blank" rel="noreferrer">
                                {e.texto}
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                              </a>
                            </Boton>
                            <a href={e.href} target="_blank" rel="noreferrer" className="cifra break-all text-sm text-texto-2 underline underline-offset-2">
                              {e.href}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-texto-3">Sin dirección: {acto.donde.replace(/\.$/, "")}.</p>
                    )}

                    <label className={cn("mt-5 flex cursor-pointer items-start gap-3 border-t border-linea pt-4", hecho && "text-[#178A4C]")}>
                      <input type="checkbox" checked={hecho} onChange={() => alternar(p.id)} className="mt-1 h-5 w-5 accent-[#178A4C]" />
                      <span>
                        <span className="block text-xs font-bold uppercase tracking-wider">Debe verse</span>
                        <span className="font-semibold">{p.ver}</span>
                      </span>
                    </label>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
