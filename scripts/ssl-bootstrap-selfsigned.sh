#!/usr/bin/env bash
# Populate the compose-managed nginx_ssl Docker volume with a temporary self-signed
# certificate so nginx can start before Let's Encrypt certificates exist.
# Replace with real certs: scripts/ssl-certbot-webroot.sh
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT="${COMPOSE_PROJECT_NAME:-$(basename "$(pwd)")}"
VOL="${PROJECT}_nginx_ssl"

if [[ -f .env ]]; then set -a && source .env && set +a; fi
CN="${DOMAIN:-callspsy.com}"

if ! docker volume inspect "$VOL" >/dev/null 2>&1; then
  echo "Creating Docker volume $VOL"
  docker volume create "$VOL" >/dev/null
fi

docker run --rm \
  -v "${VOL}:/ssl:rw" \
  -e "CN=${CN}" \
  alpine:3.19 \
  sh -ec '
    if [ -s /ssl/fullchain.pem ] && [ -s /ssl/privkey.pem ]; then
      echo "SSL volume already has fullchain.pem + privkey.pem — skipping."
      exit 0
    fi
    apk add --no-cache openssl >/dev/null
    openssl req -x509 -nodes -days 90 -newkey rsa:2048 \
      -keyout /ssl/privkey.pem \
      -out /ssl/fullchain.pem \
      -subj "/CN=${CN}/O=CallsPsy SelfSigned/C=US"
    echo "Self-signed certificate written to Docker volume."
  '
