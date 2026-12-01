#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run as root: sudo bash scripts/enable-ip-tls.sh <public-ipv4> <email>" >&2
  exit 1
fi

if [[ "$#" -ne 2 ]]; then
  echo "Usage: sudo bash scripts/enable-ip-tls.sh <public-ipv4> <email>" >&2
  exit 1
fi

IP="$1"
EMAIL="$2"
APP_DIR="${APP_DIR:-/opt/trustme}"
WEBROOT="/var/www/certbot"
NGINX_CONF="/etc/nginx/sites-available/trustme"
TEMPLATE="$APP_DIR/deploy/nginx/trustme-ip-tls.conf.template"

python3 - "$IP" <<'PY'
import ipaddress
import sys

try:
    address = ipaddress.ip_address(sys.argv[1])
except ValueError:
    raise SystemExit("Invalid IP address.")
if address.version != 4 or not address.is_global:
    raise SystemExit("A globally routable public IPv4 address is required.")
PY

if [[ ! -f "$APP_DIR/.env.production" ]]; then
  echo "Missing $APP_DIR/.env.production." >&2
  exit 1
fi

if ! grep -Eq '^SUPABASE_URL=.+$' "$APP_DIR/.env.production" ||
   ! grep -Eq '^SUPABASE_PUBLISHABLE_KEY=.+$' "$APP_DIR/.env.production"; then
  echo "Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY before enabling owner login." >&2
  exit 1
fi

if ! command -v certbot >/dev/null 2>&1; then
  echo "Certbot 5.4.0+ is required. Install the current Certbot snap first." >&2
  exit 1
fi

VERSION="$(certbot --version 2>&1 | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | head -n 1 || true)"
if [[ -z "$VERSION" ]] || [[ "$(printf '%s\n' "5.4.0" "$VERSION" | sort -V | head -n 1)" != "5.4.0" ]]; then
  echo "Certbot 5.4.0 or newer is required for IP-address certificates. Found: ${VERSION:-unknown}" >&2
  exit 1
fi

if ! command -v nginx >/dev/null 2>&1 || ! systemctl is-active --quiet nginx; then
  echo "Nginx must be installed, configured, and running first." >&2
  exit 1
fi

if [[ ! -f "$TEMPLATE" ]]; then
  echo "Missing Nginx TLS template: $TEMPLATE" >&2
  exit 1
fi

mkdir -p "$WEBROOT/.well-known/acme-challenge"
chmod 755 "$WEBROOT" "$WEBROOT/.well-known" "$WEBROOT/.well-known/acme-challenge"

# Confirm that the current HTTP-only Nginx site serves the ACME webroot.
PROBE="trustme-preflight-$(date +%s)"
printf 'trustme-acme-ok' > "$WEBROOT/.well-known/acme-challenge/$PROBE"
SERVED="$(curl -fsS --max-time 5 -H "Host: $IP" "http://127.0.0.1/.well-known/acme-challenge/$PROBE" || true)"
rm -f "$WEBROOT/.well-known/acme-challenge/$PROBE"
if [[ "$SERVED" != "trustme-acme-ok" ]]; then
  echo "Nginx is not serving $WEBROOT/.well-known/acme-challenge/ on HTTP port 80." >&2
  echo "Install deploy/nginx/trustme.conf, add the ACME webroot location, and reload Nginx first." >&2
  exit 1
fi

CERT_ARGS=(certonly --non-interactive --agree-tos --email "$EMAIL"
  --preferred-profile shortlived --webroot --webroot-path "$WEBROOT"
  --ip-address "$IP" --cert-name "$IP")

echo "Testing Let's Encrypt IP validation against staging..."
certbot "${CERT_ARGS[@]}" --dry-run

echo "Requesting the trusted short-lived IP certificate..."
certbot "${CERT_ARGS[@]}"

CERT_DIR="/etc/letsencrypt/live/$IP"
if [[ ! -s "$CERT_DIR/fullchain.pem" || ! -s "$CERT_DIR/privkey.pem" ]]; then
  echo "Certificate files were not created at $CERT_DIR." >&2
  exit 1
fi

# Certbot runs executable deploy hooks after successful renewals.
install -d -m 755 /etc/letsencrypt/renewal-hooks/deploy
cat > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx <<'HOOK'
#!/bin/sh
/usr/bin/systemctl reload nginx
HOOK
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx

# Enable the timer provided by the Certbot package.
if systemctl list-unit-files --type=timer | grep -q '^snap\.certbot\.renew\.timer'; then
  systemctl enable --now snap.certbot.renew.timer
elif systemctl list-unit-files --type=timer | grep -q '^certbot\.timer'; then
  systemctl enable --now certbot.timer
else
  echo "No Certbot renewal timer was found. Configure automatic renewal before exposing admin." >&2
  exit 1
fi

echo "Testing automatic renewal..."
certbot renew --dry-run

# Set the public canonical URL without touching any other environment values.
if grep -q '^SITE_URL=' "$APP_DIR/.env.production"; then
  sed -i "s|^SITE_URL=.*|SITE_URL=https://$IP|" "$APP_DIR/.env.production"
else
  printf '\nSITE_URL=https://%s\n' "$IP" >> "$APP_DIR/.env.production"
fi

TMP_CONF="$(mktemp)"
BACKUP_CONF=""
if [[ -f "$NGINX_CONF" ]]; then
  BACKUP_CONF="$NGINX_CONF.bak.$(date +%Y%m%d%H%M%S)"
  cp "$NGINX_CONF" "$BACKUP_CONF"
fi

sed "s/__VPS_IPV4__/$IP/g" "$TEMPLATE" > "$TMP_CONF"
install -m 644 "$TMP_CONF" "$NGINX_CONF"
rm -f "$TMP_CONF"

if ! nginx -t; then
  if [[ -n "$BACKUP_CONF" ]]; then
    cp "$BACKUP_CONF" "$NGINX_CONF"
  fi
  echo "Nginx validation failed. Previous configuration was restored." >&2
  exit 1
fi

systemctl reload nginx
cd "$APP_DIR"
docker compose up -d

echo "Checking HTTPS health endpoint..."
curl -fsS --max-time 15 "https://$IP/api/health"
printf '\n'
echo "HTTPS enabled for https://$IP"
echo "Certificate profile: shortlived (about 6 days). Certbot automatic renewal is enabled."
echo "Monitor: systemctl list-timers --all | grep -i certbot"
