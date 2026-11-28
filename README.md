# La Casa del Colt

Todo lo que Ampirics construye para La Casa del Colt, un producto por carpeta.

| Carpeta | Qué es |
|---|---|
| `b2b/` | LCDC Autopartes: plataforma mayorista (app, portal web, panel de administración, WhatsApp e integración con SAP Business One). Empieza por `b2b/README.md` y `b2b/docs/documento-360.md`. |
| `frontend/assets/colt/` | Catálogo real del Colt (`productos.json`) y sus fotos. Lo leen la API, las tres apps web y la app móvil. |
| `docs/` | Documentos del cliente que no son de un solo producto: alcance y análisis de referencias. |

Cuando llegue la venta al detalle va en `b2c/`, al lado de `b2b/`, para reutilizar la marca, el catálogo y la conexión con SAP.

## Cómo se trabaja

- `main` tiene todo lo integrado. El trabajo del día va en ramas cortas con el producto delante, por ejemplo `b2b/pagos-azul`, y entra a `main` por pull request.
- Español en pantallas, documentos y commits.
- Nunca se suben `.env`, llaves, registros ni copias de bases de datos.
- Las cotizaciones y los documentos comerciales no viven en este repositorio.

## Levantar la demo del B2B

```bash
cd b2b
cp .env.example .env
docker compose up -d --build
```

Los puertos y las cuentas de prueba están en `b2b/README.md` y `b2b/servicios/README.md`.
