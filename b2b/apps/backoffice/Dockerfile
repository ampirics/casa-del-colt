FROM node:22-alpine AS dependencias
WORKDIR /app
COPY apps/backoffice/package.json apps/backoffice/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS compilacion
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY apps/backoffice/ ./
COPY paquetes/marca /fuentes/marca
COPY datos /fuentes/datos
COPY --from=catalogo productos.json /fuentes/catalogo/productos.json
ARG NEXT_PUBLIC_FUENTE=demo
ARG NEXT_PUBLIC_API_URL=http://localhost:4100
ARG NEXT_PUBLIC_FOTOS_URL=http://localhost:4180
ENV MARCA_DIR=/fuentes/marca \
    DATOS_DIR=/fuentes/datos \
    CATALOGO_JSON=/fuentes/catalogo/productos.json \
    NEXT_PUBLIC_FUENTE=$NEXT_PUBLIC_FUENTE \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_FOTOS_URL=$NEXT_PUBLIC_FOTOS_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=4120 \
    HOSTNAME=0.0.0.0
COPY --from=compilacion /app/.next/standalone ./
COPY --from=compilacion /app/.next/static ./.next/static
COPY --from=compilacion /app/public ./public
USER node
EXPOSE 4120
CMD ["node", "server.js"]
