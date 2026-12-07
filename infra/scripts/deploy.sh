#!/usr/bin/env bash
set -euo pipefail

# Idempotent production deployment script for Personal Tech Hub
if [ ! -f .env ]; then
  echo "ERROR: .env file not found. Run infra/scripts/vps-setup.sh first."
  exit 1
fi

echo "[1/3] Pulling latest repository changes..."
git pull --ff-only origin main

echo "[2/3] Building and starting production stack..."
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --remove-orphans

echo "[3/3] Verifying backend health..."
sleep 5
docker compose exec -T backend wget -qO- http://localhost:8080/healthz
echo ""
echo "Deployment complete."
