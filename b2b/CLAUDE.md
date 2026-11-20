# CLAUDE.md: LCDC Autopartes B2B

Demo de la plataforma B2B para mayoristas de La Casa del Colt. Lee `README.md` y `docs/documento-360.md` primero.

Pregunta con quién hablas si no lo sabes. Cada quien cambia solo su carpeta:

- **Cristian:** `apps/movil`, `diseno`, `docs`, `README.md`, `CLAUDE.md`.
- **Roylin:** `apps/web`, `paquetes/marca`.
- **Yahinniel:** `apps/backoffice`, `apps/demo`.
- **Emmanuel:** `servicios`, `paquetes/contrato`, `datos`, `docker-compose.yml`.

Reglas:

- Español en la interfaz, en docs y en commits. Sin emojis.
- Diseño: estilo Pista, con los tokens e íconos de `paquetes/marca`. El diseño es una guía: las reglas de layout de `README.md` van primero, y un error del diseño se corrige en el código, no se copia.
- Precios, códigos y marcas salen del catálogo, nunca inventados.
- Sin IA real en la demo: el asistente y el bot de WhatsApp responden preguntas predefinidas.
- Nada de credenciales reales. `.env` no se sube.
- La forma de cada respuesta de la API es la de `paquetes/contrato/openapi.yaml`.
