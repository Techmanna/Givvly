#!/usr/bin/env bash
set -euo pipefail

# Frequent PostgreSQL backup script for Givvly.
# Reads connection string from:
#   1. --url <uri> argument
#   2. BACKUP_DATABASE_URL env var
#   3. DIRECT_URL / DATABASE_URL env var (or from apps/api/.env / .env)
#
# Usage:
#   ./scripts/backup-db.sh
#   KEEP_BACKUPS=72 ./scripts/backup-db.sh
#   ./scripts/backup-db.sh --url "postgresql://..."

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_ROOT="${BACKUP_DIR:-$REPO_ROOT/backups}"
KEEP_BACKUPS="${KEEP_BACKUPS:-48}"

# Ensure Homebrew Postgres & Docker are on PATH when invoked from cron/launchd
export PATH="/opt/homebrew/opt/postgresql@17/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

DB_URL="${BACKUP_DATABASE_URL:-}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --url)
      DB_URL="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

read_env_var() {
  local file="$1"
  local key="$2"
  [[ -f "$file" ]] || return 1
  local line
  line="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 || true)"
  [[ -n "$line" ]] || return 1
  local val="${line#*=}"
  val="${val%\"}"
  val="${val#\"}"
  val="${val%\'}"
  val="${val#\'}"
  printf '%s' "$val"
}

if [[ -z "$DB_URL" ]]; then
  DB_URL="${DIRECT_URL:-${DATABASE_URL:-}}"
fi

if [[ -z "$DB_URL" ]]; then
  for env_file in "$REPO_ROOT/apps/api/.env" "$REPO_ROOT/.env"; do
    DB_URL="$(read_env_var "$env_file" "DIRECT_URL" || read_env_var "$env_file" "DATABASE_URL" || true)"
    if [[ -n "$DB_URL" ]]; then
      break
    fi
  done
fi

if [[ -z "$DB_URL" ]]; then
  echo "[$(date -Iseconds)] ERROR: No database URL found. Set BACKUP_DATABASE_URL, DIRECT_URL, or DATABASE_URL." >&2
  exit 1
fi

# Strip Prisma-only query parameters that libpq/pg_dump rejects, and switch
# Supabase transaction pooler port 6543 to session pooler port 5432 if needed.
sanitize_pg_url() {
  python3 - "$1" <<'PY'
import sys
from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse

raw = sys.argv[1]
u = urlparse(raw)
drop_keys = {"pgbouncer", "connection_limit", "pool_timeout", "schema"}
qs = [(k, v) for k, v in parse_qsl(u.query, keep_blank_values=True) if k not in drop_keys]
netloc = u.netloc
if u.hostname and "pooler.supabase.com" in u.hostname and u.port == 6543:
    netloc = netloc.replace(":6543", ":5432")
print(urlunparse(u._replace(netloc=netloc, query=urlencode(qs))))
PY
}

CLEAN_URL="$(sanitize_pg_url "$DB_URL")"

TIMESTAMP="$(date +"%Y-%m-%d_%H-%M-%S")"
TARGET_DIR="$BACKUP_ROOT/db_${TIMESTAMP}"
TMP_DIR="$BACKUP_ROOT/.tmp_db_${TIMESTAMP}"
mkdir -p "$TMP_DIR"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "[$(date -Iseconds)] Starting database backup..."

SERVER_MAJOR=""
if command -v psql >/dev/null 2>&1; then
  SERVER_MAJOR="$(psql "$CLEAN_URL" -tAc "SHOW server_version_num;" 2>/dev/null | awk '{printf "%d", int($1/10000)}' || true)"
fi

LOCAL_MAJOR=""
if command -v pg_dump >/dev/null 2>&1; then
  LOCAL_MAJOR="$(pg_dump --version | sed -E 's/.* ([0-9]+)\..*/\1/')"
fi

DUMP_FILE="$TMP_DIR/backup.dump"

if [[ -n "$LOCAL_MAJOR" && ( -z "$SERVER_MAJOR" || "$LOCAL_MAJOR" -ge "$SERVER_MAJOR" ) ]]; then
  pg_dump "$CLEAN_URL" -Fc -f "$DUMP_FILE"
  pg_restore --list "$DUMP_FILE" >/dev/null
elif command -v docker >/dev/null 2>&1; then
  PG_TAG="${SERVER_MAJOR:-18}-alpine"
  echo "[$(date -Iseconds)] Using Docker postgres:${PG_TAG} (local pg_dump: ${LOCAL_MAJOR:-none}, server: ${SERVER_MAJOR:-unknown})"
  docker run --rm \
    -v "$TMP_DIR:/backups" \
    "postgres:${PG_TAG}" \
    sh -c 'pg_dump "$1" -Fc -f /backups/backup.dump && pg_restore --list /backups/backup.dump >/dev/null' _ "$CLEAN_URL"
else
  echo "[$(date -Iseconds)] ERROR: Compatible pg_dump not found (local: ${LOCAL_MAJOR:-none}, server: ${SERVER_MAJOR:-unknown}) and Docker is unavailable." >&2
  exit 1
fi

mv "$TMP_DIR" "$TARGET_DIR"
SIZE="$(du -h "$TARGET_DIR/backup.dump" | cut -f1)"
echo "[$(date -Iseconds)] Backup complete: $TARGET_DIR/backup.dump ($SIZE)"

# Prune older backups beyond KEEP_BACKUPS
if [[ "$KEEP_BACKUPS" -gt 0 ]]; then
  OLD_BACKUPS="$(ls -1dt "$BACKUP_ROOT"/db_* 2>/dev/null | tail -n +"$((KEEP_BACKUPS + 1))" || true)"
  if [[ -n "$OLD_BACKUPS" ]]; then
    while IFS= read -r old_dir; do
      [[ -n "$old_dir" ]] || continue
      rm -rf "$old_dir"
      echo "[$(date -Iseconds)] Pruned old backup: $old_dir"
    done <<< "$OLD_BACKUPS"
  fi
fi
