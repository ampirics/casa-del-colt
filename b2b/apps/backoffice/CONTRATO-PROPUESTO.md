# Propuesta de contrato para el backoffice

Lo que el backoffice usa hoy con datos de demo locales y el contrato (`paquetes/contrato/openapi.yaml`) todavía no define. Las formas exactas están en `src/lib/mayoreo.ts`. Se propone a Emmanuel por PR, con aviso a los cuatro.

## Cambios a esquemas que ya existen

| Esquema | Agregar | Por qué |
|---|---|---|
| `Pedido` (respuestas de `/v1/bo/*`) | `tienda_id`, `motivo_espera` (`sobre_limite`, `todo_el_stock`, `pago_previo`), `borrador_sap`, `intentos_sap`, `error_sap`, `nota_interna`, `motivo_rechazo` | Saber por qué espera, el borrador de SAP, los reintentos y el error que muestra la bitácora |
| `Regla` | `por_defecto`, `grupo` (`venta`, `pagos`, `canales`, `piloto`), `etiquetas` (texto de cada opción) | Cada regla muestra su valor por defecto y se agrupa en pestañas |
| `PUT /v1/bo/reglas/{clave}` | `dias` en el cuerpo | El bloqueo por atraso cambia sus días |
| `Devolucion.estado` | `cambio_enviado` | "Aceptar · cambio de pieza" no emite nota de crédito |
| `/v1/bo/demanda-no-atendida` | `motivo`, `marca`, `codigo`, `tiendas_nombres`, `ultima`, `antes`, `unidades` | Motivo, tendencia y venta perdida estimada |
| `PiezaDetalle.almacenes` | `comprometido` | Columna de BO-08 |

## Endpoints nuevos

| Método y ruta | Respuesta | Pantalla |
|---|---|---|
| `GET /v1/bo/pedidos/{id}` | `PedidoBO` | BO-03 |
| `PUT /v1/bo/pedidos/{id}/nota` `{nota}` | `PedidoBO` | BO-03 |
| `POST /v1/bo/pedidos/{id}/aprobar-parcial` `{quitar: [codigo]}` | `PedidoBO` | BO-04 |
| `POST /v1/bo/pedidos/{id}/reintentar` | `PedidoBO` | BO-14 |
| `POST /v1/bo/pedidos/{id}/corregir` `{quitar: codigo}` | `PedidoBO` | BO-14 |
| `GET /v1/bo/clientes`, `GET /v1/bo/clientes/{id}` | `Cliente[]`, `Cliente` (con facturas y usuarios) | BO-05, BO-07 |
| `POST /v1/bo/clientes`, `PATCH /v1/bo/clientes/{id}` | `Cliente` | BO-05, BO-07 |
| `GET /v1/bo/solicitudes` | `Solicitud[]` | BO-06 |
| `POST /v1/bo/solicitudes/{id}/aprobar` `{tipo, lista, vendedor, limite, lista_blanca}` | `Cliente` | BO-06 |
| `POST /v1/bo/solicitudes/{id}/rechazar` `{motivo}` | `Solicitud` | BO-06 |
| `GET /v1/bo/devoluciones` | `DevolucionBO[]` | BO-09 |
| `POST /v1/bo/devoluciones/{id}/decision` `{decision: nota, cambio, rechazar o fotos, motivo}` | `DevolucionBO` | BO-09 |
| `GET /v1/bo/pagos?estado=por_validar` | `PagoBO[]` | BO-22 |
| `POST /v1/bo/pagos/{id}/validar`, `POST /v1/bo/pagos/{id}/rechazar` `{motivo}` | `PagoBO` | BO-22 |
| `GET /v1/bo/usuarios`, `POST /v1/bo/usuarios`, `PATCH /v1/bo/usuarios/{id}` | `UsuarioBO` | BO-13 |
| `GET /v1/bo/bitacora` | `{eventos: EventoSAP[], registro: LineaRegistro[], sap: {estado, respuesta_s}}` | BO-14 |
| `POST /v1/bo/cola/reintentar` | igual que `GET /v1/bo/bitacora` | BO-14 |
| `GET /v1/bo/reportes?periodo=mes o trimestre` | top productos, top clientes, pedidos por hora, clientes inactivos | BO-11 |
| `GET /v1/bo/auditoria` | `{fecha, usuario, texto}[]` | BO-12 |
| `GET /v1/bo/config/transferencias`, `PUT` igual | `ConfigTransferencias` | BO-21 |
| `GET /v1/bo/config/mapa`, `PUT` igual | `{api_key}` | Configuración, pestaña Mapa; hoy la clave se guarda en el navegador |
| `GET /v1/bo/vendedores/posiciones` | `{codigo, lat, lon, hora, visita}[]` | Vendedores, «Dónde están»; hoy son posiciones de ejemplo |

El dashboard (`GET /v1/bo/dashboard`) se puede quedar como está si además se agregan `anoche` (pedidos de 7:00 p.m. a 7:00 a.m.), `variacion` contra el mismo día de la semana pasada y `tiendas` (pedidos de la semana por tienda del piloto); hoy el backoffice los calcula de los pedidos.
