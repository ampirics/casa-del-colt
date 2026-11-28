#!/usr/bin/env bash
# Sube una versión del repositorio al servidor de pruebas y la levanta.
#   COLT_SSH=ampirics-vps b2b/despliegue/desplegar.sh [ref]
set -euo pipefail

SERVIDOR="${COLT_SSH:?Falta COLT_SSH, el alias SSH del servidor}"
REF="${1:-origin/main}"
DESTINO=/opt/colt-demo
RAIZ="$(git rev-parse --show-toplevel)"

echo "Subiendo $(git -C "$RAIZ" rev-parse --short "$REF") a $SERVIDOR:$DESTINO"
ssh "$SERVIDOR" "test -f $DESTINO/.env" || { echo "Falta $DESTINO/.env en el servidor (ver despliegue/README.md)"; exit 1; }
ssh "$SERVIDOR" "rm -rf $DESTINO/codigo.nuevo && mkdir -p $DESTINO/codigo.nuevo"
git -C "$RAIZ" archive "$REF" b2b frontend/assets/colt | ssh "$SERVIDOR" "tar -x -C $DESTINO/codigo.nuevo"
ssh "$SERVIDOR" "set -e; cd $DESTINO; rm -rf codigo.anterior; if [ -d codigo ]; then mv codigo codigo.anterior; fi; mv codigo.nuevo codigo; cd codigo/b2b; docker compose -p colt-demo --env-file $DESTINO/.env -f docker-compose.yml -f despliegue/docker-compose.servidor.yml up -d --build --remove-orphans; docker compose -p colt-demo ps --format '{{.Service}} {{.State}}'"
