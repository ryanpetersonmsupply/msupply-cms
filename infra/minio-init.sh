#!/bin/sh
# One-shot: create the bucket and let the public read page images, covers and files (everything in the library is public).
set -e
until mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1; do
  echo "waiting for minio..."; sleep 2
done
mc mb --ignore-existing "local/$S3_BUCKET"
mc anonymous set download "local/$S3_BUCKET"
echo "bucket $S3_BUCKET ready (public read)"
