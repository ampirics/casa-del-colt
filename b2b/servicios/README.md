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
| Pedidos, pagos, devoluciones, asistente, dashboard, bandeja del backoffice, demanda no atendida, consola de la demo | Servidor falso |

### Sesión

`POST /v1/sesion` devuelve un `token`. Las demás rutas lo piden en el encabezado `Authorization: Bearer <token>`. Cuentas y clave en `datos/cuentas.json`.

- Catálogo: con la regla `precios_visibles` en `solo_registrados` (por defecto), `piezas` y `piezas/{codigo}` piden sesión. `categorias` y `vehiculos` no.
- Carrito y pedido rápido: dueño y comprador de la tienda.
- Crédito y facturas: solo el dueño.
- Reglas: las ve el personal del Colt; las cambian gerencia y el administrador de Ampirics.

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
