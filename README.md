# msupply.cms

The content platform for mSupply's libraries of PDF catalogs, flyers and links. Files are browsed three ways: by **vertical** (Appliance, Plumbing), by **brand** (business unit) and by **vendor** (a company whose files we carry). React frontend, Strapi backend, S3-compatible file storage (MinIO), PostgreSQL, all in Docker. The brand name is **msupply.cms**; the repository and folder are `msupply-cms`.

| Vertical | Brands | Vendors |
|---|---|---|
| Appliance | Marcone Appliance Parts (the 10 existing campaigns) | Whirlpool |
| Plumbing | Marcone Plumbing, Plumbmaster, Wolverine Brass | GE Plumbing (owns its own flyers) |

The home page, vertical pages and vendor pages wear the mSupply theme (navy and red). Each brand has its own theme and logo: Marcone red, Plumbmaster blue, Wolverine Brass orange. See `docs/browse.md`.

---

## See the demo in three commands

Docker is the only thing you need installed (Docker Desktop, or Docker Engine with the Compose plugin). No Node, no database, no `.env` file.

```bash
git clone https://github.com/ryanpetersonmsupply/msupply-cms.git
cd msupply-cms
docker compose up --build -d     # 1. build and run the stack (takes a few minutes the first time)
./seed.sh                        # 2. load the demo content
open http://localhost:8080       # 3. look at it  (Linux: xdg-open)
```

Building and loading content are deliberately separate: step 1 never touches content, so you can rebuild as often as you like, and step 2 is yours to run when you want it.

With `make` installed, the same thing reads as `make up`, `make seed`.

| What | Where |
|---|---|
| The library | http://localhost:8080 |
| A vertical | http://localhost:8080/vertical/plumbing |
| A brand | http://localhost:8080/brand/marcone-appliance-parts |
| A vendor | http://localhost:8080/vendor/ge-plumbing |
| Admin (Strapi) | http://localhost:8080/admin, **test@msupply.com** / **Password123** (demo only). `ryan.peterson@marcone.com`, same password, sees only Appliance |

The PDFs are read in the background (page images, text, part numbers), so give them a minute or two after seeding.

| Then I want to | Command |
|---|---|
| Load the content again (safe to repeat) | `./seed.sh` |
| Start the content over | `./reset.sh` |
| Watch what is happening | `docker compose logs -f cms worker` |
| Stop, keep everything | `docker compose down` |
| Full fresh start (also drops the database and files) | `docker compose down -v`, then `docker compose up --build -d` and `./seed.sh` |

---

## 1. The outline

**What visitors get** (public, no login): a page per brand with its tagline, description; asset cards with filters (status, department, sales region, vendor, tags) kept in the URL so a filtered view is shareable; search by name, part number or any word (when the full stack runs); a page-flip viewer for PDFs (two-page spread on desktop, swipe on phones, thumbnails, page jump, zoom); download; copy-link to a page; link previews in Teams and email.

**What admins get** (Strapi admin at `/admin`): upload a PDF, tag it, set start/end dates, archive, replace the file and keep the link, delete (the old link shows "no longer available"). Several admins, each managing only the brands they are assigned to.

**How it is built**

```
browser -> Caddy (one entry point) -> web   (React app)
                                   -> cms   (Strapi 5: Brands, Assets, public API, admin)
                                   -> MinIO (PDFs, page images, covers)
cms --queue--> worker (reads each PDF: text, part numbers, WebP pages, cover)
cms, worker --> PostgreSQL (content, search tables, job queue)
```

```
apps/web        React + TypeScript + Vite + React Router
apps/cms        Strapi 5: Category, Brand, Vendor and Asset collections, the public API, admin silos, seeder and dev reset
apps/worker     PDF worker (poppler + sharp)
packages/shared pure TypeScript: public rule, slugs, part-number extraction, theme tokens, API types (unit-tested)
packages/ui     the styles (tokens, components), the mSupply root theme, brand themes and the ThemeProvider
infra/          Docker compose files, Caddyfile, MinIO setup, env examples, run-demo.sh, smoke test, backup
seed/           demo content: the Appliance Parts bundle, Plumbmaster, Wolverine Brass and the GE guide
inbox/          drop PDFs here for the ingest script (docs/ingest.md)
docs/           architecture, browse, tenancy, seeding, ingest, laptop guide, production, admin guide, add-a-brand, SKU rules
legacy/         the original static campaign library (reference and fallback) and its Claude skill
```

**Key ideas**: **Category** (a vertical: Appliance, Plumbing) holds **Brands** (business units); an **Asset** belongs to one or many brands and/or carries one or many **Vendors**. A vendor is a company whose files we carry (GE Plumbing, Whirlpool); it can own a flyer outright, in which case the file has no brand and shows on the vertical and vendor pages. A Brand carries theme options (`themePreset`, `theme`) and has attribute rows, all rendered on its page. Tags sit on assets, from one shared list. A published asset is public once its start date has passed; ended and archived ones stay listed with an Archived badge. See `docs/architecture.md` and `docs/browse.md`.

---

## 2. First-time setup: Docker Compose

This is a Docker Compose repo. **Docker is the only thing you install** (Docker Desktop on Mac or Windows, or Docker Engine with the Compose plugin on Linux). No Node, no pnpm, no database to set up.

```bash
git clone https://github.com/ryanpetersonmsupply/msupply-cms.git
cd msupply-cms
docker compose up --build -d
./seed.sh
```

That is the whole setup: every setting has a demo default, so no `.env` file is needed. The first build takes several minutes. The stack starts **empty**; `./seed.sh` loads the demo content, and `./reset.sh` wipes it and loads it again. The demo admin is created on start either way, so you can log in to an empty library.

PDF page images (the flip-through viewer) are rendered in the background by the worker, so give the seeded PDFs a minute or two.

**What compose starts**

| Service | What it is |
|---|---|
| `caddy` | the single entry point on port 8080 (routes to everything below) |
| `web` | the React app |
| `cms` | Strapi: Brands, Assets, the public API, the admin |
| `seed` | on demand only (`./seed.sh`): loads the demo content from `seed/`, then exits. It repeats safely and repairs anything missing |
| `reset` | on demand only (`./reset.sh`): deletes all content and loads `seed/` again |
| `worker` | reads each PDF: text, part numbers, page images, cover |
| `postgres` | the database (content, search tables, job queue) |
| `minio` + `minio-init` | S3-compatible file storage and its one-time bucket setup |

**Everyday commands**

| I want to | Command |
|---|---|
| Start in the background | `docker compose up -d --build` |
| Watch what is happening | `docker compose logs -f cms worker` |
| Stop, keep the data | `docker compose down` |
| Load the demo content (safe to repeat) | `./seed.sh` (or `docker compose run --rm seed`) |
| Start the content over, keep the database and files | `./reset.sh` (or `docker compose run --rm reset`) |
| Wipe everything, including the database and files | `docker compose down -v`, then `docker compose up --build -d` and `./seed.sh` |
| Read a folder of PDFs into seed entries | `docker compose run --rm --no-deps worker node dist/ingest.js /inbox` (`docs/ingest.md`) |
| Use another port | copy `.env.example` to `.env`, change `HTTP_PORT` and `PUBLIC_SITE_URL` |
| Check the whole stack end to end | `bash infra/smoke-test.sh` |
| Run in production (HTTPS, no demo data, required secrets) | `docker compose -f compose.yaml -f compose.prod.yml up -d --build` (`docs/promote-to-production.md`) |

`bash infra/run-demo.sh` is an optional wrapper that does the same and prints the links when it is ready.

### Optional: without Docker (for development)

Not needed to review the project. Lite mode (SQLite, no Docker, no page images or text search) and a hot-reload developer setup are in `docs/run-on-laptop.md`. Frontend only with built-in sample data: `VITE_USE_MOCK=true pnpm --filter @msupply/web dev`.

### Tests

```bash
bash infra/smoke-test.sh                # whole stack (needs `docker compose up` running)
pnpm --filter @msupply/shared test      # unit tests: public rule, slugs, part-number extraction, theme validation (needs Node)
```

---
## 3. Everyday tasks

| I want to | Do this |
|---|---|
| Add or change an asset | Strapi admin > Content Manager > Asset (`docs/admin-guide.md`) |
| Replace a PDF and keep its link | Upload the new PDF into the asset's Pdf field and save |
| Add the Plumbing files | Put PDFs in `seed/marcone-plumbing/pdfs/`, add items to its `manifest.json`, restart with `SEED_DEMO=true` (`seed/marcone-plumbing/README.md`) |
| Add a brand | Strapi admin > Brand (no code; `docs/add-a-brand.md`) |
| Give someone access to a brand | Create the user, give the Brand Admin role, add a Brand access row (`docs/tenancy.md`) |
| Put it into production elsewhere | `docs/promote-to-production.md` (HTTPS, no demo data, backups) |

## 4. Troubleshooting

| Symptom | Try |
|---|---|
| Admin login fails | The demo admin is created only if no admin exists yet. Wipe the data with `docker compose down -v` and start again, or register the first admin on the login page |
| Brand pages empty (`/api/brands` returns `{"data":[]}`) | The seed did not finish. See the `seed:` lines: `docker compose logs cms | grep -i seed`. Look at the seed service: `docker compose logs seed` (it prints the real error if something fails) and re-run it with `docker compose run --rm seed` |
| No page images / "pages are still being prepared" | The worker renders them in the background: `docker compose logs -f worker` |
| Port already in use | Set `HTTP_PORT` (and `PUBLIC_SITE_URL`) in `.env`, or stop whatever uses 8080 |
| Something else | Copy the error text (or the CI log) and send it to whoever maintains this repo |

## 5. Status: read this first

This repository was written on a machine that could not run Node or Docker, so **the code has not been executed yet** and a short first-run fix-up loop is expected. Most likely trouble spots: Strapi's per-user brand silos (`apps/cms/src/utils/tenancy.ts`, check list in `docs/tenancy.md`), the job queue (`apps/cms/src/utils/queue.ts`, `apps/worker/src/index.ts`), file upload and media URLs behind Caddy (`apps/cms/config/plugins.ts`, `infra/Caddyfile`), the seeder (`apps/cms/src/seed/index.ts`), and the page-flip viewer on touch devices (`apps/web/src/components/Viewer.tsx`). CI (`.github/workflows/ci.yml`) builds everything and runs the smoke test on every push.

Not in the first release (`docs/dcatalog-parity.md`): hotspots and product popups, quote carts, an analytics dashboard, embed and QR, stitchbooks, gated access, AI suggestions, favourites, Microsoft 365 sign-in.

## 6. More documentation

`docs/run-on-laptop.md` · `docs/architecture.md` · `docs/seeding.md` · `docs/tenancy.md` · `docs/admin-guide.md` · `docs/add-a-brand.md` · `docs/promote-to-production.md` · `docs/sku-rules.md` · `docs/dcatalog-parity.md` · `docs/push-to-github.md` · `docs/dependencies.md` · `project-context.md` (summary for future work)

## Starting the content over (development)

While the shape of the content is still changing, wipe the library and seed it again in a few seconds:

```
./reset.sh
```

It deletes every asset, tag, vendor, brand and vertical, then seeds from `seed/` again. The database, the admin user and the uploaded files stay, so it is much quicker than `docker compose down -v` (use that when the database schema itself changed). `seed/` is mounted into the containers, so files you add there are picked up without rebuilding the images.

To bring in a folder of PDFs with their text, product phrases and metadata read for you, see `docs/ingest.md`.