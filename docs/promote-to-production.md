# Promote to production (elsewhere)

The demo and production run the same images. What changes is configuration.

## A. Start empty (recommended for a new site)
1. On a Linux host with Docker (80 and 443 reachable from the internet), clone the repo.
2. `cp .env.prod.example .env` and fill in every value: your domain (`PUBLIC_SITE_URL`, `SITE_ADDRESS`), fresh secrets (`openssl rand -base64 32`, four values for `APP_KEYS`), database and MinIO passwords. `SEED_DEMO` stays `false`.
3. Point DNS for the domain at the host, then:
   ```bash
   docker compose -f compose.yaml -f compose.prod.yml up -d --build
   ```
4. Open `https://<domain>/admin`, create the first super admin, then: create the brands (or let them be created by running once with `SEED_DEMO=true`, then switch it off), add users and **Brand access** rows (see `docs/tenancy.md`).
5. Restrict the admin if you can: set `ADMIN_ALLOW` to your VPN/office range (the public library stays open).
6. Set `UPLOAD_MAX_BYTES` once the largest catalog's size is known; check that your host has enough disk for page images (roughly 100 to 300 KB per page).

## B. Move the demo's content
1. On the demo host: `infra/backup.sh ./backups/demo` (Postgres dump + bucket mirror).
2. Bring the stack up on the new host (steps 1 to 3 above, with empty volumes).
3. Restore the database: stop `cms` and `worker`, then
   ```bash
   docker compose exec -T postgres pg_restore -U strapi -d strapi --clean --if-exists < backups/demo/database.dump
   ```
4. Restore the bucket with `mc mirror` (reverse of `backup.sh`) into the new MinIO.
5. Update every URL that contains the old host: files are stored as `<S3_PUBLIC_URL>/<key>`, so if the public address changes, run a one-time SQL update on `files.url` (and `files.formats` urls) and `assets.cover_url`, or re-upload.
6. Start `cms` and `worker` again.

## C. Using IT-provided infrastructure instead
- **Storage**: any S3-compatible service works: set `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL` (what browsers use) and remove the `minio` and `minio-init` services from the compose files. The bucket must allow public read of its objects (page images and PDFs are public).
- **Database**: set `DATABASE_*` to a managed Postgres 14+ with the `pg_trgm` extension allowed.
- **Reverse proxy**: the `Caddyfile` is the routing contract; port it to your gateway: `/api/*` and the admin paths to Strapi, `/media/*` to the bucket, everything else to the web container, link-preview bots for `/brand/<b>/assets/<slug>` to `/api/og/<b>/<slug>`.

## Backups and upgrades
- Run `infra/backup.sh` on a schedule (cron) and copy the output off the host.
- Upgrade: `git pull`, then `docker compose ... up -d --build`. Strapi migrates its own tables on start; read Strapi's release notes before a major upgrade.
