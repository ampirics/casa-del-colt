Trabaja en este mismo archivo. Ya elegimos la propuesta **P01 Pista**. Ahora haz tres cosas, en este orden: ordenar el lienzo, corregir la propuesta y generar todas las pantallas de la plataforma con ese estilo. Todo en español de República Dominicana y montos en RD$.

Los recursos siguen en `/Users/criseulises/Downloads/colt-pencil-assets/` (logo, `productos/`, `catalogo-colt/`, `productos.json`, `iconos/`, `iconos-sin-lineas/`, `vehiculos/`).

## Paso 1 · Ordenar el lienzo

- Crea una zona llamada "Archivo" lejos del área de trabajo y mueve ahí las propuestas P02 a P10 y todas las copias "sin líneas". No borres nada.
- Deja P01 Pista como referencia, con el título "Sistema · Pista".
- No toques el frame de componentes de íconos; todas las pantallas dependen de él.

## Paso 2 · Corregir P01 Pista

Aplica estas correcciones en las 5 pantallas de P01 y úsalas como regla en todo lo nuevo:

1. **Repetir último pedido resalta.** En los accesos rápidos del inicio, ese botón va con los colores invertidos: fondo negro, ícono y texto en blanco, acento rojo. Los otros tres siguen en gris claro.
2. **Botón principal de la barra inferior.** El botón central (Pedido rápido) es más grande, con relleno rojo #ED1821, ícono blanco y elevado sobre la barra. Las otras pestañas quedan en trazo.
3. **Bordes de acento rectos o ninguno.** Quita el borde lateral redondeado del elemento activo del menú del backoffice. El activo se marca con una barra roja recta de alto completo, sin esquinas redondeadas, o solo con el fondo. Aplica la misma regla a tarjetas, avisos y pestañas: ningún borde de acento curvo en un solo lado.
4. **Botón del asistente.** Agrega un botón flotante "Asistente" en todas las pantallas: abajo a la derecha en web y backoffice, sobre la barra de pestañas en la app. Dibuja un ícono propio con el estilo del set (trazo negro, acento rojo).

## Paso 3 · Generar todas las pantallas

Primero convierte P01 Pista en sistema de diseño (tokens y componentes) y después crea las pantallas, agrupadas en las secciones de abajo, cada una en su zona del lienzo con un título grande.

## Contexto

La Casa del Colt es una importadora de repuestos en Santo Domingo (fuerte en Hyundai, Kia y Mitsubishi). Al por mayor vende con la marca **LCDC Autopartes** a unas 300 tiendas de repuestos que compran a crédito. Hoy los dueños de esas tiendas piden de noche por WhatsApp y los vendedores no contestan. La plataforma deja que el mayorista pida solo, "como en Amazon", a cualquier hora, y el pedido cae en SAP para que el almacén lo despache. Ampirics construye la plataforma; el ERP del cliente es SAP Business One 9.3. Para la demo todo el entorno del cliente es simulado y corre en local.

Datos de ejemplo para usar en todas las pantallas:
- Tiendas: Repuestos Rap (Santiago), Repuestos Norteños (Santiago), Repuestos y Accesorios Santiago, Repuestos KyP (Santo Domingo).
- Vehículos: Hyundai Tucson 2016, Hyundai Accent 2018, Kia Sportage 2019, Kia Picanto 2020, Mitsubishi L200 2017, Mitsubishi Lancer 2005.
- Piezas con código interno, referencia de fábrica y marcas alternativas. Ejemplo: Amortiguador delantero Tucson 2016 · código LC-AMO-04512 · ref. Hyundai 54651-D3000 · Original Hyundai RD$ 6,850 · Mando (Corea) RD$ 4,200 · KYB RD$ 3,950. Otros: banda de freno delantera Lancer 2005, filtro de aceite, bujías, junta de tapa de válvula, bomba de agua, correa de tiempo.
- Almacenes: Duarte (punto de despacho), Peña Batlle, Ovando.
- Crédito: límite RD$ 350,000, disponible RD$ 82,400, plazo 30 días, bloqueo con facturas de más de 60 días.
- Vendedores: 8 vendedores de calle, uno asignado a cada tienda.

## Sistema de diseño (Pista)

- Marca del mayorista: **LCDC Autopartes**, con "por La Casa del Colt" en pequeño. Usa el logotipo que ya está en P01.
- Colores: rojo Colt #ED1821, negro #000000, blanco #FFFFFF y los grises de P01. Rojo para acciones y alertas; negro para superficies de énfasis.
- Tipografía: la de P01, con titulares en itálica pesada y números tabulares en precios y cantidades.
- Recurso gráfico: líneas de velocidad y cortes diagonales en separadores, encabezados de sección y estados de carga. Con medida.
- Íconos: solo el set propio de `iconos/`. Si falta alguno, dibújalo con el mismo estilo.
- Fotos: solo las reales de `productos/`, `catalogo-colt/` y `vehiculos/`, con los datos de `productos.json`.
- Densidad alta donde importa: listas, carrito y tablas.
- Estados de pedido con color y etiqueta: Recibido, En espera de crédito, Aprobado, En preparación, Despachado, Entregado, Rechazado, Por confirmar.
- Existencia: Disponible, Pocas unidades, Sin existencia (se acepta como "por confirmar").
- Componentes: barra superior con buscador dominante, barra de pestañas móvil, tarjeta de pieza, fila de pieza para tabla, selector de cantidad, chip de estado, carrito lateral, resumen de crédito con barra de uso, tabla con filtros y paginación, línea de tiempo, interruptor con descripción, banner de aviso, botón del asistente, panel del asistente, estados vacío, cargando y error, modal de confirmación y toast.
- Dos tamaños: móvil 390 px y escritorio 1440 px.
- **Backoffice:** mismo sistema, con el menú lateral negro de P01. Organízalo como un módulo llamado "Mayoreo" dentro de un sistema mayor: deja en el menú un selector de módulo arriba y espacio para módulos futuros (CRM, Inventario, Contabilidad) en gris, sin pantallas.

## Sección 1 · App móvil del mayorista (390 px)

1. Bienvenida e inicio de sesión (teléfono o correo).
2. Registro: RNC de la tienda → nombre de la tienda que trae el sistema → código de verificación enviado por WhatsApp → "Solicitud enviada, LCDC Autopartes te dará acceso".
3. Inicio: saludo con el nombre de la tienda, resumen de crédito (disponible y límite), buscador grande, accesos rápidos (Pedido rápido, Repetir último pedido, Mis facturas, Pagar), "Tus compras frecuentes" y estado del último pedido.
4. Búsqueda por vehículo: marca → modelo → año → motor, con chips del vehículo elegido.
5. Resultados de búsqueda: lista compacta de piezas con código, referencia, marcas disponibles, precio y existencia; filtros por categoría y marca.
6. Detalle de pieza: alternativas (Original, Mando, KYB) con precio y existencia por almacén, compatibilidad con vehículos, "Se compra junto con" (sellos, bujías) y agregar al carrito.
7. Pedido rápido por código: escribir o pegar varias líneas "código + cantidad", validación línea por línea (encontrado, sin existencia, código no existe).
8. Carrito: líneas, cantidades, líneas "por confirmar" marcadas, subtotal, ITBIS, total, impacto en el crédito disponible y aviso si pasa del límite ("Tu pedido quedará en espera de aprobación").
9. Confirmación de pedido: número de pedido, "Recibido 11:42 p.m., el almacén lo procesa a primera hora", resumen.
10. Mis pedidos: lista con estados y filtros.
11. Detalle de pedido: línea de tiempo (Recibido → Aprobado → En preparación → Despachado → Entregado), número de orden en SAP, factura cuando exista.
12. Mi cuenta: límite, saldo, disponible, facturas vencidas, aviso de bloqueo por más de 60 días.
13. Estado de cuenta y facturas: lista de facturas y notas de crédito con vencimiento y descarga en PDF.
14. Pagar: elegir facturas, pagar con tarjeta (Azul) o registrar transferencia con foto del comprobante.
15. Devoluciones: solicitar desde una factura (pieza, motivo, foto) y lista de solicitudes con su estado.
16. Notificaciones: factura generada, pedido despachado, nota de crédito emitida.
17. Perfil de la tienda: datos, usuarios de la tienda, vendedor asignado y botón para contactarlo.
18. Estados especiales: sin conexión, cliente bloqueado por atraso, cuenta pendiente de aprobación, búsqueda sin resultados.

## Sección 2 · Portal web del mayorista (1440 px)

Las mismas funciones que la app, en escritorio:
1. Inicio de sesión y registro.
2. Inicio con resumen de crédito, buscador, compras frecuentes y últimos pedidos.
3. Catálogo con filtros laterales (vehículo, categoría, marca, existencia) y tabla densa de resultados con cantidad y "agregar" en cada fila.
4. Detalle de pieza.
5. Pedido rápido por código: tabla editable tipo hoja de cálculo; además, importar desde Excel.
6. Carrito y checkout.
7. Mis pedidos y detalle con línea de tiempo.
8. Estado de cuenta, facturas y notas de crédito.
9. Pagos (Azul o transferencia).
10. Devoluciones.

## Sección 3 · WhatsApp de LCDC Autopartes (simulador, sin IA)

Pantallas dentro de un marco de teléfono con estilo de chat de WhatsApp (sin usar su logo). El bot funciona con preguntas y botones predefinidos, no con IA.
1. Primer contacto de un número desconocido: pide el RNC, envía el código y queda pendiente de alta.
2. Menú principal con botones: Consultar pieza por código · Buscar por vehículo · Repetir mi último pedido · Estado de mi pedido · Mi estado de cuenta · Hablar con mi vendedor.
3. Consulta por código: el cliente escribe "LC-AMO-04512 x4"; el bot responde con alternativas, precios y existencia, y botones "Agregar" y "Ver más".
4. Búsqueda por vehículo con listas de selección (marca, modelo, año, pieza).
5. Resumen del pedido y confirmación ("Confirmar pedido" / "Editar"), con aviso de crédito.
6. Pedido confirmado a las 3:10 a.m. con número de pedido.
7. Estado de un pedido y estado de cuenta en texto con enlace al portal.

## Sección 4 · Backoffice de LCDC Autopartes (1440 px)

Para el personal del Colt (ventas, crédito, almacén, gerencia). Menú lateral.
1. Dashboard: ventas de hoy por hora, pedidos por canal (app, web, WhatsApp), pedidos fuera de horario, pedidos por aprobar, devoluciones abiertas, tiendas del piloto activas.
2. Bandeja de pedidos: tabla con filtros (canal, estado, fuera de horario, en espera de crédito, con líneas por confirmar, se lleva todo el stock) y estado de envío a SAP.
3. Detalle de pedido: líneas, cliente y crédito, línea de tiempo, número de orden en SAP, botones Aprobar, Rechazar y Cambiar estado.
4. Aprobaciones de crédito: pedidos que pasan el límite, con el uso del límite y facturas vencidas del cliente.
5. Clientes: lista con tipo de cliente, lista de precios, vendedor, límite, estado (activo, bloqueado, pendiente, piloto).
6. Solicitudes de registro: RNC verificado, datos, aprobar o rechazar.
7. Ficha de cliente: datos, usuarios de la tienda, crédito, pedidos, facturas, vendedor asignado, lista blanca del piloto.
8. Catálogo (solo lectura desde SAP): pieza, referencias de fábrica, alternativas, existencia por almacén, precios por lista.
9. Devoluciones: bandeja y detalle (foto, factura, decisión, nota de crédito).
10. Demanda no atendida: piezas que piden y no hay o no se venden (por ejemplo, Ford), con frecuencia, tiendas que las pidieron y tendencia.
11. Reportes: top productos, top clientes, clientes que dejaron de comprar, pedidos por hora del día.
12. Configuración de reglas con interruptores, cada uno con descripción y valor por defecto:
    - Listas de precios por tipo de cliente / precio único
    - Pedido que se lleva todo el stock: vender todo / requiere aprobación del gerente
    - Pasarela Azul (on/off) y CardNet (on/off)
    - Comisión al vendedor asignado / al vendedor de planta
    - Aceptar piezas sin existencia como "por confirmar"
    - Pedido sobre el límite: en espera / bloquear
    - Bloqueo por atraso (on/off y días: 60)
    - Alta de clientes automática / con aprobación interna
    - Despacho consolidado en la Duarte / transferencia entre almacenes
    - Canales: app, web, WhatsApp (cada uno on/off)
    - Modo piloto: solo lista blanca / todos
    - Sugerencias y compras frecuentes (on/off)
13. Usuarios y roles: ventas, crédito, almacén, gerencia, administrador.
14. Bitácora de integración: cada pedido con su envío a SAP, reintentos, errores y la cola cuando SAP no responde.

## Sección 5 · Simulador de SAP Business One (entorno del cliente)

Con estética de ERP de escritorio clásico (ventanas grises, formularios densos, pestañas, rejillas). En cada pantalla una etiqueta visible "SAP B1 9.3 · SIMULADO".
1. Inicio de sesión y selección de empresa (La Casa del Colt).
2. Orden de venta: lista y formulario con encabezado (cliente, vendedor, fecha), líneas (artículo, cantidad, precio, almacén) y la marca de origen "Portal B2B".
3. Socio de negocio (cliente): datos, lista de precios, vendedor, límite de crédito, saldo, facturas abiertas, bloqueo.
4. Datos maestros de artículo: código, descripción, referencias de fábrica, existencia por almacén y precio por lista.
5. Aprobaciones: borradores de pedidos que pasan el límite, autorizar o rechazar (campo de usuario).
6. Factura de clientes y nota de crédito.
7. Vendedores y comisiones.

## Sección 6 · Consola de la demo y simuladores del entorno (1440 px)

Una consola para manejar la demo en vivo y ver "por dentro" el entorno del cliente y el nuestro.
1. Mapa del entorno: diagrama con dos zonas, "Entorno del Colt" (SAP B1 9.3, SQL Server, servidor puente DI API) y "Entorno de Ampirics" (API de la plataforma, base de datos, cola de pedidos, portal web, app, WhatsApp), conectadas por un túnel cifrado. Cada servicio con su estado (verde, ámbar, rojo).
2. Panel de control: botones "Simular caída de SAP", "Restaurar SAP", "Enviar pedido nocturno de prueba", "Adelantar reloj al día siguiente", "Generar factura del pedido", "Emitir nota de crédito", "Reiniciar datos de la demo", y un selector de tienda.
3. Visor de base de datos: lista de tablas (clientes, artículos, existencias, pedidos, facturas, cola) y una rejilla con los registros y la última modificación resaltada.
4. Cola de pedidos: pedidos esperando que SAP vuelva, reintentos y tiempos.
5. Bandeja de correo simulada: correos que recibe la tienda (factura, nota de crédito, estado de cuenta mensual) con vista del correo.
6. Pasarela Azul simulada: pantalla de pago con tarjeta, aprobada y rechazada, sin usar logos reales.
7. Registro de eventos en tiempo real: todo lo que pasa (pedido creado, enviado a SAP, factura, correo enviado).

## Sección 7 · Flujo de punta a punta

Una lámina horizontal que cuente la historia de la demo con miniaturas de las pantallas en orden: la tienda pide a las 11:40 p.m. desde la app o WhatsApp → el pedido entra a la cola → aparece en SAP como orden de venta → crédito lo aprueba en el backoffice → almacén lo prepara en la Duarte → SAP genera la factura → a la tienda le llega el correo con la factura → la tienda ve su estado de cuenta y paga.

## Sección 8 · Asistente (en las tres superficies)

Sin IA real: el panel muestra preguntas predefinidas como botones y respuestas armadas con los datos de ejemplo.
1. App móvil: panel inferior del asistente abierto sobre el inicio, con botones "Buscar una pieza", "¿Qué me falta de lo que pido siempre?", "¿Dónde va mi pedido?" y "¿Cuánto debo?".
2. App móvil: respuesta a "¿Qué me falta de lo que pido siempre?" con 4 piezas reales, cantidad sugerida y botón "Agregar todo al carrito".
3. Portal web: panel lateral del asistente con la respuesta a "La banda de freno del Lancer 2005": alternativas con precio, existencia y "Agregar".
4. Backoffice: panel lateral con botones "¿Qué pidieron anoche que no teníamos?", "¿Qué clientes dejaron de comprar?" y "¿Qué piezas se van a agotar?", y la respuesta a la primera en una tabla corta.

## Sección 9 · Pagos y acceso

1. App móvil: elegir método de pago (Tarjeta, Transferencia; Apple Pay como opción marcada "próximamente").
2. App móvil: pago aprobado, con el recibo y las facturas a las que se aplicó.
3. App móvil: pago rechazado, con el motivo y "Intentar con otro método".
4. Backoffice · Configuración > Pagos: pasarelas con interruptor (tarjeta encendida, segunda pasarela apagada), transferencia con los datos de la cuenta, y pagos por validar.
5. Backoffice · Pagos por validar: transferencias con la foto del comprobante, facturas a aplicar y botones Validar y Rechazar.
6. Selector de cuenta de prueba (pantalla de inicio de la demo): 7 tarjetas, una por rol: Tienda · dueño, Tienda · comprador, LCDC · ventas, LCDC · crédito, LCDC · almacén, LCDC · gerencia y Ampirics · administrador, cada una con lo que puede ver.

## Indicaciones finales

- Datos realistas en todas las pantallas; nada de "Lorem ipsum".
- Muestra estados vacío, cargando y error en catálogo, carrito y bandeja de pedidos.
- Nombra los frames con prefijo y número: "MOV-08 Carrito", "WEB-03 Catálogo", "BO-12 Configuración", "SIM-SAP-02 Orden de venta", "SIM-WA-03 Consulta por código", "DEMO-02 Panel de control".
- Conecta las pantallas con enlaces de prototipo siguiendo el flujo de la sección 7.
- No uses logos ni marcas registradas de terceros (SAP, WhatsApp, Azul, Apple); solo texto.
- Trabaja por secciones y en este orden: 1, 2, 4, 8, 9, 3, 5, 6, 7. Al terminar cada sección, dime cuántas pantallas hiciste y sigue con la próxima.
