#!/usr/bin/env bash
set -Eeuo pipefail

section() { printf '\n===== %s =====\n' "$1"; }

section "OS"
if [[ -r /etc/os-release ]]; then
  . /etc/os-release
  printf 'PRETTY_NAME=%s\n' "${PRETTY_NAME:-unknown}"
fi
printf 'KERNEL=%s\n' "$(uname -r)"
printf 'ARCH=%s\n' "$(uname -m)"
printf 'USER=%s\n' "$(id -un)"

section "RESOURCES"
printf 'CPU_CORES=%s\n' "$(nproc 2>/dev/null || echo unknown)"
free -h 2>/dev/null || true
df -h / 2>/dev/null || true

section "DOCKER"
docker --version 2>&1 || true
docker compose version 2>&1 || true
docker info --format 'DOCKER_MEMORY_BYTES={{.MemTotal}}' 2>/dev/null || true
docker ps --format 'CONTAINER={{.Names}} IMAGE={{.Image}} STATUS={{.Status}} PORTS={{.Ports}}' 2>/dev/null || true

section "NGINX"
nginx -v 2>&1 || true
systemctl is-active nginx 2>/dev/null || true
systemctl is-enabled nginx 2>/dev/null || true

section "LISTENING_PORTS"
ss -tulpn 2>/dev/null | awk 'NR == 1 || /:22[[:space:]]|:80[[:space:]]|:443[[:space:]]|:3000[[:space:]]/' || true

section "FIREWALL"
if command -v ufw >/dev/null 2>&1; then
  if sudo -n ufw status 2>/dev/null; then :; else ufw status 2>/dev/null || echo "UFW status unavailable without sudo"; fi
else
  echo "UFW not installed"
fi

section "PUBLIC_IPV4"
if command -v curl >/dev/null 2>&1; then
  curl -4 -fsS --max-time 5 https://api.ipify.org || echo "Could not detect public IPv4 automatically"
  printf '\n'
else
  echo "curl not installed"
fi

section "END"
echo "Read-only preflight complete. No packages, services, firewall rules, or files were changed."
