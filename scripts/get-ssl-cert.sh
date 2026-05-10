#!/usr/bin/env bash
# CallsPsy — Let's Encrypt (wrapper around ssl-certbot-webroot.sh)
# Run after DNS points DOMAIN → this server and nginx serves port 80.
#
# Usage:
#   bash scripts/get-ssl-cert.sh
#   bash scripts/get-ssl-cert.sh --email admin@callspsy.com
#   bash scripts/get-ssl-cert.sh --staging   # Let's Encrypt staging CA (dry-run)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ -f .env ]]; then set -a && source .env && set +a; fi

DOMAIN="${DOMAIN:-callspsy.com}"
EMAIL="${EMAIL:-admin@${DOMAIN}}"
STAGING=false

while [[ $# -gt 0 ]]; do
  case $1 in
    --email)   EMAIL="$2"; shift 2 ;;
    --domain)  DOMAIN="$2"; shift 2 ;;
    --staging) STAGING=true; shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  CallsPsy — SSL certificate"
echo "  Domain : ${DOMAIN}"
echo "  Email  : ${EMAIL}"
[[ "$STAGING" == true ]] && echo "  Mode   : STAGING (test CA)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if ! curl -sI "http://${DOMAIN}" 2>/dev/null | grep -q "HTTP"; then
  echo "⚠  Cannot reach http://${DOMAIN} — check DNS, nginx, and port 80." >&2
  read -r -p "Continue anyway? [y/N] " yn || true
  [[ "${yn,,}" != "y" ]] && exit 1
fi

export SSL_EMAIL="${EMAIL}"
export DOMAIN="${DOMAIN}"
[[ "$STAGING" == true ]] && export CERTBOT_STAGING=1

exec bash "${ROOT}/scripts/ssl-certbot-webroot.sh"
