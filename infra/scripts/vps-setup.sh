#!/usr/bin/env bash
set -euo pipefail

# Ubuntu 24.04 LTS VPS Hardening & Bootstrap Script for Personal Tech Hub
# Run as root or with sudo: sudo bash infra/scripts/vps-setup.sh

echo "[1/4] Updating system packages..."
apt-get update -y && apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg ufw fail2ban openssl

echo "[2/4] Configuring UFW firewall (22/tcp, 80/tcp, 443/tcp)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "[3/4] Installing Docker Engine & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable docker
systemctl start docker

echo "[4/4] Preparing .env if not present..."
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s|APP_ENV=local|APP_ENV=production|g" .env
  sed -i "s|change_me_postgres_password|$(openssl rand -hex 20)|g" .env
  sed -i "s|change_me_redis_password|$(openssl rand -hex 20)|g" .env
  sed -i "s|change_me_minio_password|$(openssl rand -hex 20)|g" .env
  sed -i "s|change_me_grafana_password|$(openssl rand -hex 16)|g" .env
  sed -i "s|change_me_long_random_jwt_secret_at_least_32_chars|$(openssl rand -hex 32)|g" .env
  sed -i "s|change_me_32_byte_base64_encryption_key|$(openssl rand -base64 32)|g" .env
  echo "Generated .env with random secrets. Please edit DOMAIN, ACME_EMAIL, INITIAL_ADMIN_PASSWORD, and TELEGRAM_* before deploying."
fi

echo "VPS bootstrap complete."
