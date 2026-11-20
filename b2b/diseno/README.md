# Diseño

- Estilo elegido: propuesta 1, Pista.
- `lcdc-b2b.pen`: archivo de Pencil con todas las pantallas. Se abre con la app de pen.dev.
- `assets/`: las imágenes que usa el archivo. Tiene que quedar al lado del `.pen`.
- `prompt-pencil-final.md`: el prompt con el que se generan.
- `prompt-pencil-ajustes.md`: correcciones a la barra de pestañas, el botón del asistente y los espacios.
- Prefijos de los frames: MOV (app móvil), WEB (portal), BO (backoffice), SIM-SAP, SIM-WA y DEMO.

## Exportación

`export/` tiene las 92 pantallas para verlas sin abrir Pencil:

| Carpeta | Contenido |
|---|---|
| `export/png/` | Cada pantalla en PNG a 2x, en subcarpetas `movil` (34), `web` (17), `backoffice` (18), `sim-sap` (8), `sim-wa` (7) y `demo` (8) |
| `export/svg/` | Cada pantalla en SVG, con las mismas subcarpetas |
| `export/lcdc-b2b-pantallas.pdf` | Todas las pantallas en un PDF, una por página |
| `export/png/flujo-de-punta-a-punta.png` | La lámina del flujo completo de la demo |

Cada archivo lleva el código y el nombre de su pantalla: `MOV-11-carrito.png`, `BO-12-configuracion-de-reglas.svg`.

Si el diseño cambia en Pencil, hay que volver a exportar.
