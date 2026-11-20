# Diseño

- Estilo elegido: propuesta 1, Pista.
- `lcdc-b2b.pen`: archivo de Pencil con todas las pantallas. Se abre con la app de pen.dev.
- `assets/`: las imágenes que usa el archivo. Tiene que quedar al lado del `.pen`.
- `prompt-pencil-final.md`: el prompt con el que se generan.
- `prompt-pencil-ajustes.md`: correcciones a la barra de pestañas, el botón del asistente y los espacios.
- Prefijos de los frames: MOV (app móvil), WEB (portal), BO (backoffice), SIM-SAP, SIM-WA y DEMO.

## Exportación final

Pendiente: se exporta todo a `diseno/export/` para que la app completa quede documentada sin abrir Pencil:

| Carpeta | Contenido |
|---|---|
| `export/png/` | Cada pantalla en PNG a 2x, en subcarpetas `movil`, `web`, `backoffice`, `sim-sap`, `sim-wa` y `demo` |
| `export/svg/` | Cada pantalla en SVG, con las mismas subcarpetas |
| `export/lcdc-b2b-pantallas.pdf` | Todas las pantallas en un PDF, una por página, en el orden de las secciones |

Cada archivo lleva el nombre de su frame: `MOV-08-carrito.png`, `BO-12-configuracion.svg`.
