#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/trustme}"
cd "$APP_DIR"

if [[ ! -d .git ]]; then
  echo "Expected a Git checkout at $APP_DIR." >&2
  exit 1
fi

if [[ ! -f .env.production ]]; then
  echo "Missing $APP_DIR/.env.production. Copy .env.production.example and configure it first." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose plugin is required. Install Docker Engine and Compose plugin first." >&2
  exit 1
fi

git pull --ff-only origin main
docker compose pull
docker compose up -d --remove-orphans

echo "Deployment command completed. Current container status:"
docker compose ps
