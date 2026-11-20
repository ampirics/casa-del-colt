# LCDC Autopartes B2B · Documento 360

AMP-26-AUT-08 · La Casa del Colt · 20 de noviembre de 2026

Este documento reúne todo lo que el equipo necesita para construir la plataforma: qué se vende, qué hace, cómo funciona cada parte y quién la construye. Fuentes: reunión presencial con el Colt (23 oct), sesión de decisiones (11 nov), cuestionarios de Luis y Francis (18 nov), reunión interna de precios (18 nov) y reunión de arranque del equipo (20 nov).

## 1. Acuerdos de la reunión de arranque (20 nov)

| Tema | Acuerdo |
|---|---|
| Diseño | Por unanimidad, la propuesta 1, **Pista**. Las otras nueve se archivan. |
| Repositorio | Uno solo, con una carpeta por responsable. Nadie toca la carpeta de otro. |
| App móvil | Cristian. |
| Portal web del mayorista | Roylin. |
| API y simuladores | Emmanuel. |
| Backoffice, consola de la demo y WhatsApp simulado | Yahinniel. |
| Pruebas | Roylin, Emmanuel y Yahinniel prueban la app móvil y ayudan a validar el flujo completo. |
| Cuentas de prueba | Cristian crea una cuenta por cada rol. |
| Asistente | Se agrega un botón de asistente con IA en la interfaz. |
| Propuesta económica | Cristian la entrega en PDF y Word para que la revisen Elizabeth y Orison. |
| Documentación | Cristian entrega este documento con assets, íconos, logos, fotos del catálogo, colores y tipografía. |

## 2. El valor agregado

**En una frase:** el Colt vende las 24 horas sin depender de que un vendedor conteste, y cada pedido entra solo a SAP con el crédito ya verificado.

**El problema de hoy.** Los 8 vendedores andan en la calle y no contestan. Los dueños de las tiendas piden de noche por WhatsApp, cuando ya no hay nadie. Esas ventas se pierden, y lo que piden y no hay nunca llega a oídos de Luis.

Luis está evaluando a otros dos proveedores con "producto acabado", es decir, un portal B2B genérico. Esto es lo que ellos no traen:

1. **El canal nunca cierra.** El mayorista pide a las 9 de la noche o a las 3 de la mañana por la app, la web o WhatsApp.
2. **Entra solo a SAP, tal como lo tienen.** SAP 9.3 no tiene la interfaz moderna que exigen los portales genéricos. Nos conectamos a la versión que ya tienen, sin obligarlos a actualizar. El pedido queda con el vendedor asignado y la comisión se calcula como siempre.
3. **Luis ve lo que hoy nadie le reporta.** Demanda no atendida, pedidos fuera de horario y clientes que dejaron de comprar.
4. **El mayorista se atiende solo.** Ve su crédito, sus facturas y su estado de cuenta, paga y pide devoluciones sin llamar a nadie.
5. **Las reglas del negocio son interruptores.** Donde Luis y Francis no coinciden, no se reprograma: se enciende o se apaga.
6. **Es la puerta de entrada a Ora.** El backoffice es el primer módulo del sistema que después lleva CRM, contabilidad y el reemplazo de SAP.
7. **Un equipo, no un programador.** Presentación presencial, piloto acompañado y soporte mensual.

La IA es una capa encima de esto, no el núcleo. Se presenta como "el asistente que conoce tu inventario y tus clientes".

## 3. Alcance y funcionalidades

La plataforma es genérica: la misma base sirve para otros distribuidores (Boca Marina, Tony Rodamientos). Por industria solo cambia la entrada al catálogo; en repuestos, buscar por vehículo o por código.

### 3.1 App móvil y portal web del mayorista

| Módulo | Qué hace |
|---|---|
| Registro y acceso | Solo mayoristas registrados. Un número desconocido da su RNC, valida con un código y queda pendiente de alta interna. Varias personas por tienda (dueño y comprador). En el piloto, solo la lista blanca. |
| Catálogo y búsqueda | Catálogo desde SAP. Búsqueda por código interno, referencia de fábrica, descripción y vehículo (marca, modelo, año, motor). Cada pieza muestra sus alternativas (original y reemplazos) con precio, existencia y almacén. Los precios solo se ven con sesión iniciada. |
| Carrito y pedido | Agregar desde la lista, pedido rápido por código y cantidad, repetir un pedido anterior, compras frecuentes y piezas relacionadas. La pieza sin existencia se acepta "por confirmar". |
| Seguimiento | Recibido, aprobado, en preparación, despachado, entregado. |
| Mi cuenta | Límite, usado y disponible. Estado de cuenta, facturas en PDF, notas de crédito e historial. Aviso de bloqueo por facturas de más de 60 días. |
| Avisos por correo | Factura y nota de crédito al generarse; estado de cuenta todos los meses. |
| Pagos | Tarjeta por Azul o transferencia con foto del comprobante. |
| Devoluciones | Solicitud desde la factura con pieza, motivo y foto; seguimiento hasta la nota de crédito. |
| Asistente | Botón flotante con preguntas sobre piezas, pedidos y cuenta (sección 4). |

### 3.2 Pedidos por WhatsApp

El mismo flujo por chat, a cualquier hora: consulta por código o por vehículo, precio, existencia, carrito y pedido. Mismo registro por RNC. El pedido cae igual en el backoffice y en SAP. En la demo funciona con un menú de preguntas predefinidas, sin IA.

### 3.3 Backoffice del Colt

| Módulo | Qué hace |
|---|---|
| Dashboard | Ventas por hora, pedidos por canal, pedidos fuera de horario, en espera de crédito, devoluciones abiertas y tiendas activas. |
| Pedidos | Bandeja por canal y hora con filtros; aprobar o rechazar por crédito; cambiar el estado de despacho; ver si ya entró a SAP y con qué número. |
| Clientes | Solicitudes de registro, ficha del cliente (RNC, lista de precios, vendedor, límite, bloqueo, usuarios) y lista blanca del piloto. |
| Devoluciones | Bandeja de solicitudes; aprobar, rechazar o pedir la pieza. |
| Demanda no atendida | Lo que piden y no hay o no se vende, con frecuencia y tiendas que lo pidieron. |
| Reportes | Top productos y clientes, clientes que dejaron de comprar, pedidos por hora. |
| Configuración | Interruptores de reglas (sección 8), pagos, marca, horarios y avisos. |
| Usuarios y roles | Ventas, crédito, almacén, gerencia y administrador. |
| Bitácora de integración | Cada pedido con su envío a SAP, reintentos y errores. |

### 3.4 Integración con SAP

- **Lee de SAP:** catálogo, referencias, precios por lista, existencias por almacén, clientes, límite y saldo, facturas, notas de crédito y estado de cuenta.
- **Escribe en SAP:** el pedido como orden de venta, igual que el de un vendedor, con el vendedor asignado al cliente.
- **Crédito:** respeta la aprobación y el bloqueo de 60 días que SAP ya maneja.
- **Cola de pedidos:** si SAP no responde, el pedido se guarda, el cliente recibe "recibido" y entra cuando SAP vuelve.
- **Cómo se conecta:** SAP 9.3 se lee por su base de datos y se escribe por su interfaz de programación, desde un servicio puente dentro de la red del Colt. Queda preparado para la interfaz moderna si actualizan a la versión 10.
- **En la demo:** datos de ejemplo con la misma forma de SAP, sin conexión real.

### 3.5 Fuera del MVP

- App de vendedores sin internet: rutas, visitas, ubicación y alertas de atraso.
- IA avanzada: recomendaciones, campañas por temporada y búsqueda externa de piezas.
- Facturación electrónica dentro de SAP.
- Actualizar SAP o migrar a Odoo.
- Venta al detalle con precios públicos.
- Calidad de inventario con escáner.

## 4. El asistente de IA

Un botón flotante presente en la app, la web y el backoffice. Abre un panel de consulta sobre la pantalla en la que esté la persona.

| Para quién | Qué le pregunta |
|---|---|
| Mayorista | "La banda de freno del Lancer 2005", "¿qué me falta de lo que pido todos los meses?", "¿dónde va mi pedido?", "¿cuánto debo y qué se me vence?" |
| Personal del Colt | "¿Qué pidieron anoche que no teníamos?", "¿qué clientes dejaron de comprar este mes?", "¿qué piezas se van a agotar?" |

Reglas:
- La IA solo lee. No crea pedidos ni cambia precios: propone y la persona confirma.
- Precios, existencias y códigos salen siempre del catálogo o de SAP, nunca del modelo.
- **En la demo no hay IA real.** El panel muestra preguntas predefinidas como botones, con respuestas armadas sobre los datos de prueba. La conversación de WhatsApp funciona igual.
- En producción, el Colt paga la IA con su propia cuenta; el costo estimado es de menos de un centavo de dólar por pedido.

## 5. Crédito

Cada mayorista tiene un límite que el Colt le aprueba. Compra contra ese límite y paga a 30 días.

| Concepto | Definición | Ejemplo del diseño |
|---|---|---|
| Límite | Lo máximo que puede deber. | RD$ 350,000 |
| Usado | Facturas sin pagar más pedidos abiertos. | RD$ 267,600 (76 %) |
| Disponible | Límite menos usado. | RD$ 82,400 |

- Si el pedido pasa del disponible, no se rechaza: queda "en espera de aprobación" y lo decide la cuenta de crédito del Colt.
- Con facturas de más de 60 días, el cliente queda bloqueado para pedir a crédito; puede pagar para desbloquearse.
- El cliente sin crédito paga con tarjeta o transferencia antes del despacho.
- SAP es la única fuente. La plataforma no lleva una contabilidad paralela: muestra y valida.

## 6. Pagos

Se paga un abono a facturas pendientes, o un pedido completo cuando el cliente no tiene crédito.

| Método | Cómo funciona | En el MVP |
|---|---|---|
| Tarjeta por Azul | La app abre la página de pago de Azul; el cliente paga ahí y Azul avisa el resultado. La tarjeta nunca pasa por nuestros servidores. | Sí |
| Transferencia | El cliente sube la foto del comprobante y cobros la valida en el backoffice. | Sí |
| CardNet | Segunda pasarela, con interruptor. | Apagada |
| Apple Pay y Google Pay | Existen en el país desde agosto de 2024. Falta confirmar con Azul si los acepta dentro de una app de comercio. | Por confirmar |

- **Página de Pago de Azul, no integración directa.** Se certifica más rápido y la seguridad de las tarjetas queda del lado de Azul. Las tarjetas guardadas quedan para después.
- **Sin comisión de Apple.** La venta de productos físicos se cobra con un procesador externo, no con las compras dentro de la app.
- **Configuración.** En el backoffice, Configuración > Pagos: cada pasarela se enciende o se apaga. Las credenciales viven en el servidor, nunca en la app ni en el repositorio.
- **Cuadre con SAP.** Cada pago aprobado se registra como pago recibido aplicado a las facturas elegidas. En el piloto puede quedar "por aplicar" para que cobros lo confirme.
- **Hay que pedirle al Colt:** la afiliación de comercio electrónico con Azul, las credenciales de prueba y la tasa por transacción.

## 7. Simuladores

Cada sistema externo se conecta por un adaptador con dos versiones, simulada y real. Se cambia con una variable; el resto de la plataforma no se entera.

| Simulador | Qué imita | Qué permite probar |
|---|---|---|
| SAP B1 | Catálogo, precios, existencias por almacén, clientes, crédito, facturas y órdenes de venta. | Que el pedido entra como orden de venta; apagar SAP y ver que la cola lo guarda. |
| Puente | El servicio que vive en la red del Colt y habla con SAP. | Lectura y escritura sin tocar el SAP real. |
| Azul | Página de pago con resultado aprobado, rechazado o con verificación del banco. | El pago completo sin tarjetas reales. |
| WhatsApp | Un chat con el bot de preguntas predefinidas. | Pedir por código o por vehículo desde el chat. |
| Correo | Bandeja que muestra lo que se enviaría. | Factura, nota de crédito y estado de cuenta mensual. |
| Consola de la demo | Panel para cambiar la hora, tumbar SAP, agotar una pieza o bloquear un cliente. | Contar la historia de la demo en orden. |

## 8. Interruptores de reglas

Cada regla en la que Luis y Francis no coinciden, o que no está decidida, es un interruptor en Configuración. Por defecto queda lo que dijo Luis.

| Regla | Opciones | Por defecto |
|---|---|---|
| Listas de precios | Una para todos / por tipo de cliente | Por tipo de cliente |
| Pedido que se lleva todo el stock de una pieza | Vender todo / requiere aprobación del gerente | Requiere aprobación |
| Pasarelas de pago | Azul y CardNet, cada una encendida o apagada | Azul encendida |
| Comisión | Vendedor asignado / vendedor de planta | Vendedor asignado |
| Precios visibles | Solo registrados / público | Solo registrados |
| Piezas sin existencia | Aceptar "por confirmar" / no permitir | Aceptar |
| Pedido sobre el límite | En espera de aprobación / bloquear | En espera |
| Bloqueo por atraso | Encendido o apagado, con días | Encendido, 60 días |
| Alta de clientes | Automática / con aprobación interna | Con aprobación |
| Despacho | Consolidado en la Duarte / transferencia entre almacenes | Consolidado |
| Canales | App, web y WhatsApp, cada uno encendido o apagado | Todos encendidos |
| Modo piloto | Solo lista blanca / todos | Solo lista blanca |
| Sugerencias y compras frecuentes | Encendido o apagado | Encendido |

## 9. Backoffice y Ora

Ora es el corazón del negocio. El backoffice del B2B no debe nacer como un sistema aparte que después haya que fusionar.

**Recomendación:** construirlo desde el primer día como un módulo de Ora, "Mayoreo", con la misma estructura de menú, los mismos componentes y el mismo inicio de sesión. Lo que ve el mayorista lleva la marca LCDC Autopartes; lo que ve el personal del Colt lleva la estructura de Ora con el acento del cliente.

- El mismo módulo sirve para otros distribuidores cambiando marca y catálogo.
- Cuando llegue el CRM o el reemplazo de SAP, ya comparten clientes, pedidos y permisos.
- Pendiente de confirmar con el equipo, porque define con qué reglas de diseño trabaja Yahinniel.

## 10. Diseño

**Elegido: propuesta 1, Pista.** Usa las líneas de velocidad del logo como sistema: itálicas, cortes diagonales, rojo Colt #ED1821, negro y blanco.

Correcciones acordadas antes de generar todas las pantallas:

| # | Corrección | Cómo se resuelve |
|---|---|---|
| 1 | "Repetir último pedido" debe resaltar. | Colores invertidos: fondo negro, ícono y texto en blanco. Los otros tres accesos quedan en gris. |
| 2 | El botón principal de la barra inferior no destaca. | Cinco pestañas iguales; "Pedido rápido" se distingue con su ícono en un rectángulo negro, sin círculo ni elevación. |
| 3 | El borde lateral redondeado del menú no gusta. | Regla general: los bordes de acento son rectos o no existen. |
| 4 | Falta el botón del asistente. | Botón flotante solo con un ícono propio, sin texto, que nunca tapa la barra de pestañas ni los avisos. |
| 5 | Las otras propuestas estorban. | Se mueven a una zona "Archivo" del mismo archivo de diseño. |

### El diseño es una guía

Las pantallas de la carpeta de diseño definen qué va en cada pantalla, la marca y el estilo. No son una plantilla para copiar pixel por pixel: si el diseño tiene un error de layout, se corrige en el código y no se copia.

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

Pendiente: decidir si los íconos llevan las tres líneas de velocidad o van sin ellas. Existen las dos versiones.

## 11. Responsabilidades

| Persona | Parte | Pantallas | Carpeta |
|---|---|---|---|
| Cristian | App móvil del mayorista, documentación, diseño, cuentas de prueba y propuesta económica. | 18 | `apps/movil`, `diseno/`, `docs/` |
| Roylin | Portal web del mayorista y componentes de marca. | 10 | `apps/web`, `paquetes/marca` |
| Yahinniel | Backoffice, consola de la demo y WhatsApp simulado. | 14 + 7 + 7 | `apps/backoffice`, `apps/demo` |
| Emmanuel | API, base de datos, simulador de SAP con su puente, cola de pedidos, bot y simuladores de Azul y correo. | 7 del simulador de SAP | `servicios/`, `paquetes/contrato`, `datos/` |

Roylin, Emmanuel y Yahinniel prueban además la app móvil.

### Cuentas de prueba

| Cuenta | Qué ve | Quién la prueba |
|---|---|---|
| Tienda · dueño | Todo: pedir, cuenta, facturas, pagar y usuarios de su tienda. | Cristian, Roylin |
| Tienda · comprador | Catálogo y pedidos; sin pagos ni usuarios. | Cristian, Roylin |
| LCDC · ventas | Pedidos, clientes y solicitudes de registro. | Yahinniel |
| LCDC · crédito | Aprobaciones de crédito, bloqueos y pagos. | Yahinniel |
| LCDC · almacén | Pedidos por preparar y despachar, devoluciones recibidas. | Yahinniel |
| LCDC · gerencia | Dashboard, reportes y configuración. | Yahinniel |
| Ampirics · administrador | Consola de la demo, integración y simuladores. | Emmanuel, Yahinniel |

## 12. Cómo trabajamos sin pisarnos

1. **Un repositorio, una carpeta por dueño.** Cada cambio lo aprueba el dueño de la carpeta.
2. **Contrato primero.** El primer día se acuerda el archivo con los endpoints de la API: catálogo, carrito, pedidos, crédito, facturas y pagos. Los frontends trabajan contra un servidor falso generado de ese archivo y nadie espera a que la API esté lista.
3. **Los mismos datos de prueba para todos.** Salen del catálogo real: las 4 tiendas del piloto, pedidos de ejemplo y las 7 cuentas.
4. **Una rama por persona y cambios por PR.** El contrato solo se cambia con aviso a los cuatro.
5. **Un comando levanta todo:** API, base de datos y simuladores.
6. **Prueba conjunta semanal** del flujo completo: pedido en la app, entra al SAP simulado, se aprueba en el backoffice y se despacha.

Assets: el logo, los 33 íconos y las 30 fotos escogidas van en `paquetes/marca/`. Las 694 fotos del catálogo las sirve la API. El archivo de diseño va en `diseno/`, con los frames nombrados por prefijo: MOV, WEB, BO y SIM.

## 13. Tecnologías

| Parte | Tecnología | Dueño |
|---|---|---|
| App móvil | React Native con Expo y TypeScript (iOS y Android con una sola base de código) | Cristian |
| Portal web | Next.js 16, React, TypeScript y Tailwind | Roylin |
| Backoffice y consola de la demo | Next.js 16, React, TypeScript y Tailwind | Yahinniel |
| API y simuladores | Python 3.12 con FastAPI, SQLAlchemy y Alembic | Emmanuel |
| Base de datos | PostgreSQL 16 | Emmanuel |
| Cola de pedidos | Una tabla en PostgreSQL | Emmanuel |
| Entorno local | Docker Compose | Emmanuel |

- Web, backoffice y API usan lo mismo que Ora, para que nadie aprenda nada nuevo y el backoffice pueda pasar a ser un módulo de Ora.
- La app móvil va en React Native con Expo: una sola base de código cubre iOS y Android, y usa el mismo lenguaje que el portal y el backoffice, así que el equipo web puede apoyar y se comparten tipos y lógica.

## 14. Entorno local de la demo

Toda la demo corre en una sola máquina. Un comando, `docker compose up` desde la carpeta `b2b/`, levanta todos los servicios; la app móvil corre aparte en el simulador y apunta a la API local. No depende de internet ni de sistemas del Colt.

| Servicio | Dirección | Dueño | Estado |
|---|---|---|---|
| API | localhost:4100 | Emmanuel | Servidor falso generado del contrato, hasta que exista la real |
| Portal web | localhost:4110 | Roylin | Por construir |
| Backoffice | localhost:4120 | Yahinniel | Por construir |
| Consola de la demo y WhatsApp simulado | localhost:4130 | Yahinniel | Por construir |
| Simulador de SAP | localhost:4140 | Emmanuel | Por construir |
| Simulador de Azul | localhost:4150 | Emmanuel | Por construir |
| Correo simulado | localhost:4160 | Emmanuel | Funciona |
| Base de datos | localhost:4170 | Emmanuel | Funciona |
| Fotos del catálogo | localhost:4180 | Emmanuel | Funciona |

- Cada dueño agrega su servicio al archivo de Docker en el puerto que ya tiene reservado.
- La meta es que el comando levante la demo completa, sin pasos manuales, con los datos de prueba ya cargados.
- Todo vive en el repositorio de Ora, en la carpeta `b2b/`, rama `cristian/b2b-base`.

## 15. Lo que sigue

1. Pencil genera todas las pantallas y flujos con el estilo Pista y las correcciones.
2. Se sube la rama con carpetas, contrato, datos de prueba y assets; el archivo de diseño se agrega cuando Pencil termine.
3. Los cuatro arrancan en paralelo.
4. Propuesta económica en PDF y Word para Elizabeth y Orison.

## 16. Pendiente de definir

**Del equipo**
- Íconos con o sin las tres líneas de velocidad.
- Si el backoffice nace como módulo de Ora.

**Con el Colt**
- Clientes y pedidos reales: 300 y 3,000 por semana según Luis; 763 y 900 según Francis.
- Una lista de precios o varias por tipo de cliente.
- Si la cuarta tienda del piloto es KyP o H y P.
- Qué significa que "el vendedor de planta cobra la comisión".
- En qué nube está migrando Luis sus servicios.
- Contacto en Advisory Group y si permiten la integración.
- Si ya tienen cuenta de WhatsApp Business verificada.
- La cotización de la competencia, que le pide Orison.

**Con Azul**
- Afiliación de comercio electrónico, credenciales de prueba, tasa y si aceptan Apple Pay dentro de la app.
