#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/trustme}"
cd "$APP_DIR"

if [[ ! -f .env.production ]]; then
  echo "Missing $APP_DIR/.env.production. Copy .env.production.example and configure it first." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose plugin is required. Install Docker Engine and Compose plugin first." >&2
  exit 1
fi

docker compose pull
docker compose up -d --remove-orphans
docker image prune -f

echo "Deployment command completed. Current container status:"
docker compose ps
