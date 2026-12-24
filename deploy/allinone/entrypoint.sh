#!/usr/bin/env bash
set -euo pipefail

DATA_DIR="${DATA_DIR:-/data}"
PUBLIC_PORT="${PORT:-8080}"

mkdir -p "$DATA_DIR/postgres" "$DATA_DIR/redis" "$DATA_DIR/minio" /tmp/pgsock
chmod 700 "$DATA_DIR/postgres"

INTERNAL_ENV_FILE="$DATA_DIR/.internal_env"
if [ ! -f "$INTERNAL_ENV_FILE" ]; then
  cat > "$INTERNAL_ENV_FILE" <<EOF
INTERNAL_PG_PASS=$(openssl rand -hex 24)
INTERNAL_REDIS_PASS=$(openssl rand -hex 24)
INTERNAL_MINIO_PASS=$(openssl rand -hex 24)
INTERNAL_ENC_KEY=$(openssl rand -base64 32)
INTERNAL_SHARED_SEC=$(openssl rand -hex 32)
EOF
  chmod 600 "$INTERNAL_ENV_FILE"
fi

# shellcheck disable=SC1090
source "$INTERNAL_ENV_FILE"

if [ ! -f "$DATA_DIR/postgres/PG_VERSION" ]; then
  echo "[pth] Initializing PostgreSQL cluster..."
  PGPASSFILE="$(mktemp)"
  printf "%s\n" "$INTERNAL_PG_PASS" > "$PGPASSFILE"
  initdb \
    -D "$DATA_DIR/postgres" \
    --username=pth_user \
    --pwfile="$PGPASSFILE" \
    --auth-local=trust \
    --auth-host=scram-sha-256 \
    --encoding=UTF8
  rm -f "$PGPASSFILE"
fi

PIDS=()
cleanup() {
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done
  pg_ctl -D "$DATA_DIR/postgres" -m fast stop >/dev/null 2>&1 || true
  wait || true
}
trap cleanup SIGTERM SIGINT

echo "[pth] Starting PostgreSQL..."
postgres -D "$DATA_DIR/postgres" -k /tmp/pgsock -h 127.0.0.1 -p 5432 &
PIDS+=("$!")

for _ in $(seq 1 30); do
  if pg_isready -h /tmp/pgsock -p 5432 -U pth_user >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! PGPASSWORD="$INTERNAL_PG_PASS" psql -h /tmp/pgsock -p 5432 -U pth_user -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='personal_tech_hub'" | grep -q 1; then
  echo "[pth] Creating database personal_tech_hub..."
  PGPASSWORD="$INTERNAL_PG_PASS" createdb -h /tmp/pgsock -p 5432 -U pth_user personal_tech_hub
fi

if [ -f "$DATA_DIR/restore.sql" ]; then
  echo "[pth] Restoring PostgreSQL database from $DATA_DIR/restore.sql..."
  PGPASSWORD="$INTERNAL_PG_PASS" psql -h /tmp/pgsock -p 5432 -U pth_user -d personal_tech_hub -v ON_ERROR_STOP=0 -f "$DATA_DIR/restore.sql"
  mv "$DATA_DIR/restore.sql" "$DATA_DIR/restore.sql.done"
  echo "[pth] Database restore complete."
fi

if [ -f "$DATA_DIR/restore_minio.tar.gz" ]; then
  echo "[pth] Restoring MinIO data from $DATA_DIR/restore_minio.tar.gz..."
  rm -rf "$DATA_DIR/minio"/* "$DATA_DIR/minio"/.[!.]* 2>/dev/null || true
  tar -xzf "$DATA_DIR/restore_minio.tar.gz" -C "$DATA_DIR/minio"
  mv "$DATA_DIR/restore_minio.tar.gz" "$DATA_DIR/restore_minio.tar.gz.done"
  echo "[pth] MinIO restore complete."
fi

echo "[pth] Starting Redis..."
redis-server \
  --bind 127.0.0.1 \
  --port 6379 \
  --dir "$DATA_DIR/redis" \
  --appendonly yes \
  --requirepass "$INTERNAL_REDIS_PASS" &
PIDS+=("$!")

echo "[pth] Starting MinIO..."
MINIO_ROOT_USER=pth_minio_admin \
MINIO_ROOT_PASSWORD="$INTERNAL_MINIO_PASS" \
minio server "$DATA_DIR/minio" --address 127.0.0.1:9000 &
PIDS+=("$!")

sleep 2

export PORT=8081
export APP_ENV="${APP_ENV:-production}"
export DATABASE_URL="postgres://pth_user:${INTERNAL_PG_PASS}@127.0.0.1:5432/personal_tech_hub?sslmode=disable"
export REDIS_ADDR="127.0.0.1:6379"
export REDIS_PASSWORD="$INTERNAL_REDIS_PASS"
export S3_ENDPOINT="127.0.0.1:9000"
export S3_ACCESS_KEY="pth_minio_admin"
export S3_SECRET_KEY="$INTERNAL_MINIO_PASS"
export S3_BUCKET="${S3_BUCKET:-pth-files}"
export S3_USE_SSL="false"
export SECRETS_ENCRYPTION_KEY="${SECRETS_ENCRYPTION_KEY:-$INTERNAL_ENC_KEY}"
export INTERNAL_SHARED_SECRET="${INTERNAL_SHARED_SECRET:-$INTERNAL_SHARED_SEC}"
export CORS_ALLOWED_ORIGIN="${CORS_ALLOWED_ORIGIN:-*}"

echo "[pth] Starting Go backend on :8081..."
/app/backend/pth-server &
PIDS+=("$!")

echo "[pth] Starting Next.js frontend on :3000..."
(
  cd /app/frontend
  INTERNAL_API_URL="http://127.0.0.1:8081" PORT=3000 HOSTNAME=127.0.0.1 exec node server.js
) &
PIDS+=("$!")

export PORT="$PUBLIC_PORT"
echo "[pth] Starting Caddy on :${PORT}..."
caddy run --config /app/Caddyfile --adapter caddyfile &
PIDS+=("$!")

wait
