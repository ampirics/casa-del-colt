# Ambiente de prueba en servidor

La misma demo de `docker compose`, publicada con HTTPS y con una entrada con usuario y clave. SAP, Azul y el correo siguen siendo los simulados.

## Direcciones

Con `DOMINIO=colt.demo.ampirics.com`:

| Dirección | Qué es |
|---|---|
| `portal.DOMINIO` | Portal web del mayorista |
| `panel.DOMINIO` | Panel de administración |
| `consola.DOMINIO` | Consola de la demo, WhatsApp simulado y guion |
| `sap.DOMINIO` | SAP simulado |
| `azul.DOMINIO` | Página de pago simulada |
| `correo.DOMINIO` | Correo simulado |

La API no tiene dirección propia: cada sitio la sirve en `/v1` y las fotos en `/fotos`, para que el pase de entrada valga también para ellas.

## Entrada

Todo pasa por `/_entrar`, que pide usuario y clave una vez y deja un pase de 30 días válido para todos los nombres. El usuario, la clave y el pase se generan en el servidor y no se guardan en el repositorio.

## Primera vez en el servidor

1. Un registro DNS tipo A por cada nombre de la tabla, apuntando al servidor.
2. `/opt/colt-demo/.env` con permisos 600:

   ```
   DOMINIO=colt.demo.ampirics.com
   POSTGRES_PASSWORD=<aleatorio>
   SECRETO_SESION=<aleatorio>
   AZUL_SECRETO=<aleatorio>
   ```

3. Los bloques de `Caddyfile.colt` al final del Caddyfile del servidor, con `DOMINIO`, `USUARIO`, `HASH` (de `caddy hash-password`) y `PASE` reemplazados. Validar y recargar Caddy, sin reiniciarlo.

## Desplegar

```bash
COLT_SSH=ampirics-vps b2b/despliegue/desplegar.sh origin/main
```

Sube el código de esa versión, construye las imágenes en el servidor y levanta el proyecto `colt-demo`. La versión anterior queda en `/opt/colt-demo/codigo.anterior`.

## Volver a los datos del principio

Desde la consola, con «Reiniciar» en el guion.
