# Casa del Colt B2B · Análisis de referencias (20 nov 2026)

Navegado en Chrome sin iniciar sesión: Amazon (inicio y búsqueda), eBay (búsqueda y ficha), RockAuto (catálogo), guía de registro de vendedores de Amazon, Amazon Business (documentación) y Dribbble (dos búsquedas).

**No se pudo ver:** la ficha de producto, el carrito y el pago de Amazon (pidió verificación "Soy humano", que tiene que marcar una persona) y AutoZone (acceso denegado). Lo que se dice aquí del carrito y el pago de Amazon viene de conocimiento general, no de esta navegación.

## Amazon (visto)

- **Barra superior fija:** logo, "Enviar a República Dominicana", buscador que ocupa casi todo el ancho con selector de categoría, idioma, "Cuenta y Listas", "Devoluciones y pedidos" y carrito con contador.
- **Precios ya en DOP** y entrega estimada a RD en cada resultado.
- **Banner de vehículo en los resultados:** al buscar "amortiguador delantero hyundai tucson 2016" detectó el vehículo y mostró "Filtra los resultados según tu vehículo: 2016 Hyundai Tucson" con foto del carro y botones "Filtrar resultados" y "Cambiar vehículo".
- **Resultado en fila:** foto, título largo con compatibilidad y números de parte, estrellas, precio grande, "Solo queda(n) 11 en stock" en rojo, botón amarillo "Agregar al carrito" directo en la lista (sin entrar a la ficha), y "Más opciones de compra" con otras ofertas.
- **"Ver opciones"** en lugar de agregar cuando el producto tiene variantes.
- **Filtros laterales:** marcas, vendedor, condición, y "Tipo de ajuste para el vehículo: específico / universal".

## Amazon Business (documentación)

- Descuentos por cantidad en escalones (hasta 5 niveles).
- Cuentas multiusuario con grupos, permisos y **aprobaciones** por monto, categoría o departamento.
- **Pago por factura** a 30 días con facturas digitales detalladas.
- **Listas de reorden** compartidas y entregas recurrentes.
- Políticas de compra: categorías o vendedores preferidos, restringidos o bloqueados, y límites de gasto.

## Registro de vendedor en Amazon (visto)

Cinco pasos: 1) datos de la empresa (país, tipo, nombre legal, número de registro, domicilio, teléfono), 2) datos del vendedor (persona de contacto), 3) facturación, 4) tienda y productos, 5) verificación de identidad (hasta 3 días laborables). Guía con índice lateral que marca el paso actual.

## eBay (visto)

- **Búsqueda por número de fábrica** ("54651-D3000") devuelve 170 resultados y sugiere números relacionados.
- **"Encuentra piezas que sean compatibles":** fila con Año, Marca, Modelo, Versión y Motor y botón "Agregar vehículo".
- **Filtros específicos de repuestos:** marca del fabricante (Bilstein, Hyundai, KYB, Meyle, Sachs), ubicación en el vehículo (derecha, frente, izquierda), tipo, y tipo de marca (OEM original, marca posventa).
- **Ficha:** galería a la izquierda; a la derecha título con número de parte, vendedor, precio, cantidad con "9 disponibles · 1 vendido", botón principal y bloque de "Envíos, devoluciones y pagos". Aviso "Verifica la descripción para confirmar que sea compatible con tu vehículo".

## RockAuto (visto)

- Catálogo en **árbol** por categorías (frenos, enfriamiento, eléctrico, motor, suspensión) y pestaña "Part Number Search".
- **Carrito rápido siempre visible** a la derecha.
- Feo pero muy rápido: es lo que usa un profesional.

## Dribbble (visto)

- **"Car parts app":** domina el modo oscuro con acento de color, foto de la pieza grande sobre fondo negro, tipografía grande y condensada, tarjetas redondeadas. Hay un concepto negro con rojo ("Performance Brake Disc") muy cercano a la marca del Colt, y uno blanco y naranja (MotoReo) más comercial.
- **"B2B wholesale ordering app":** casi todo móvil, tarjetas blancas, resumen de cuenta arriba, lista de productos con selector de cantidad y botón de agregar naranja o verde. Un caso oscuro con rojo (catálogo de medicinas) y un caso negro con naranja (DEVA JI, pedidos de electrónica).
- Son conceptos bonitos pero poco densos: ninguno resuelve pedido por código ni crédito.

## Qué tomar para LCDC Autopartes

| De dónde | Qué copiar |
|---|---|
| Amazon | Buscador dominante y fijo; carrito con contador siempre visible; "Agregar al carrito" directo en la lista; existencia en rojo cuando quedan pocas; banner del vehículo elegido con "Cambiar vehículo" |
| Amazon Business | Varios usuarios por tienda; aprobación cuando pasa el crédito; pago por factura a 30 días; listas de reorden; precio por escalones de cantidad (si aplican listas por tipo de cliente) |
| eBay | Búsqueda por número de fábrica con números relacionados; "mi vehículo" con año, marca, modelo y motor; filtros por lado del vehículo y por original o reemplazo |
| RockAuto | Árbol de categorías por vehículo; carrito rápido lateral en la web; velocidad antes que adorno |
| Registro de Amazon | Alta de la tienda en pasos con verificación (RNC en lugar de identidad) y aviso de "en revisión" |
| Dribbble | Modo oscuro con rojo para la app (los pedidos entran de noche); foto de pieza grande; tipografía condensada e itálica que conecta con el logo |

## Cuentas y roles (propuesta para dividir el trabajo)

| Cuenta | Quién | Qué ve |
|---|---|---|
| Tienda mayorista · dueño | Dueño de la tienda | Todo: pedir, cuenta, facturas, pagar, usuarios de su tienda |
| Tienda mayorista · comprador | Encargado de compras | Catálogo y pedidos; sin pagos ni usuarios |
| LCDC · ventas | Personal de ventas del Colt | Pedidos, clientes, solicitudes de registro |
| LCDC · crédito | Cobros | Aprobaciones de crédito, bloqueos, pagos |
| LCDC · almacén | Despacho | Pedidos por preparar y despachar, devoluciones recibidas |
| LCDC · gerencia | Luis y Francis | Dashboard, reportes, configuración de reglas |
| Ampirics · administrador | Nosotros | Consola de la demo, integración y simuladores |

En este modelo el Colt es el único que vende; las tiendas solo compran. No es un marketplace con varios vendedores como Amazon.
