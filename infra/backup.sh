#!/usr/bin/env bash
# Backup: a Postgres dump plus a mirror of the MinIO bucket. Run from the repo root on the Docker host.
#   infra/backup.sh [output-dir]        default ./backups/<timestamp>
# Restore steps are in docs/promote-to-production.md.
set -euo pipefail
OUT="${1:-./backups/$(date +%Y%m%d-%H%M%S)}"
COMPOSE=(docker compose)
mkdir -p "$OUT/bucket"

echo "== database"
"${COMPOSE[@]}" exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$OUT/database.dump"

echo "== bucket (PDFs, page images, covers)"
[ -f .env ] && { set -a; . ./.env; set +a; }
MINIO_ROOT_USER="${MINIO_ROOT_USER:-demominio}"; MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-demo-minio-password-123}"
NETWORK="$(docker inspect "$("${COMPOSE[@]}" ps -q minio)" --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}')"
docker run --rm --network "$NETWORK" -v "$(cd "$OUT/bucket" && pwd)":/backup --entrypoint /bin/sh msupply-cms-minio-init -c \
  "mc alias set src http://minio:9000 '$MINIO_ROOT_USER' '$MINIO_ROOT_PASSWORD' >/dev/null && mc mirror --overwrite src/${S3_BUCKET:-library} /backup"

echo "backup written to $OUT"
