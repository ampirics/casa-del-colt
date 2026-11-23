# API y simuladores

Dueño: Emmanuel.

Todo el lado del servidor de la demo, en un solo paquete de Python (`servicios/api`, módulo `lcdc_api`) que corre en tres servicios de Docker:

| Servicio | Puerto | Qué es |
|---|---|---|
| `api` | 4100 | La API de la plataforma, la cola de SAP, el bot de WhatsApp, el correo y la consola de la demo |
| `sap` | 4140 | SAP Business One simulado: recibe órdenes de venta y tiene las 8 pantallas SIM-SAP |
| `azul` | 4150 | Azul simulado: la página de pago con tarjeta |

Además usa la base (4170), la bandeja de correo Mailpit (4160, SMTP 4161) y las fotos del catálogo (4180). `api-falsa` es el servidor falso del contrato: ya casi no recibe nada, solo lo que la API no tenga.

Tecnología: Python 3.12 con FastAPI, SQLAlchemy y Alembic sobre PostgreSQL 16, igual que `backend/ora-core`.

La forma de cada ruta está en `paquetes/contrato/openapi.yaml`, y las pruebas validan cada respuesta contra ese archivo. Con la API arriba, la documentación interactiva está en http://localhost:4100/docs.

## Levantar

`docker compose up` desde `b2b/` construye la imagen, aplica las migraciones, carga los datos si la base está vacía y sirve todo. La carpeta `frontend/assets/colt` tiene que estar en disco; si clonaste solo `b2b/`:

```bash
git sparse-checkout add frontend/assets/colt
```

Para volver a los datos del principio: la acción `reiniciar_datos` de la consola de la demo, o `uv run python -m lcdc_api.semilla --reiniciar`.

## Cuentas

Todas con la clave `Pista2026` (en `datos/cuentas.json`). La tienda también entra con su WhatsApp.

| Cuenta | Para probar |
|---|---|
| `dueno@rap.demo` / `compras@rap.demo` | Crédito con poco disponible. El comprador no ve crédito, facturas ni pagos |
| `dueno@nortenos.demo` | Disponible holgado; tiene un pedido esperando crédito y una transferencia por validar |
| `dueno@santiago.demo` | Bloqueada por una factura de 75 días; lista de precios Mayoreo 3 (5 % más) |
| `dueno@kyp.demo` | Sin crédito: SAP factura al recibir el pedido y se paga antes del despacho |
| `ventas@`, `credito@`, `almacen@`, `gerencia@lcdc.demo` | Backoffice, cada uno con su rol |
| `admin@ampirics.demo` | Consola de la demo |

Con la RNC de El Cibao (`102334561`) o Importadora Del Este (`130112238`) se prueba el registro de una tienda nueva.

## Sesión

`POST /v1/sesion` devuelve un `token`; lo demás lo pide en `Authorization: Bearer <token>`. Lo que no pide sesión tiene `security: []` en el contrato: registro, categorías, vehículos, el selector de cuentas de la consola y el bot.

## Qué hace la API

Por pantalla, la ruta que la alimenta está en el contrato (cada `summary` nombra la pantalla). En resumen:

- **Catálogo:** búsqueda por código, referencia, descripción, vehículo, categoría y existencia. Precios según la lista de la tienda (regla `listas_de_precios`). Los precios piden sesión salvo con la regla `precios_visibles` en `publico`.
- **Carrito y pedidos:** carrito, pedido rápido, repetir un pedido, sumar varias piezas, opciones de entrega y pago, y el pedido con todas las reglas de crédito:
  - Bloqueo por atraso: responde 423.
  - Pedido sobre el disponible: espera aprobación de crédito, o 409 con la regla `pedido_sobre_limite` en `bloquear`.
  - Pedido que se lleva todo el stock de una pieza: espera a gerencia.
  - Canales apagados: 409.
  - Fuera de horario: domingo, o antes de las 8:00 o desde las 18:00.
  - Contado: no se revisa crédito; SAP lo factura al recibirlo y no se despacha sin pagar.
- **SAP:** cada pedido aprobado va a la cola y se manda como orden de venta con el vendedor de la tienda (o el de planta, según la regla `comision`). Si SAP no responde, se reintenta solo, cada vez más espaciado y hasta un minuto. Cada intento queda en la bitácora. El id del pedido viaja en `NumAtCard`, así un reintento no duplica la orden.
- **Cuenta:** crédito, facturas con PDF firmado, detalle de factura con lo que se puede devolver, movimientos del mes con su PDF, inicio con compras frecuentes y alertas, avisos y perfil de la tienda.
- **Pagos:** tarjeta por la página de Azul (la tarjeta nunca llega a la API) o transferencia con comprobante, que el Colt valida. Un pago aprobado baja el saldo de las facturas, la más vieja primero, y desbloquea la tienda si ya no le quedan facturas atrasadas.
- **Devoluciones:** desde una factura, revisadas en el backoffice, con nota de crédito aplicada a la factura.
- **Registro:** RNC de un cliente de SAP, código de 6 dígitos por WhatsApp y revisión del Colt (o alta automática con la regla `alta_de_clientes`). Al aprobarse, se crea el acceso y la tienda entra a la lista blanca.
- **Asistente:** preguntas predefinidas por rol, con respuestas armadas sobre los datos. No hay IA.
- **Backoffice:**
  - Dashboard, bandeja y detalle de pedidos, aprobaciones, clientes y su ficha, solicitudes, usuarios.
  - Pagos por validar, devoluciones, demanda no atendida (con envío a compras), reportes, catálogo de SAP, configuración de pagos.
  - Bitácora de SAP con reintentos.
- **Correo:** factura, nota de crédito y estado de cuenta mensual al dueño de la tienda, con el PDF, en la bandeja simulada.

## Bot de WhatsApp

`POST /v1/whatsapp/mensajes` con `telefono` y `texto` (lo escrito) o `boton` (el id de un botón u opción de la respuesta anterior). La tienda se reconoce por el teléfono. Un número desconocido pasa por el registro con RNC; uno conocido recibe el menú de SIM-WA-02:

- Consultar pieza por código, por ejemplo `LC101689 x4`, con sus alternativas.
- Buscar por vehículo.
- Repetir el último pedido.
- Estado del pedido.
- Estado de cuenta.
- Hablar con el vendedor.

Usa el mismo carrito y los mismos pedidos que la app. `GET /v1/whatsapp/conversaciones/{telefono}` devuelve el chat para pintarlo. Sin IA.

## Consola de la demo

Solo con `CONSOLA_DEMO=true`, que es el valor por defecto de la demo local y hay que apagar en cualquier otro lugar. Incluye:

- Selector de cuenta sin clave.
- Estado con el reloj de la demo, SAP y la cola.
- Mapa del entorno.
- Visor de la base, que solo muestra tablas sin claves.
- Cola de SAP.
- Bandeja de correo.
- Eventos en vivo: pedir otra vez con `desde`.

`POST /v1/demo/acciones`:

| Acción | Qué hace |
|---|---|
| `tumbar_sap` / `restaurar_sap` | Apaga o prende el SAP simulado; al prenderlo, entra lo que esperaba en la cola |
| `pausar_cola` / `reanudar_cola` / `reintentar_cola` | Controla la cola de SAP |
| `pedido_nocturno` | Un pedido por WhatsApp a las 11:42 de anoche |
| `generar_factura` | SAP factura un pedido (`pedido`) o el más viejo de la `tienda` |
| `emitir_nota_credito` | Nota de crédito por una devolución abierta (`devolucion`) o por una unidad de la última factura |
| `enviar_estado_de_cuenta` | El estado de cuenta del mes por correo |
| `adelantar_reloj` | Adelanta el reloj de la plataforma `minutos` (por defecto un día): vencimientos y bloqueos sin esperar |
| `reiniciar_datos` | Vuelve a los datos del principio, también en SAP y Azul |

## SAP simulado (4140)

- **Service Layer:**
  - `POST /b1s/v1/Orders`: crea la orden de venta. Responde 503 si está apagado; si el `NumAtCard` ya existe, devuelve la misma orden.
  - `GET /b1s/v1/Orders`: las órdenes recibidas.
  - `GET` y `PUT /estado`: prender y apagar SAP.
- **Pantallas** (abrir http://localhost:4140):

  | Pantalla | Qué tiene |
  |---|---|
  | SIM-SAP-01 | Inicio de sesión |
  | SIM-SAP-02 | Órdenes de venta, con «Copiar a factura» |
  | SIM-SAP-03 | Socios de negocios |
  | SIM-SAP-04 | Artículos, con existencia comprometida y precios por lista |
  | SIM-SAP-05 | Aprobaciones de borradores: autorizar o rechazar desde ahí |
  | SIM-SAP-06 | Facturas, con «Enviar por correo» |
  | SIM-SAP-07 | Notas de crédito |
  | SIM-SAP-08 | Vendedores y comisiones del mes |

  Los socios, artículos y vendedores salen de las mismas tablas que la plataforma, que en esta historia vienen de SAP. Los NCF (B01, B04) son de la demo.

## Azul simulado (4150)

`POST /sesiones` abre la página de pago; la app abre `pagina_de_pago`. El resultado se le avisa a la API en `POST /v1/azul/aviso`, firmado con `AZUL_SECRETO`.

Tarjetas de prueba (cualquier vencimiento futuro y CVV):

| Termina en | Resultado |
|---|---|
| 2231 | Aprobada |
| 0051 | Rechazada, código 51 |
| 0010 | Pide la verificación del banco; cualquier código de 6 dígitos la aprueba |
| Otra | Rechazada, código 05 |

## Datos

- **Catálogo:** `frontend/assets/colt/productos.json`, 637 piezas. El vehículo y la categoría salen de la `ruta` del sitio y del nombre (`src/lcdc_api/catalogo.py`). Las existencias en Duarte y Santiago se generan con semilla fija.
- **Historia:** tres meses de pedidos por tienda, los pedidos de hoy, facturas, pagos, devoluciones, demanda no atendida y avisos (`src/lcdc_api/historia.py`). Las facturas pendientes más los pedidos abiertos suman lo usado de cada tienda en `datos/tiendas.json`.
- **Socios, vendedores y cuentas:** en `datos/`.

## Simulado y real

- **SAP:** `ADAPTADOR_SAP=simulado` es el único que existe. El real va por el puente dentro de la red del Colt.
- **Azul:** el real cambia `AZUL_URL` y verifica la firma con el secreto de Azul.
- **WhatsApp:** el real llega por el webhook de Meta a un adaptador que verifica la firma y llama al mismo bot.
- **Correo:** cualquier SMTP.

## Trabajar en la API

Hace falta [uv](https://docs.astral.sh/uv/). Desde `servicios/api`, con la base del compose arriba (`docker compose up -d db`):

```bash
uv sync
uv run alembic upgrade head
uv run python -m lcdc_api.semilla             # --reiniciar borra y vuelve a cargar
uv run uvicorn lcdc_api.main:app --port 4100 --reload
uv run uvicorn lcdc_api.sap_simulado:app --port 4140
uv run uvicorn lcdc_api.azul_simulado:app --port 4150
uv run pytest                                 # usa la base lcdc_b2b_prueba
uv run ruff check src tests
```

Un cambio de tablas va con su migración: `uv run alembic revision --autogenerate -m "qué cambia"`.

## Más

- **Aprobar en parte:** `POST /v1/bo/pedidos/{id}/estado` con `lineas` (lo que sí se aprueba de cada una; 0 la quita). Devuelve la existencia y recalcula el total.
- **Guardar para después:** `POST /v1/carrito/lineas/{codigo}/guardar`, `GET /v1/carrito/guardados`, `POST /v1/carrito/guardados/{codigo}/mover`.
- **Usuarios de la tienda:** el dueño da acceso a compradores (`POST /v1/tienda/usuarios`) y los desactiva.
- **Clave:** «olvidé mi contraseña» con código por WhatsApp y correo (`/v1/sesion/recuperar`, `/v1/sesion/restablecer`) y cambio de clave (`/v1/sesion/clave`).
- **Tarjetas guardadas:** se guardan en Azul al pagar («Guardar esta tarjeta»). La página de pago las ofrece y con una guardada solo pide el CVV. `GET /v1/pagos/tarjetas` muestra la marca y los 4 últimos.
- **Pagos en SAP:** cada pago aprobado, con tarjeta o transferencia validada, entra a SAP como pago recibido (`/b1s/v1/IncomingPayments`) aplicado a sus facturas. Si SAP no responde, la API lo reintenta. Se ven en la factura de SIM-SAP-06.
- **Horario:** `GET` y `PUT /v1/bo/config/horario`. Lo que entra fuera de ese horario se marca «fuera de horario».
- **Exportar a Excel:** `formato=csv` en la bandeja de pedidos, clientes, demanda no atendida, bitácora de SAP y reportes. En SIM-SAP-08, «Exportar a Excel». Sale separado por «;» y con acentos, como lo abre Excel en español.
- **Ventas de calle:** las de cada vendedor fuera de la plataforma vienen de SAP (en la demo, generadas con semilla fija). La comisión de SIM-SAP-08 es (B2B + calle) × %.

## Lo que queda fuera

- **Adaptadores reales** de SAP, Azul y WhatsApp: no hay sistemas reales que conectar en la demo. Cada uno tiene su punto de entrada listo (`adaptadores.py`).
