#!/usr/bin/env bash
# ============================================================
#  CallsPsy — Get Let's Encrypt SSL Certificate
#
#  Run this ONCE after your domain DNS is pointing to the server
#  and nginx is running on port 80.
#
#  Usage:
#    sudo bash scripts/get-ssl-cert.sh
#    sudo bash scripts/get-ssl-cert.sh --email admin@callspsy.com
#    sudo bash scripts/get-ssl-cert.sh --staging  # dry-run test
# ============================================================
set -euo pipefail

DOMAIN="${DOMAIN:-callspsy.com}"
EMAIL="${EMAIL:-admin@callspsy.com}"
STAGING=false

while [[ $# -gt 0 ]]; do
  case $1 in
    --email)   EMAIL="$2"; shift 2 ;;
    --domain)  DOMAIN="$2"; shift 2 ;;
    --staging) STAGING=true; shift ;;
    *) echo "Unknown: $1"; exit 1 ;;
  esac
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  CallsPsy — SSL Certificate Setup"
echo "  Domain : ${DOMAIN}"
echo "  Email  : ${EMAIL}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Verify nginx is serving on port 80
if ! curl -sf "http://${DOMAIN}/.well-known/acme-challenge/test" 2>/dev/null | grep -q "404\|Not Found" 2>/dev/null; then
  if ! curl -sI "http://${DOMAIN}" 2>/dev/null | grep -q "HTTP"; then
    echo "⚠  Cannot reach http://${DOMAIN} — make sure:"
    echo "   1. DNS A record for ${DOMAIN} points to this server"
    echo "   2. docker compose up -d nginx is running"
    echo "   3. Port 80 is open in your firewall/security group"
    read -p "   Continue anyway? [y/N] " yn
    [[ "${yn,,}" != "y" ]] && exit 1
  fi
fi

STAGING_FLAG=""
[[ "$STAGING" == "true" ]] && STAGING_FLAG="--staging"

echo ""
echo "→ Requesting certificate from Let's Encrypt..."

docker compose run --rm certbot certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  --email "${EMAIL}" \
  --agree-tos \
  --no-eff-email \
  ${STAGING_FLAG} \
  -d "${DOMAIN}" \
  -d "www.${DOMAIN}"

echo ""
echo "→ Copying certs to nginx_ssl volume..."
docker compose run --rm certbot sh -c "
  cp /etc/letsencrypt/live/${DOMAIN}/fullchain.pem /etc/letsencrypt/fullchain.pem &&
  cp /etc/letsencrypt/live/${DOMAIN}/privkey.pem   /etc/letsencrypt/privkey.pem &&
  echo 'Certs copied OK'
"

echo ""
echo "→ Reloading nginx with SSL..."
docker compose exec nginx nginx -s reload 2>/dev/null || docker compose restart nginx

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✓ SSL Certificate issued!"
echo "  ✓ https://${DOMAIN} is now live"
echo ""
echo "  Cert auto-renews every 12h via the certbot container."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
