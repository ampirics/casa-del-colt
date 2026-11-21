# Portal web del mayorista

Dueño: Roylin. Puerto 4110. Next.js 16, React, TypeScript y Tailwind, con la misma base que el backoffice (tokens, íconos, `Boton`, formato de montos y fechas).

Detalle funcional en `docs/documento-360.md`; pantallas en `diseno/export/png/web/`.

## Pantallas

| Diseño | Ruta | Notas |
|---|---|---|
| WEB-01 Inicio de sesión | `/entrar` | Correo y clave. Botones con las cuentas de la demo (`datos/cuentas.json`). |
| WEB-02 Registro de tienda | `/registro` | RNC, datos, código por WhatsApp y solicitud enviada. Sin endpoint todavía. |
| WEB-03 Inicio | `/` | Crédito, accesos, compras frecuentes (sale de los pedidos), últimos pedidos, seguimiento y aviso de 60 días. |
| WEB-04, 04b, 04c Catálogo | `/catalogo` | Búsqueda, vehículo (marca, modelo, año, motor), categorías, existencia, paginación y carrito al lado. Estados cargando, vacío y error. |
| WEB-05 Detalle de pieza | `/catalogo/[codigo]` | Galería, alternativas, almacenes, compatibilidad y se compra junto con. |
| WEB-06 Pedido rápido | `/pedido-rapido` | Código y cantidad con validación al momento, pegar desde Excel, importar CSV y plantilla. |
| WEB-07, 07b Carrito | `/carrito` | Cantidades, eliminar, guardar para después y uso del límite. |
| WEB-08 Checkout | `/checkout` | Entrega, forma de pago, orden de compra, confirmación y pedido enviado. |
| WEB-09 Mis pedidos | `/pedidos` | Filtros por estado y repetir pedido. |
| WEB-10 Detalle de pedido | `/pedidos/[id]` | Líneas, orden de SAP, cola y línea de tiempo. |
| WEB-11 Estado de cuenta | `/cuenta` | Solo el dueño. Límite, usado, disponible, vencido y facturas. |
| WEB-12 Pagos | `/pagos` | Solo el dueño. Tarjeta por la página de Azul o transferencia con comprobante. |
| WEB-13 Devoluciones | `/devoluciones` | Lista y solicitud desde una factura. |
| WEB-20 Asistente | Botón flotante | Preguntas predefinidas del contrato, sin IA. |

El comprador (`compras@rap.demo`) no ve Estado de cuenta ni Pagos, igual que en la API.

## Correcciones al diseño

- Pagos: el diseño pide los datos de la tarjeta en el portal. Se quitaron: el documento 360 dice que la tarjeta nunca pasa por nuestros servidores, así que el botón abre la página de pago de Azul (`pagina_de_pago`).
- Lo que el contrato no trae no se inventa: vendedor asignado, número de cliente, RNC, pagos recibidos y movimientos no aparecen hasta que estén en la API (ver `CONTRATO-PROPUESTO.md`).
- El botón del asistente tiene su propio margen a la derecha en escritorio y los avisos salen encima de él, para que nunca tape totales ni botones.
- Importar desde Excel lee CSV o texto pegado; `.xlsx` necesitaría una librería y no hace falta para la demo.

## Correr

Desde `apps/web`:

```bash
npm install
npm run dev          # contra la API en http://localhost:4100 (docker compose up desde b2b/)
npm run dev:local    # sin Docker: datos locales con el catálogo real, tiendas y cuentas
```

http://localhost:4110 · usuario `dueno@rap.demo` o `compras@rap.demo`, clave de `datos/cuentas.json`.

`scripts/sincronizar.mjs` corre antes de `dev` y `build`: copia el logo, convierte los íconos de `paquetes/marca/iconos` y prepara el catálogo para la fuente local. Lo generado no se sube.

| Variable | Por defecto | Qué hace |
|---|---|---|
| `NEXT_PUBLIC_FUENTE` | `api` | `api` llama al 4100; `local` usa `src/datos/local.ts`. |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4100` | Dirección de la API. |
| `NEXT_PUBLIC_FOTOS_URL` | `http://localhost:4180` | Fotos del catálogo para la fuente local. |

La fuente local sigue las reglas de `servicios/api`: precios con sesión, crédito y facturas solo para el dueño, pedido sobre el disponible en espera, bloqueo por facturas de más de 60 días. Su estado (carrito, pedidos, pagos) vive en el navegador.

## Docker

`Dockerfile` igual al del backoffice. Para que `docker compose up` lo levante, Emmanuel agrega a `docker-compose.yml`:

```yaml
  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
      additional_contexts:
        catalogo: ../frontend/assets/colt
    ports:
      - "4110:4110"
```

## Archivos

- `src/lib/contrato.ts`: tipos de `paquetes/contrato/openapi.yaml`.
- `src/lib/api.ts`: cliente del contrato con el token en `Authorization: Bearer`.
- `src/lib/portal.tsx`: sesión, carrito, crédito, avisos y `useDatos` (cargando, error, reintentar).
- `src/datos/local.ts`: fuente local con la misma forma.
- `src/components`: marca, interfaz, marco, cuenta y pedido.
