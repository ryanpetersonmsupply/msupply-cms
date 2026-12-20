# The bucket setup job (minio-init.sh) needs mc and a shell. MinIO no longer publishes minio/mc on Docker Hub, and
# Chainguard's minio-client image has no shell, so copy its static mc binary into Alpine.
FROM cgr.dev/chainguard/minio-client:latest AS mc

FROM alpine:3
COPY --from=mc /usr/bin/mc /usr/bin/mc
