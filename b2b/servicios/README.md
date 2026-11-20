# API y simuladores

Dueño: Emmanuel.

API (4100, reemplaza al servidor falso), simulador de SAP con su puente (4140), simulador de Azul (4150), cola de pedidos, bot de preguntas predefinidas y envío de correo a la bandeja simulada (SMTP 4161). Base de datos en el 4170. Las 7 pantallas del simulador de SAP llevan el prefijo SIM-SAP.

Tecnología: Python 3.12 con FastAPI, SQLAlchemy y Alembic sobre PostgreSQL 16, igual que `backend/ora-core`.

Detalle funcional en `docs/documento-360.md`; pantallas en `diseno/`.

## API (`servicios/api`)

`docker compose up` desde `b2b/` la construye, aplica las migraciones, carga los datos si la base está vacía y la sirve en http://localhost:4100. La documentación interactiva está en http://localhost:4100/docs.

### Qué responde la API real y qué el servidor falso

Las rutas que la API todavía no tiene las pasa al servidor falso del contrato (servicio `api-falsa`), así los frontends siguen trabajando contra el 4100 sin cambiar nada. Esas respuestas llevan el encabezado `x-respuesta-falsa: 1`.

| Ruta | Estado |
|---|---|
| `POST /v1/sesion` | Real |
| `GET /v1/catalogo/categorias`, `vehiculos`, `piezas`, `piezas/{codigo}` | Real |
| `GET /v1/carrito`, `PUT` y `DELETE /v1/carrito/lineas/{codigo}` | Real |
| `POST /v1/pedidos/rapido/validar` | Real |
| `GET /v1/cuenta/credito`, `GET /v1/cuenta/facturas` | Real |
| `GET /v1/bo/reglas`, `PUT /v1/bo/reglas/{clave}` | Real |
| `GET` y `POST /v1/pedidos`, `GET /v1/pedidos/{id}` | Real |
| `GET /v1/bo/pedidos`, `POST /v1/bo/pedidos/{id}/estado` | Real |
| `POST /v1/demo/acciones` | Real: `tumbar_sap`, `restaurar_sap`, `pedido_nocturno`, `reiniciar_datos`. Las demás responden `ok: false` |
| Pagos, devoluciones, asistente, dashboard, demanda no atendida | Servidor falso |

### Sesión

`POST /v1/sesion` devuelve un `token`. Las demás rutas lo piden en el encabezado `Authorization: Bearer <token>`. Cuentas y clave en `datos/cuentas.json`.

- Catálogo: con la regla `precios_visibles` en `solo_registrados` (por defecto), `piezas` y `piezas/{codigo}` piden sesión. `categorias` y `vehiculos` no.
- Carrito y pedido rápido: dueño y comprador de la tienda.
- Crédito y facturas: solo el dueño.
- Reglas: las ve el personal del Colt; las cambian gerencia y el administrador de Ampirics.
- Pedidos: la tienda ve los suyos; el Colt ve todos. Aprobar o rechazar por crédito: crédito y gerencia. Rechazar uno recibido: también ventas. Preparar, despachar y entregar: almacén y gerencia. El administrador de Ampirics puede todo.
- Consola de la demo: solo el administrador de Ampirics.

### Pedidos y SAP

`POST /v1/pedidos` convierte el carrito en pedido y lo vacía.

- Tienda con crédito: si tiene facturas de más de 60 días (regla `bloqueo_por_atraso`) responde 423. Si el total pasa del disponible, queda `en_espera_de_credito` (o 409 con la regla `pedido_sobre_limite` en `bloquear`) y no va a SAP hasta que crédito lo apruebe.
- Tienda sin crédito (KyP): no se revisa crédito. El pago antes del despacho llega con los pagos.
- Usado = facturas con saldo + pedidos abiertos sin facturar. El que espera aprobación no cuenta.
- La existencia se descuenta al pedir, primero de la Duarte, y vuelve si se rechaza.
- Fuera de horario: domingo, o antes de las 8:00 o desde las 18:00 (hora de Santo Domingo).

Cada pedido aprobado entra a la cola de SAP y se intenta enseguida. Si SAP no responde, el pedido queda `recibido` con `en_cola: true`, y la API lo reintenta en segundo plano cada vez más espaciado (hasta un minuto). Cuando SAP lo acepta, el pedido pasa a `aprobado` con su `orden_sap`. Cada intento queda en la bitácora de integración (tabla `integracion_eventos`). El pedido se manda con su id en `NumAtCard`, así un reintento nunca duplica la orden.

### SAP simulado (`lcdc_api.sap_simulado`, puerto 4140)

Recibe órdenes de venta con los nombres de campo de la Service Layer de SAP B1.

| Ruta | Qué hace |
|---|---|
| `POST /b1s/v1/Orders` | Crea la orden de venta. 503 si está apagado; si el `NumAtCard` ya existe, devuelve la misma |
| `GET /b1s/v1/Orders` | Órdenes recibidas |
| `GET` y `PUT /estado` | `{"en_linea": true}` o `false` |

Las 8 pantallas SIM-SAP todavía no están hechas.

### Datos

- Catálogo: `frontend/assets/colt/productos.json`, 637 piezas (se quitan los certificados de regalo y los productos sin nombre). El vehículo y la categoría salen de la `ruta` del sitio y del nombre de la pieza (`src/lcdc_api/catalogo.py`).
- Existencias en los almacenes Duarte y Santiago, generadas con semilla fija por código: siempre las mismas.
- Facturas: las pendientes de cada tienda suman lo usado de su crédito. Santiago tiene una de más de 60 días.
- Reglas: las 16 de la sección 8 del documento 360, con lo que dijo Luis por defecto.

La carpeta `frontend/assets/colt` tiene que estar en disco. Si clonaste solo `b2b/`:

```bash
git sparse-checkout add frontend/assets/colt
```

### Trabajar en la API

Hace falta [uv](https://docs.astral.sh/uv/). Desde `servicios/api`, con la base del compose arriba (`docker compose up -d db`):

```bash
uv sync
uv run alembic upgrade head
uv run python -m lcdc_api.semilla             # --reiniciar borra y vuelve a cargar
uv run uvicorn lcdc_api.main:app --port 4100 --reload
uv run pytest                                 # usa la base lcdc_b2b_prueba
```

Las pruebas validan cada respuesta contra `paquetes/contrato/openapi.yaml`. Si una ruta devuelve otra forma, la prueba falla.

Un cambio de tablas va con su migración: `uv run alembic revision --autogenerate -m "qué cambia"`.
