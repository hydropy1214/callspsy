#!/usr/bin/env bash
# Obtain or renew Let's Encrypt certificates while nginx serves the ACME webroot.
# Prerequisites:
#   - DNS A/AAAA for DOMAIN (and www) → this server
#   - Ports 80/443 open to the internet
#   - nginx stack running (HTTP serves /.well-known/acme-challenge/)
#
# Copies certs to volume paths nginx expects: fullchain.pem + privkey.pem at volume root
# (same Docker volume is mounted as /etc/nginx/ssl in nginx and /etc/letsencrypt in certbot).
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE="${ENV_FILE:-.env}"
if [[ -f "$ENV_FILE" ]]; then
  # shellcheck disable=SC1090
  set -a && source "$ENV_FILE" && set +a
fi

DOMAIN="${DOMAIN:-callspsy.com}"
EMAIL="${SSL_EMAIL:-admin@${DOMAIN}}"

STAGING_FLAG=()
if [[ "${CERTBOT_STAGING:-}" == "1" || "${CERTBOT_STAGING:-}" == "true" ]]; then
  STAGING_FLAG=(--staging)
fi

echo "Domain: $DOMAIN (Let's Encrypt email: $EMAIL)"

docker compose up -d nginx

docker compose run --rm --entrypoint certbot certbot certonly \
  "${STAGING_FLAG[@]}" \
  --webroot -w /var/www/certbot \
  --email "$EMAIL" \
  --agree-tos \
  --non-interactive \
  --no-eff-email \
  --expand \
  -d "$DOMAIN" \
  -d "www.${DOMAIN}"

docker compose run --rm --entrypoint sh certbot -c "
  cp -f /etc/letsencrypt/live/${DOMAIN}/fullchain.pem /etc/letsencrypt/fullchain.pem
  cp -f /etc/letsencrypt/live/${DOMAIN}/privkey.pem   /etc/letsencrypt/privkey.pem
  echo 'Copied live certs to volume root for nginx (/etc/nginx/ssl/*.pem).'
"

docker compose restart nginx
echo "Done. Open https://${DOMAIN}"
