#!/usr/bin/env bash
set -euo pipefail

# Optional off-site encrypted sync helper using rclone (Cloudflare R2 / Backblaze B2).
# The Go Core backend performs automatic encrypted off-site sync when OFFSITE_BACKUP_ENABLED=true.
# Use this script for manual ad-hoc sync or external cron jobs if needed.

SOURCE_REMOTE="${SOURCE_REMOTE:-local-silo:pth-files/backups}"
TARGET_REMOTE="${TARGET_REMOTE:-offsite-crypt:pth-backups}"

if ! command -v rclone >/dev/null 2>&1; then
  echo "rclone is not installed. Install via: curl https://rclone.org/install.sh | sudo bash"
  exit 1
fi

echo "Syncing ${SOURCE_REMOTE} -> ${TARGET_REMOTE}..."
rclone sync "${SOURCE_REMOTE}" "${TARGET_REMOTE}" --transfers=2 --checkers=4 --log-level=INFO
echo "Off-site sync completed."
