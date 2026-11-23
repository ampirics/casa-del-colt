# Guion del WhatsApp simulado

Para la presentación al Colt. El bot no tiene IA: responde a opciones y botones, así que cada paso de este guion da siempre la misma respuesta. Recorrido y comprobado el 23 de noviembre de 2026 en `http://localhost:4130/whatsapp`.

## Antes de empezar

1. Levantar todo con `docker compose up -d` desde `b2b/`.
2. Abrir `http://localhost:4130/consola/control` y pulsar **Reiniciar datos**. Sin esto, los números de pedido y el crédito no coinciden con los de abajo.
3. Abrir `http://localhost:4130/whatsapp`. Arriba, en «Chatea como», dejar **Repuestos Rap**.

No hay que escribir nada a mano: todo se hace tocando botones. Lo único que se escribe es el saludo, y tiene su botón.

## Escena 1 · Pedido por código (Repuestos Rap)

| Paso | Qué se toca | Qué responde el bot |
|---|---|---|
| 1 | Botón **Hola** sobre el campo de texto y Enviar | «¿Qué necesitas?» con el botón **Ver menú** |
| 2 | **Ver menú** → **Consultar pieza por código** → **Enviar** | «Escribe el código o la referencia de fábrica de la pieza.» con tres códigos de ejemplo |
| 3 | **LC201115** | «¿Cuántas unidades de Amortiguador Delantero (LH/RH)?» con cantidades |
| 4 | **12** sobre el campo de texto y Enviar | Tarjeta de la pieza: KAYABA, RD$ 2,979, «Disponible · 42», «12 × KAYABA = RD$ 35,748» |
| 5 | **Agregar 12 × KAYABA** | «Agregado. Tu pedido tiene 1 línea · RD$ 35,748.00 + ITBIS.» |
| 6 | **Ver resumen** | Subtotal 35,748.00 · ITBIS 6,434.64 · Total RD$ 42,182.64 y el aviso: «después de este pedido te quedan RD$ 40,217.36 disponibles de RD$ 350,000» |
| 7 | **Confirmar pedido** | «Pedido P-26-10874 recibido · RD$ 42,182.64. Está aprobado y ya entró a SAP. Sale de la Duarte en horario de oficina.» |

**Qué señalar en la pantalla:** a la derecha, en «Lo que pasa por detrás», aparecen en vivo el pedido creado, la orden de venta 58198 en SAP, el mensaje de WhatsApp al cliente y el correo «Pedido recibido». Es el mismo pedido que se vería en el backoffice.

**Qué decir:** el mayorista pidió a las 11:41 de la noche, sin llamar a nadie, y el pedido ya está en SAP.

## Escena 2 · Tienda bloqueada (Repuestos y Accesorios Santiago)

Cambiar «Chatea como» a **Repuestos y Accesorios Santiago** y repetir los pasos 1 a 7 con cualquier pieza. Al confirmar, el bot responde: «No pudimos crear el pedido: tu cuenta está bloqueada por facturas de más de 60 días.», con los botones **Pagar ahora** y **Ver menú**.

Esta escena no se recorrió en la prueba del 23 de noviembre: el texto sale del código del simulador. Probarla una vez antes de presentar.

## Escena 3 · SAP caído (opcional)

En `http://localhost:4130/consola/control`, pulsar **Simular caída de SAP** y repetir la escena 1. Al confirmar, el bot dice: «SAP no responde ahora mismo: tu pedido quedó guardado y entra solo en cuanto vuelva. No tienes que hacer nada.» Luego **Restaurar SAP** y mostrar en la cola cómo entra el pedido.

Tampoco se recorrió el 23 de noviembre; probarla antes.

## Si algo sale distinto

- Si el bot dice «Soy un bot sin IA: solo entiendo mis opciones», se escribió algo fuera de un paso. Tocar **Ver menú** y seguir.
- Si el número de pedido o el crédito no coinciden, faltó **Reiniciar datos**.
