# Run the review environment on your laptop

Primary way: `docker compose up --build` from the repo root (see the README). The sections below are the same thing plus optional non-Docker modes. All of them load the existing Marcone Appliance Parts assets (10 campaigns with PDFs, covers and email links) and leave Marcone Plumbing empty. Pick **Lite** for the quickest look, **Docker** for the complete stack.

## Lite: SQLite, no Docker (quickest review)
Needs Node 20 and pnpm only. One SQLite file for the database and local disk for files.
```bash
corepack enable && pnpm install
cp apps/cms/.env.lite.example apps/cms/.env
pnpm review          # starts Strapi (http://localhost:1337) and the web app (http://localhost:5173)
```
The first start creates the database and seeds the brands and the 10 assets (SEED_DEMO=true), plus the admin `test@msupply.com` / `Password123`. Open http://localhost:5173/brand/marcone-appliance-parts and http://localhost:1337/admin.
What works: brand pages, assets, covers, email links, filters, the admin, PDF download. What does not: PDF page images (the viewer shows "pages are still being prepared" plus the download button) and text/part-number search; those need Postgres and the worker (Docker option). Reset: stop it and delete `apps/cms/.tmp/data.db` and `apps/cms/public/uploads`.
Postgres instead of SQLite without the rest of Docker: set `DATABASE_CLIENT=postgres` and use `docker compose -f infra/compose.dev.yml up -d` (option B below).
## A. One command with Docker (the complete stack)
Needs Docker Desktop running.
```bash
bash infra/run-demo.sh
```
It creates `.env` from the demo example, builds and starts everything, waits for the seed, and prints the links:

| What | Where |
|---|---|
| Appliance Parts | http://localhost:8080/brand/marcone-appliance-parts |
| Plumbing (empty) | http://localhost:8080/brand/marcone-plumbing |
| Admin | http://localhost:8080/admin, login `test@msupply.com` / `Password123` |

The seed runs inside the Strapi container on first start (`SEED_DEMO=true`). PDF page images are made by the worker in the background, so the flip-through viewer fills in over a minute or two.
- Stop: `bash infra/run-demo.sh stop`. Wipe the data and start fresh: `bash infra/run-demo.sh reset`.
- Check it all works: `bash infra/smoke-test.sh`.

## B. Hot-reload development (Node 20 + pnpm + Docker for the database only)
```bash
corepack enable && pnpm install
pnpm --filter @msupply/shared build
docker compose -f infra/compose.dev.yml up -d              # Postgres + MinIO
cp apps/cms/.env.example apps/cms/.env
#   in apps/cms/.env set:  SEED_ADMIN_EMAIL=test@msupply.com   SEED_ADMIN_PASSWORD=Password123
pnpm --filter @msupply/cms seed                            # loads brands + the 10 assets, creates the demo admin, exits
pnpm --filter @msupply/cms dev                             # http://localhost:1337/admin
pnpm --filter @msupply/worker dev                          # renders PDF pages (needs poppler: brew install poppler)
pnpm --filter @msupply/web dev                             # http://localhost:5173
```
The seed is safe to run again (existing assets are skipped). Note the worker must be running to make page images; assets seeded before it started are picked up from the queue when it starts.

For a frontend-only look with built-in sample data and no backend: `VITE_USE_MOCK=true pnpm --filter @msupply/web dev`.

## What the seed does
See `docs/seeding.md`. In short: creates the two Brand rows (with theme, tags, attribute rows), then each item in `seed/marcone-appliance-parts/manifest.json` (uploads the PDF and cover, creates vendor/type/tags, links with their email text), then queues the PDFs for processing. Old campaign ids are the slugs.
