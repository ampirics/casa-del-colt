# Propuesta de contrato para el portal web

Lo que las pantallas WEB necesitan y `paquetes/contrato/openapi.yaml` todavía no define. Hoy el portal lo resuelve sin inventar datos (lo omite o lo deja vacío). Se propone a Emmanuel por PR, con aviso a los cuatro.

## Cambios a esquemas que ya existen

| Esquema | Agregar | Por qué |
|---|---|---|
| `Sesion.tienda` | `cliente` (C-00418), `rnc`, `ciudad`, `vendedor` `{nombre, telefono}` | Portada y encabezado: "Tu vendedor", número de cliente (WEB-03) |
| `POST /v1/pedidos` | `entrega` (`despacho`, `retiro`), `orden_compra` | Hoy van dentro de `nota` (WEB-08) |
| `Pedido` | `entrega`, `orden_compra`, `entrega_estimada` (date-time) | Detalle de pedido (WEB-10) |
| `LineaCarrito` (en `Pedido`) | `estado_linea` (`separado`, `transferencia`, `por_confirmar`) | Columna Estado del detalle (WEB-10) |
| `PiezaDetalle` | `referencias_relacionadas: string[]`, `compatibilidad` como objetos `{vehiculo, motor, lado}` | Números relacionados y tabla de compatibilidad (WEB-05) |
| `Devolucion` | `fecha`, `pieza` (`PiezaResumen`) | Lista de devoluciones con foto y fecha (WEB-13) |
| `/v1/catalogo/piezas` | `facetas` `{marcas: [{marca, total}], categorias: [{id, total}]}` | Filtro por marca con conteos (WEB-04) |
| `/v1/catalogo/piezas` | `orden` (`mas_comprados`, `precio`, `nombre`) | "Ordenar: más comprados" (WEB-04) |

## Endpoints nuevos

| Método y ruta | Respuesta | Pantalla |
|---|---|---|
| `POST /v1/registro/rnc` `{rnc}` | `{encontrado, nombre, cliente, vendedor, direccion}` | WEB-02 paso 2 |
| `POST /v1/registro/codigo` `{rnc, nombre, whatsapp, correo}` | `{ok}` (envía el código por WhatsApp) | WEB-02 paso 3 |
| `POST /v1/registro/validar` `{whatsapp, codigo}` | `{solicitud, estado: "pendiente"}` | WEB-02 paso 4 |
| `POST /v1/archivos` (multipart) | `{url}` | Comprobante de transferencia (WEB-12) y foto de devolución (WEB-13); hoy `comprobante_url` y `foto_url` van en `null` |
| `GET /v1/cuenta/pagos` | `Pago[]` con `fecha` | Pestaña "Pagos recibidos" (WEB-11) |
| `GET /v1/cuenta/movimientos` | `{fecha, documento, debito, credito, saldo}[]` | Pestaña "Movimientos" (WEB-11) |
| `GET /v1/cuenta/estado.pdf` | PDF | "Estado de cuenta PDF" (WEB-11) |
| `GET /v1/pedidos/{id}.pdf` | PDF | "Descargar PDF" (WEB-10) |
| `GET /v1/cuenta/frecuentes` | `{pieza: PiezaResumen, veces, unidades}[]` | Compras frecuentes (WEB-03); hoy se calculan de `GET /v1/pedidos` |

## Pagos con Azul

`POST /v1/pagos` con `metodo: tarjeta` devuelve `pagina_de_pago`. El portal manda al cliente ahí. Falta acordar a dónde vuelve: se propone que la página de Azul simulada (4150) regrese a `http://localhost:4110/pagos?pago={id}`, donde el portal consulta `GET /v1/pagos/{id}` y muestra el resultado.
