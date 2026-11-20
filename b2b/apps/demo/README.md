# Consola de la demo y WhatsApp simulado

Dueño: Yahinniel. Puerto 4130. Next.js 16, React, TypeScript y Tailwind, con las mismas versiones que el backoffice.

## Correrla

```bash
cd b2b/apps/demo
npm install
npm run dev
```

`npm run dev` (y `npm run build`) primero corre `scripts/sincronizar.mjs`, que copia el logo y los íconos de `paquetes/marca`, las tiendas y cuentas de `datos/` y un recorte del catálogo real (`frontend/assets/colt/productos.json`). Esas copias no se suben al repo.

La app funciona sola. Con `docker compose up` desde `b2b/` además responde la API falsa (4100), salen las fotos del catálogo (4180) y Mailpit (4160). La consola también corre en Docker: `docker compose up demo` (servicio en el 4130, con `apps/demo/Dockerfile`).

| Variable | Por defecto |
|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4100` |
| `NEXT_PUBLIC_BACKOFFICE_URL` | `http://localhost:4120` |
| `NEXT_PUBLIC_PORTAL_URL` | `http://localhost:4110` |
| `NEXT_PUBLIC_MAILPIT_URL` | `http://localhost:4160` |
| `NEXT_PUBLIC_FOTOS_URL` | `http://localhost:4180` |

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | DEMO-00 · selector de cuenta. Las cuentas del Colt abren el backoffice con `?cuenta=`; las de tienda, el portal; el administrador, la consola |
| `/consola/mapa` | DEMO-01 · mapa del entorno |
| `/consola/control` | DEMO-02 · panel de control |
| `/consola/base-de-datos` | DEMO-03 · visor de base de datos |
| `/consola/cola` | DEMO-04 · cola de pedidos |
| `/consola/correo` | DEMO-05 · bandeja de correo simulada |
| `/consola/pasarela` | DEMO-06 · pasarela de pago simulada |
| `/consola/eventos` | DEMO-07 · registro de eventos en vivo |
| `/whatsapp` | SIM-WA-01 a 07 · chat del bot y, al lado, lo que pasa por detrás |

Las pestañas de la consola son rutas hermanas. Los detalles (un registro de la base, un correo en pantalla angosta, la verificación del banco, reiniciar) se abren en panel lateral o diálogo, nunca en una ruta anidada.

## La historia en orden

1. La consola arranca el jueves 19 de noviembre a las 11:41 p.m., con SAP en línea y la cola vacía. El reloj corre en vivo.
2. Panel de control · pedido nocturno: Repuestos Rap pide 6 líneas por RD$ 94,700.90 desde la app. Pasa el disponible, queda en espera de crédito y crea el borrador 4470 en SAP. Es el mismo P-26-10874 que muestra el backoffice; el enlace lo abre allí como crédito.
3. Simular caída de SAP y volver a pedir: el pedido entra a la cola con reintentos 1, 2, 4, 8 y 16 min. Restaurar SAP los vacía en orden.
4. Adelantar reloj: salta a las 7:00 a.m. y llegan los pedidos de la noche de la semilla.
5. Generar factura y emitir nota de crédito: crean el documento, el evento de SAP y el correo de la tienda.
6. Pasarela: la tienda paga con tarjeta de prueba (2231 aprueba, 0051 rechaza, 3333 pide verificación). Si Santiago paga lo de más de 60 días, queda desbloqueada; si KyP paga su pedido, el pedido entra a SAP.
7. WhatsApp: se chatea como Rap (crédito justo), Norteños, Santiago (bloqueada) o KyP (sin crédito), o como un número nuevo que se registra por RNC.

El selector de tienda cambia a quién afectan las acciones del panel, el correo y la pasarela.

## Qué está simulado

- Todo el estado vive en el navegador y se guarda en `localStorage`: la consola y el WhatsApp abiertos en pestañas distintas comparten la misma historia. "Reiniciar datos" la borra en todas.
- Los pedidos, clientes y devoluciones salen de la misma semilla que el backoffice (`src/datos/semilla.ts`), con piezas, códigos y precios del catálogo real. El backoffice y la consola no comparten cambios entre sí hasta que exista la API real.
- Cada acción del panel avisa a `POST /v1/demo/acciones` del contrato sin esperar la respuesta. Si la API no responde, la consola lo dice una vez y el cambio queda local.
- El mapa mide de verdad, desde el navegador, la API (4100), el backoffice (4120), el portal (4110), Mailpit (4160) y las fotos (4180). El entorno del Colt, la base de datos y el bot reflejan la simulación.
- El correo es una bandeja local con lo que recibiría la tienda; no envía a Mailpit.
- La pasarela imita una página de pago sin logos de ningún banco.
- El bot de WhatsApp no tiene IA: solo menús, listas y botones predefinidos, y entiende RNC, códigos, referencias y cantidades escritas.

## Pendiente

- Cambiar a la API real cuando exista: las acciones ya usan el contrato; falta leer el estado de `servicios` en lugar de la semilla local.
