# Backoffice del Colt

Dueño: Yahinniel.

Módulo Mayoreo del personal de La Casa del Colt: pedidos, crédito, clientes, devoluciones, pagos, catálogo, reportes y reglas. Pantallas con prefijo BO. Puerto 4120. Se organiza como un módulo de Ora (mismo stack que `frontend/admin`: Next.js 16, React, TypeScript, Tailwind 3, Radix y framer-motion) para que pueda integrarse después.

Detalle funcional en `docs/documento-360.md`; pantallas en `diseno/export/png/backoffice/`.

## Levantarlo

```bash
npm install
npm run dev          # http://localhost:4120
```

`npm run dev` y `npm run build` corren antes `scripts/sincronizar.mjs`, que copia el logo y los íconos de `paquetes/marca`, las tiendas, cuentas y vendedores de `datos/` y una versión recortada del catálogo real (`frontend/assets/colt/productos.json`). Esas copias no se suben (`.gitignore`).

Con Docker, desde `b2b/`: `docker compose up backoffice`. Las fotos de las piezas salen del servicio `fotos` (puerto 4180); sin él, cada pieza muestra el ícono de su categoría.

| Variable | Por defecto | Para qué |
|---|---|---|
| `NEXT_PUBLIC_FUENTE` | `demo` | `demo`: datos de demo locales con la forma del contrato. `api`: pedidos y reglas desde la API |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4100` | API (hoy el servidor falso del contrato) |
| `NEXT_PUBLIC_FOTOS_URL` | `http://localhost:4180` | Fotos del catálogo |

Verificación: `npm run tipos` y `npm run build`.

## Pantallas

| Ruta | Pantalla |
|---|---|
| `/` | BO-01 Dashboard |
| `/pedidos` | BO-02 Bandeja de pedidos (con estados de BO-02b) |
| `/credito` | BO-04 Aprobaciones de crédito |
| `/clientes` | BO-05 Clientes |
| `/vendedores` | Vendedores: alta, edición (comisión, meta, tope), baja y reactivación, cartera de clientes y mapa «Dónde están» |
| `/solicitudes` | BO-06 Solicitudes de registro |
| `/catalogo` | BO-08 Catálogo (SAP), solo lectura |
| `/devoluciones` | BO-09 Devoluciones |
| `/demanda` | BO-10 Demanda no atendida |
| `/reportes` | BO-11 Reportes |
| `/pagos` | BO-22 Pagos por validar |
| `/configuracion` | BO-12 Reglas, BO-21 Pagos y Mapa (pestañas) |
| `/usuarios` | BO-13 Usuarios y roles |
| `/bitacora` | BO-14 Bitácora de integración SAP |

Sin pantallas anidadas: el detalle de un pedido (BO-03) y la ficha de un cliente (BO-07) son paneles laterales que se abren sobre cualquier pantalla y se enlazan por URL (`/pedidos?pedido=P-26-10874`, `/clientes?cliente=rap`). En el panel del pedido, `J` y `K` pasan al siguiente o al anterior de la lista visible. Las confirmaciones (rechazar, aprobar parcial, corregir un error de SAP, invitar usuario, guardar reglas) son diálogos. El asistente (BO-20) es un panel con preguntas predefinidas, sin IA.

## Mapa de vendedores

«Dónde están» (`/vendedores?vista=mapa`) usa MapLibre GL JS. La base se escoge sola, en este orden:

1. MapTiler, si hay una API key en Configuración > Mapa. Se prueba contra MapTiler antes de guardarla y queda solo en ese navegador; no va en el repositorio ni en `.env`. Como viaja en cada pedido al mapa, hay que limitarla al dominio en la cuenta de MapTiler.
2. OpenFreeMap, que no pide clave.
3. El contorno guardado en `src/lib/mapa.ts`, sin internet.

`scripts/sincronizar.mjs` copia el worker de MapLibre a `public/mapa` (no se sube). Los rombos y las etiquetas son HTML sobre el mapa; la etiqueta que no cabe aparece al señalar su rombo o su fila en la lista.

## Cuentas y roles

Cada cuenta de `datos/cuentas.json` ve solo sus módulos. Se cambia desde la tarjeta de usuario del menú o con `?cuenta=credito@lcdc.demo` en la URL (así entra la consola de la demo). Desde el mismo menú, "Reiniciar datos de la demo" vuelve todo al viernes 20 de noviembre, 10:24 a.m.

## Datos de la demo

- Reales: códigos, nombres, marcas, referencias, precios y fotos del catálogo; las 4 tiendas del piloto con su límite y saldo (`datos/tiendas.json`); las cuentas.
- Generados con semilla fija (siempre iguales): existencias por almacén, pedidos de las últimas semanas, facturas abiertas, pagos, devoluciones, usuarios, bitácora y demanda no atendida. No se presentan como datos reales del Colt.
- «Se pide junto con» del catálogo se calcula del historial de pedidos (`src/lib/relacionados.ts`): B se relaciona con A si sale en al menos el umbral (50 % por defecto, regla «Productos relacionados») de los pedidos que traen A, con 2 pedidos en común o más. Para que haya casos, los pedidos generados incluyen juegos de piezas reales del catálogo que se compran juntas (`JUEGOS` en `src/datos/semilla.ts`).
- La historia: Rap pidió anoche a las 11:42 p.m. y pasa su límite (104 %); KyP no tiene crédito y paga antes del despacho; Santiago está bloqueada por facturas de más de 60 días; SAP está lento con un pedido en la cola y otro con un artículo inactivo.

## Diferencias con el diseño

- Nada flota sobre el contenido (regla del README). El botón del asistente vive en el pie del menú en escritorio y en la barra superior en tablet y celular. Los avisos, la barra de selección de la bandeja y la de cambios sin guardar de Configuración son franjas fijas arriba de la columna (o del panel abierto), no islas flotantes.
- El menú muestra un rótulo fijo «Mayoreo» en vez del selector de módulo: no se anuncian módulos que todavía no existen.
- KyP aparece de contado («Contado · paga antes del despacho»), como dice `datos/tiendas.json`, y no con el límite de RD$ 300,000 del diseño.
- Números con el formato del contrato: pedidos `P-26-10874`, devoluciones `D-00112`, pagos `PG-00094`.
- El catálogo no trae listas de precios: todas las listas muestran el precio del catálogo con una nota.

## Contrato

La forma de los datos sigue `paquetes/contrato/openapi.yaml`. Lo que el backoffice necesita y el contrato aún no tiene está en `CONTRATO-PROPUESTO.md`, para proponerlo a Emmanuel.
