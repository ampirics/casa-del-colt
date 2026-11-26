# Casa del Colt · B2B para mayoristas — Alcance

AMP-26-AUT-08 · 20 nov 2026 · Fuentes: presentación presencial (23 oct, audio), Handover & Decision Session (11 nov), cuestionarios de Luis y Francis (18 nov), reunión interna Pricing & Strategy (18 nov).

---

## 1. Qué hay que entregar

Acordado en la reunión interna del 18 nov:

| # | Entregable | Quién | Para cuándo |
|---|---|---|---|
| 1 | Dos propuestas comerciales en un **HTML dinámico** atractivo (no PDF) | Cristian, Manuel, Daniel | Viernes 20 nov |
| 2 | **MVP avanzado** funcionando (la app B2B) | Cristian, Manuel, Daniel | Viernes 20 nov |
| 3 | **Video** de la app funcionando, para incluirlo en la propuesta | Cristian, Manuel, Daniel | Viernes 20 nov |
| 4 | Alcance y pasos de implementación | Cristian | Viernes 20 nov |
| 5 | Revisión de precios antes de enviar | Elizabeth y Roylin | Antes de presentar |
| 6 | Pedirle a Luis la cotización de la competencia (sin el nombre del proveedor) | Orison | Ya |
| 7 | Presentación **presencial y en equipo** en el salón de reuniones del Colt | Todo el equipo | Por coordinar |

Orden de trabajo de Cristian: alcance (este documento), luego prompt para el diseño en Pencil, luego la demo.

**Por qué hay prisa.** Luis llamó a Orison el 17 nov: tiene dos proveedores más con "producto acabado" y preguntó por qué debería elegirnos. La respuesta del 18 nov: entrar barato y rápido con lo que piden (B2B), mostrar algo funcionando, presentarse como equipo (no un programador solo) y crecer después hacia CRM, contabilidad y Odoo.

---

## 2. El negocio en pocas palabras

- **Dos clientelas.** Detalle: paga al contado, viene poco. Mayoreo: tiendas de repuestos que compran a crédito; Luis las ve como clientes, no como competencia.
- **Marca mayorista aparte.** Vende al por mayor como **LCDC Autopartes**: mismo RNC, misma razón social, mismo inventario y mismo SAP; solo cambia el nombre en la factura impresa (como Jumbo y Nacional del grupo CCN). Que el cliente de la tienda no relacione las dos marcas.
- **El dolor.** Los 8 vendedores andan en la calle manejando y no contestan. Los dueños de las tiendas piden de noche (9 p.m., a veces 3 a.m.) por WhatsApp o grupos, cuando ya no hay flota. Se pierden ventas. Los vendedores no pasan la información de lo que les piden y no hay.
- **Cómo pide el mayorista.** Sabe lo que quiere. Muchas veces pide por código ("del número tal, ponme tanto"); otras por vehículo y pieza ("la banda de freno del Lancer 2005"). Repite compras.
- **Lo que quiere Luis (23 oct):** "que el cliente pueda entrar como a Amazon": ver sus órdenes, pagar, ver cuánto debe y su límite, recibir la factura y la nota de crédito al correo al momento, y el estado de cuenta todos los meses sin que nadie lo imprima.
- **Fuerte:** Hyundai, Mitsubishi y Kia. Toyota y Honda casi no. Trae piezas de Ford también, pero los vendedores dicen "aquí no hay Ford" sin mirar.
- **Inventario poco confiable.** Han sacrificado proceso por rapidez: piezas con código nuevo cuando cambia el proveedor, el sistema dice que hay y no aparece, cajas mal etiquetadas. Luis quiere un inventario "como el de una farmacia".
- **Devoluciones** frecuentes por variaciones del vehículo: se recibe la pieza, nota de crédito, se factura la correcta y se cuadra la diferencia. Si no tienen la correcta, devuelven el dinero.
- **SAP Business One 9.3 PL04** con licencia perpetua; partner Advisory Group (~17 % anual). Fuera de mantenimiento desde 2020. Luis dice que SAP es estable pero "trancado" y antiguo; se saldría de SAP si encontrara algo que automatice todo.
- **Infraestructura.** Servidor físico de 10 años y uno de respaldo. Según Orison (18 nov), Luis está migrando sus servicios a la nube con el proveedor que lo ayudó la primera vez.

---

## 3. Alcance del MVP

Lo definido el 18 nov: aplicación **web y móvil tipo Amazon** para los mayoristas, **backoffice** para el Colt, **pedidos por WhatsApp** (Ora) como canal adicional e **integración con SAP**. La IA queda en segundo plano en esta fase: el núcleo es catálogo, carrito, pedido, cuenta y despacho. La app de vendedores es fase 2.

La plataforma debe ser **genérica**: la misma base sirve para Boca Marina (mariscos) y otros distribuidores (Tony Rodamientos). Lo único que cambia por industria es la capa de entrada al catálogo (en repuestos: buscar por vehículo o por código).

### 3.1 App del mayorista (web + móvil)

**1. Registro y acceso**
- Solo clientes mayoristas registrados.
- Número o correo desconocido: pide el RNC, valida con un código (WhatsApp o SMS) y queda pendiente de alta interna.
- Varias personas por tienda (dueño, encargado de compras).
- Durante el piloto, solo las tiendas en lista blanca.

**2. Catálogo y búsqueda**
- Catálogo desde SAP.
- Búsqueda por código interno, por referencia de fábrica (Hyundai, Mitsubishi, coreanos) y por descripción.
- Búsqueda por vehículo: marca, modelo, año y motor.
- Una pieza muestra sus alternativas (original y reemplazos de distintas marcas) con su precio.
- Existencia (disponible / pocas / sin existencia) y almacén.
- Precio según la lista del tipo de cliente; los precios solo se ven con sesión iniciada.

**3. Carrito y pedido**
- Carrito, pedido y confirmación.
- Pedido rápido por código y cantidad (pegar o escribir varias líneas).
- Repetir un pedido anterior y "tus compras frecuentes".
- Sugerencias de piezas relacionadas (junta de válvula → sellos y bujías).
- Pieza sin existencia: se acepta la línea como **"por confirmar"**.
- Aviso de crédito: si el pedido pasa del límite, queda "en espera de aprobación".
- Seguimiento: recibido → aprobado → en preparación → despachado → entregado.

**4. Mi cuenta**
- Límite de crédito, saldo y disponible.
- Estado de cuenta, facturas (PDF), notas de crédito, historial de órdenes.
- Aviso de bloqueo por facturas de más de 60 días.
- Factura y nota de crédito enviadas al correo al generarse; estado de cuenta mensual automático.

**5. Pagos**
- Botón de pago con Azul (tarjeta) para clientes sin crédito o para abonar.
- Registro de transferencia con foto del comprobante.

**6. Devoluciones**
- Solicitud desde la factura: pieza, motivo, foto.
- Seguimiento: recibida → en revisión → nota de crédito emitida o rechazada.

**7. Pedidos por WhatsApp (Ora)**
- El mismo flujo por chat, 24/7: consulta por código o por vehículo, precio, existencia, carrito y pedido.
- Mismo registro por RNC; el pedido cae igual en el backoffice y en SAP.

### 3.2 Backoffice del Colt

**8. Pedidos**
- Bandeja de pedidos entrantes por canal (web, app, WhatsApp) y hora.
- Filtros: fuera de horario, en espera de crédito, con líneas "por confirmar", que se llevan todo el stock.
- Aprobar o rechazar por crédito.
- Cambiar estado de despacho.
- Ver si ya entró a SAP y con qué número.

**9. Clientes**
- Solicitudes de registro por aprobar.
- Ficha del cliente: RNC, tipo y lista de precios, vendedor asignado, límite, bloqueo, usuarios de la tienda.
- Lista blanca del piloto.

**10. Devoluciones**
- Bandeja de solicitudes; aprobar, rechazar o pedir la pieza.

**11. Métricas**
- Ventas por hora y por día; pedidos por canal; pedidos fuera de horario.
- Top productos y clientes; clientes que dejaron de comprar.
- **Demanda no atendida:** lo que piden y no tienen o no venden, con frecuencia. Es lo que los vendedores no le reportan a Luis.

**12. Configuración**
- Interruptores de reglas (sección 4).
- Datos de la marca (LCDC Autopartes), horarios y avisos.

### 3.3 Integración con SAP (no se ve, pero es "la magia")

- **Lee de SAP:** catálogo, referencias, precios por lista, existencias por almacén, clientes, límite y saldo, facturas, notas de crédito, estado de cuenta.
- **Escribe en SAP:** el pedido como orden de venta, igual que uno de vendedor, con el vendedor asignado al cliente (así SAP calcula la comisión como hoy).
- **Crédito:** respeta el campo de usuario de aprobación y el bloqueo de 60 días que ya maneja SAP.
- **Cola de pedidos:** si SAP no responde, el pedido se guarda, el cliente recibe "recibido" y entra cuando SAP vuelve.
- **SAP 9.3 sin Service Layer:** lectura por SQL Server y escritura por DI API desde un servicio puente en su red; preparado para cambiar a Service Layer si actualizan a 10.0.
- **Para la demo:** datos de ejemplo con la misma forma de SAP (sin conexión real).

### 3.4 Fuera del MVP (fase 2 o propuestas aparte)

- App de vendedores sin internet: rutas, visitas, geolocalización, alertas de clientes con atraso.
- IA avanzada: recomendaciones, campañas (por ejemplo, Semana Santa: aceite, filtro, banda), búsqueda externa de piezas.
- Facturación electrónica integrada en SAP (hoy usan un proveedor externo).
- Actualizar SAP o migrar a Odoo (CRM + ERP).
- Venta al detalle con precios públicos.
- Calidad de inventario (escáner, verificación en entrega).

---

## 4. Interruptores de reglas (donde Luis y Francis no coinciden)

Cada regla en la que discrepan, o que todavía no está decidida, es un interruptor en Configuración. Por defecto, lo que dijo Luis (el dueño).

| Regla | Opciones | Por defecto | Luis | Francis |
|---|---|---|---|---|
| Listas de precios | Una para todos / por tipo de cliente | Por tipo de cliente | Varias por tipo | Una para todos |
| Pedido que se lleva todas las unidades de una pieza | Vender todo / requiere aprobación del gerente | Requiere aprobación | Decide el gerente | Se le vende todo |
| Pasarelas de pago | Azul · CardNet (cada una on/off) | Azul on, CardNet off | Azul | Azul y CardNet |
| Comisión | Vendedor asignado al cliente / vendedor de planta | Vendedor asignado | Se mantiene, % sobre facturas pagadas | "La cobra el vendedor de planta" |
| Precios visibles | Solo registrados / público | Solo registrados | Registrados | Registrados |
| Piezas sin existencia | Aceptar "por confirmar" / no permitir | Aceptar | Sí | Sí |
| Límite de crédito | Pedido en espera de aprobación / bloquear | En espera | Sí | Sí |
| Bloqueo por atraso | On/off + días (60) | On, 60 días | Sí | Sí |
| Alta de clientes | Automática con RNC y código / requiere aprobación interna | Requiere aprobación | — | — (Orison: "alguien tiene que dar el alta") |
| Despacho de varios almacenes | Consolidado en la Duarte / transferencia entre almacenes | Consolidado | Sí | Sí, con la otra opción |
| Canales | Web · App · WhatsApp (cada uno on/off) | Todos on | — | — |
| Modo piloto | Solo lista blanca / todos | Solo lista blanca | — | — |
| Sugerencias y "compras frecuentes" | On/off | On | — | — |

---

## 5. Datos de los cuestionarios

| Dato | Luis | Francis | Para el MVP |
|---|---|---|---|
| Tiendas del piloto | Rap, Santiago, Norteño, KyP | Rap, H y P, Santiago, Norteños | Rap, Santiago, Norteños + confirmar KyP o H y P |
| Arranque del piloto | Enero 2027 | 1 dic 2026 | Enero 2027 |
| Clientes mayoristas | 300 | 763 | Confirmar (¿activos vs. total?) |
| Pedidos por semana | 3,000 | 900 | Confirmar; ningún caso es problema de capacidad |
| Plazo de crédito | 30 días | 30 días | 30 días |
| Vendedores en la calle | 8 | 8 | 8 (fase 2) |
| Comisión | % del subtotal sin impuestos, menos descuentos, de facturas pagadas | 4 % antes de ITBIS | La calcula SAP |
| Nombre mayorista | LCDC Autopartes | Por confirmar | LCDC Autopartes |
| Versión de SAP | 9.3 PL4 | La tiene Luis | 9.3 PL04 |
| Referencias de fábrica / código interno | En SAP | En SAP | Leer de SAP |
| Contacto en Advisory Group | Falta | Falta | Pendiente |
| Comentario final | Evalúan opciones de varios proveedores | No | Competencia |

---

## 6. Propuesta económica — base para las dos opciones

### Lo que se decidió el 18 nov

- El cliente paga **directo** la nube, la IA (su propia cuenta y API) y Meta (WhatsApp). Ampirics no revende esos costos.
- Ampirics cobra **desarrollo + implementación** (una vez) y una **mensualidad de soporte**.
- Implementación **alrededor de $4,000** (bajada desde $7,000) para asegurar la entrada. Mensualidad baja (~$100 si es en su infraestructura).
- **Dos propuestas.** Opciones que se hablaron: en su nube / en la nube de Ampirics; por usuario / fija; base / premium.
- Plazo de **8 semanas** a pesar de que se puede en 4 (Elizabeth: siempre con holgura).
- Licencias de tiendas de apps: Apple $99 al año y Google Play $25 una vez (≈ $124 el primer año). Al inicio se publica con la cuenta de Cristian y luego se migra a la del Colt.

### Costos que paga el Colt directo (para mostrar en la propuesta)

| Concepto | Estimado |
|---|---|
| Servidor (VPS 4–8 GB: DigitalOcean, Vultr) | $30 – $48 al mes |
| Base de datos (si es administrada) | $0 – $15 al mes |
| IA (pedido por chat con modelos baratos) | Menos de 1 centavo por pedido; ~$5 en el piloto, $40–120 al mes a volumen completo |
| WhatsApp (Meta) | Por mensaje; utilidad ≈ $0.0113 en el resto de América Latina (verificar si ya cobran las respuestas de servicio) |
| Azul | Comisión por transacción (pedir oferta) |
| Apple + Google Play | ≈ $124 el primer año |

### Referencias del mercado

- Portales B2B listos: B2B Wave desde ~$350–500 al mes; Orderchamp desde €249 al mes; Momentum B2B ~$20 por usuario al mes; apps mayoristas de Shopify desde $15–65 al mes (sin integración con SAP).
- Plataformas B2B para SAP B1 (Sana Commerce, conectores de Shopify): sin precio público; suscripción + implementación, y en general piden Service Layer (SAP 10.0).
- Desarrollador senior en RD: $38–48 la hora.

### Las dos opciones (para validar con Elizabeth y Roylin)

**Opción A · En su infraestructura (base).** Instalamos la plataforma en su nube o servidor; ellos pagan nube, IA y Meta.
- Implementación: **$4,000** (MVP + integración con SAP + piloto + capacitación).
- Soporte: **$150 al mes** (4 horas de ajustes, monitoreo, actualizaciones).
- Plazo: 8 semanas.

**Opción B · Gestionada por Ampirics (premium).** Nosotros operamos la plataforma (despliegue, respaldos, monitoreo 24/7, actualizaciones); el cliente sigue pagando nube, IA y Meta directo a su nombre.
- Implementación: **$3,500**.
- Suscripción: **$350 al mes** con 8 horas de ajustes, o variante por usuario: $X por tienda activa al mes (por definir).
- Plazo: 8 semanas.

Opcional en ambas: app de vendedores (fase 2) con precio por vendedor.

---

## 7. Preguntas abiertas

1. ¿Clientes y pedidos reales? (300/3,000 vs 763/900)
2. ¿Una lista de precios o varias por tipo?
3. ¿La cuarta tienda es KyP o H y P?
4. ¿Qué es exactamente "el vendedor de planta cobra la comisión"?
5. ¿Con quién está migrando Luis a la nube, y en qué nube (Azure, AWS)?
6. Contacto en Advisory Group y si permiten integración (DI API o SQL de solo lectura).
7. ¿El Colt ya tiene cuenta de WhatsApp Business API y de Meta Business verificada?
8. ¿La cotización de la competencia? (Orison)
