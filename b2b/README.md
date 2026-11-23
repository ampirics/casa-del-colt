# LCDC Autopartes B2B

Plataforma para que los mayoristas de La Casa del Colt pidan solos, a cualquier hora, por app, web o WhatsApp, con el pedido entrando a SAP. Esta carpeta contiene la demo completa: corre entera en una sola máquina, con todo el entorno del cliente simulado.

Lee primero `docs/documento-360.md`.

## Pantallas para todos

Las 92 pantallas están exportadas en `diseno/export/`, una carpeta común que todos leen. No hace falta tener Pencil.

| Qué te toca | Dónde están tus pantallas |
|---|---|
| App móvil (Cristian) | `diseno/export/png/movil/` (34) |
| Portal web (Roylin) | `diseno/export/png/web/` (17) |
| Backoffice (Yahinniel) | `diseno/export/png/backoffice/` (18) |
| Consola de la demo (Yahinniel) | `diseno/export/png/demo/` (8) |
| WhatsApp simulado (Yahinniel) | `diseno/export/png/sim-wa/` (7) |
| Simulador de SAP (Emmanuel) | `diseno/export/png/sim-sap/` (8) |

Las mismas pantallas están en SVG en `diseno/export/svg/` y todas juntas en `diseno/export/lcdc-b2b-pantallas.pdf`. El flujo completo de la demo está en `diseno/export/png/flujo-de-punta-a-punta.png`.

"Dueño" en la tabla de abajo es quién puede cambiar una carpeta. Leerlas, las leen todos.

## Carpetas y dueños

| Carpeta | Contenido | Dueño |
|---|---|---|
| `apps/movil` | App móvil del mayorista (18 pantallas) | Cristian |
| `apps/web` | Portal web del mayorista (10 pantallas) | Roylin |
| `apps/backoffice` | Backoffice del Colt (14 pantallas) | Yahinniel |
| `apps/demo` | Consola de la demo y WhatsApp simulado (14 pantallas) | Yahinniel |
| `servicios` | API, base de datos, simulador de SAP, puente, cola, bot y simuladores de Azul y correo | Emmanuel |
| `paquetes/contrato` | Contrato de la API (`openapi.yaml`) | Emmanuel, con aviso a los cuatro |
| `paquetes/marca` | Logo, íconos, fotos escogidas y tokens | Roylin |
| `datos` | Datos de prueba: tiendas y cuentas | Emmanuel |
| `diseno` | Archivo de Pencil y prompt de las pantallas | Cristian |
| `docs` | Documento 360, alcance y división del trabajo | Cristian |

Nadie cambia la carpeta de otro. Lo que cruza de carpeta se propone en `paquetes/contrato` o se le pide a su dueño.

Las reglas de carpetas del resto del repo (`frontend/`, `backend/`) no aplican dentro de `b2b/`.

## Tecnologías

| Parte | Tecnología | Dueño |
|---|---|---|
| App móvil | React Native con Expo y TypeScript (iOS y Android con una sola base de código) | Cristian |
| Portal web | Next.js 16, React, TypeScript y Tailwind | Roylin |
| Backoffice y consola de la demo | Next.js 16, React, TypeScript y Tailwind | Yahinniel |
| API y simuladores | Python 3.12 con FastAPI, SQLAlchemy y Alembic | Emmanuel |
| Base de datos | PostgreSQL 16 | Emmanuel |
| Cola de pedidos | Una tabla en PostgreSQL | Emmanuel |
| Entorno local | Docker Compose | Emmanuel |

Web, backoffice y API usan lo mismo que Ora (`frontend/admin` y `backend/ora-core`), para que el backoffice pueda pasar a ser un módulo de Ora.

## El diseño es una guía

Las pantallas de `diseno/` definen qué va en cada pantalla, la marca y el estilo. No son una plantilla para copiar pixel por pixel: si el diseño tiene un error de layout, se corrige en el código y no se copia.

Por encima del diseño van estas reglas:

- Espaciado en múltiplos de 8 px; márgenes laterales de 16 px en móvil y 24 px en escritorio.
- Elementos de una misma fila alineados y con la misma altura.
- Áreas táctiles de al menos 44 px.
- Ningún texto cortado ni encimado, con cualquier largo de nombre o de monto.
- Ningún elemento flotante tapa a otro. El botón del asistente va solo con su ícono y nunca tapa la barra de pestañas, los botones ni los totales; los avisos aparecen por encima de él.
- Bordes de acento rectos o sin borde.
- Respetar las áreas seguras del teléfono y probar en pantalla pequeña y grande.
- Estados vacío, cargando y error en toda pantalla que cargue datos.
- Contraste suficiente y texto legible; el color nunca es la única señal de un estado.

## Levantar todo

Hace falta Docker. Desde `b2b/`:

```bash
cp .env.example .env
docker compose up
```

| Servicio | Dirección | Estado |
|---|---|---|
| API | http://localhost:4100 | Funciona (lo que no tenga lo responde el servidor falso del contrato) |
| Portal web | http://localhost:4110 | Funciona (contra la API) |
| Backoffice | http://localhost:4120 | Funciona (datos de ejemplo propios) |
| Consola de la demo y WhatsApp simulado | http://localhost:4130 | Funciona (datos de ejemplo propios) |
| Simulador de SAP | http://localhost:4140 | Funciona (órdenes de venta y las 8 pantallas SIM-SAP) |
| Simulador de Azul | http://localhost:4150 | Funciona (página de pago con tarjetas de prueba) |
| Correo simulado | http://localhost:4160 | Funciona (bandeja con todo lo que se envía; SMTP en el 4161) |
| Base de datos | localhost:4170 | Funciona (PostgreSQL) |
| Fotos del catálogo | http://localhost:4180 | Funciona (694 fotos y `productos.json`) |

Cada dueño agrega su servicio a `docker-compose.yml` en el puerto que ya tiene reservado. La app móvil no corre en Docker: corre en el simulador y apunta a `http://localhost:4100`.

Meta: que `docker compose up` levante la demo completa, sin pasos manuales.

## Contrato primero

`paquetes/contrato/openapi.yaml` define los endpoints. Los tres frontends trabajan contra el puerto 4100: la API real responde con la forma del contrato (sus pruebas lo validan) y lo que todavía no tenga lo responde el servidor falso con los ejemplos. Detalle en `servicios/README.md`. El contrato solo se cambia por PR con aviso a los cuatro.

## Datos de prueba

- Catálogo real: `../frontend/assets/colt/productos.json` (641 piezas) y sus fotos en `../frontend/assets/colt/productos/`. Precios, códigos y marcas salen de ahí; no se inventan.
- El catálogo no trae cantidades ni almacenes: `servicios` los genera al sembrar la base, siempre igual (semilla fija).
- `datos/tiendas.json`: las 4 tiendas del piloto con su crédito.
- `datos/cuentas.json`: una cuenta por rol y un dueño por cada tienda del piloto, solo para la demo.

## Ramas

Base: `cristian/b2b-base` hasta que se una a `integracion/demo-colt`. Ramas por persona con su prefijo (`emmanuel/b2b-api`, `rollin/b2b-web`, `yahinniel/b2b-backoffice`, `cristian/b2b-movil`) y cambios por PR, como dice `docs/equipo/FLUJO-GIT.md`.

## Simulado y real

Cada sistema externo (SAP, Azul, WhatsApp, correo) se conecta por un adaptador con dos versiones. En la demo todas van en `simulado`; se cambian con las variables de `.env`.
