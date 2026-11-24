# App móvil del mayorista

Dueño: Cristian.

App de LCDC Autopartes para que las tiendas pidan solas, a cualquier hora. React Native con Expo (SDK 58) y TypeScript. Una sola base de código para iOS y Android.

Detalle funcional en `../../docs/documento-360.md`; pantallas en `../../diseno/export/png/movil/`.

## Correrla

Hace falta Node 20 o mayor y, para las fotos del catálogo, el servicio `fotos` de Docker.

```bash
cd ../.. && docker compose up -d fotos && cd apps/movil
npm install
npx expo start --ios
```

`--android` la abre en el emulador de Android y `--web` en el navegador. La app busca las fotos y la API en la misma computadora que corre el servidor de Expo, así que funciona igual en simulador, emulador y teléfono real en la misma red. Para apuntar a otro lado están `EXPO_PUBLIC_FOTOS_URL` y `EXPO_PUBLIC_API_URL`.

## Cuentas de prueba

Aparecen como botones en la pantalla de acceso. Todas usan la clave de `../../datos/cuentas.json`.

| Cuenta | Para probar |
|---|---|
| `dueno@rap.demo` | Crédito con poco disponible, una factura cerca de los 60 días, pedidos y devoluciones |
| `compras@rap.demo` | Comprador: pide, pero no ve pagos |
| `dueno@santiago.demo` | Tienda bloqueada por una factura de más de 60 días; se desbloquea al pagar |
| `dueno@kyp.demo` | Tienda sin crédito: paga antes del despacho |
| `nuevo@nortenos.demo` | Cuenta en revisión: ve el catálogo sin precios y no puede pedir |

Las tres últimas existen solo en los datos locales de la app; faltan en `datos/cuentas.json`.

Tarjetas de la pasarela simulada: `4242 4242 4242 4242` se aprueba y `4242 4242 4242 0000` se rechaza.

## De dónde salen los datos

`EXPO_PUBLIC_FUENTE_DATOS` elige el adaptador:

- `local` (por defecto): la app trae su propia capa de datos en `src/api/local.ts`, con el catálogo real y toda la lógica de negocio. Funciona sola, sin API. Los datos viven en memoria y se reinician al recargar la app.
- `api`: usa `src/api/remoto.ts` contra `EXPO_PUBLIC_API_URL`, con la forma de `../../paquetes/contrato/openapi.yaml`.

Las pantallas solo conocen la interfaz `Api` de `src/api/tipos.ts`, así que cambiar de adaptador no las toca.

`npm run datos` regenera `src/datos/catalogo.json` y `src/datos/iconos.ts` desde el catálogo real (`frontend/assets/colt/productos.json`) y los íconos de `paquetes/marca`. Precios, códigos, marcas y fotos salen de ahí. Las cantidades por almacén no vienen en el catálogo: se generan con una semilla fija.

## Reglas de negocio que implementa

- **Crédito:** usado = facturas con saldo + pedidos abiertos sin facturar; disponible = límite − usado.
- **Pedido sobre el disponible:** no se rechaza; queda «en espera de crédito» y no consume crédito hasta que lo aprueben.
- **Bloqueo:** una factura con saldo y 60 días o más desde su emisión bloquea los pedidos. Pagarla quita el bloqueo.
- **Aviso previo:** desde el día 50 la app avisa cuántos días faltan para el bloqueo.
- **Sin crédito:** la tienda con límite 0 pide normal y paga antes del despacho.
- **Por confirmar:** pedir más de lo que hay marca la línea, pero se acepta.
- **ITBIS:** 18 % sobre el subtotal.
- **Pagos:** con tarjeta aprobada, las facturas quedan pagadas al instante; la transferencia queda «por validar» y no baja el saldo.
- **Permisos:** solo el dueño paga; el comprador pide. La cuenta en revisión no ve precios ni pide.
- **Devoluciones:** desde una factura, sin pasar de la cantidad comprada ni de lo ya devuelto.
- **Pedido rápido:** acepta `CODIGO x10`, `CODIGO 10`, `CODIGO,10` o solo el código, y también la referencia de fábrica.

## Pruebas

```bash
npm run probar   # 23 pruebas de la lógica de negocio
npm run tipos    # TypeScript
npx eslint src pruebas scripts
npx expo-doctor
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/app` | Pantallas (Expo Router). `(tabs)` son las que llevan barra de pestañas |
| `src/componentes` | `base.tsx` (texto, botones, íconos, avisos), `armazon.tsx` (encabezado, pestañas, tarjetas de pieza), `asistente.tsx` (botón y chat del asistente) y `movimiento.tsx` (animaciones; respetan «reducir movimiento» del teléfono) |
| `src/api` | Tipos, adaptador local y adaptador de la API |
| `src/estado` | Sesión, carrito, vehículo elegido, avisos y permisos |
| `src/tema` | Colores, tipografía y formato de montos y fechas |
| `src/datos` | Catálogo e íconos generados |
| `pruebas` | Pruebas de la lógica |

## Diseño

Estilo Pista con los tokens del archivo de diseño: Barlow, Roboto Condensed para montos, rojo #ED1821 y radio de 4. El diseño es la guía; donde tenía un problema de layout se corrigió en el código:

- El botón del asistente se oculta mientras el teclado está abierto, para no tapar el campo.
- Los avisos aparecen por encima del botón del asistente.
- La barra de pestañas tiene cinco pestañas iguales; «Pedido rápido» lleva su ícono en un rectángulo negro.
- El selector de vehículo usa marca, modelo con años y motor, porque así viene el catálogo real (el diseño separaba el año).

## Lo que falta en el contrato de la API

El adaptador `api` no puede cubrir estas funciones porque el contrato todavía no las tiene. Hay que proponerlas en `paquetes/contrato`:

- Registro: buscar la tienda por RNC y enviar la solicitud.
- Compras frecuentes y «comprar de nuevo».
- Repetir un pedido.
- Notificaciones y marcarlas como leídas.
- Datos completos de la tienda en la sesión: RNC, cliente, dirección, vendedor y estado de la cuenta.
- En la pieza: categoría, cantidad total y vehículo.
- En el pedido: subtotal e ITBIS por separado.

## Pendiente

- Modo vendedor: con `vendedor@lcdc.demo` la app cambia a «Mi día» (meta del mes, comisión estimada, ruta y visitas) y «Cartera». El vendedor toma pedidos por un cliente de su cartera y aplica un descuento; por encima de su tope el descuento queda por aprobar. La meta, el tope y las visitas son datos de ejemplo de la app: no están en el contrato de la API. No hay GPS ni trabajo sin internet todavía.
- El vendedor abre la ficha de cada cliente (datos, contacto, crédito, facturas vencidas, pedidos y usuarios), edita el contacto y registra clientes nuevos, que quedan en revisión.
- El dueño agrega y quita usuarios de su tienda desde el perfil. Las facturas y el estado de cuenta se abren en PDF con `expo-print`.
- Una tienda de contado recibe una factura al enviar el pedido; al pagarla, el pedido pasa a aprobado.
- «Ocultar precios» (perfil, controles de la demo) imita la regla de LCDC: la tienda busca y pide sin ver precios.
- Sin IA real: el asistente es un chat que reconoce la intención por palabras clave (`src/api/intencion.ts`) y responde con los datos de la tienda o buscando en el catálogo. No genera texto ni inventa precios. El contrato solo tiene las preguntas predefinidas; el texto libre no está en `openapi.yaml`.
- Los PDF de facturas y estado de cuenta no se generan en la demo.
- Sin modo sin conexión real: hay un interruptor en Perfil que simula la falla para ver los estados de error.
