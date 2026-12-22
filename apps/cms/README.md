# @msupply/cms (Strapi 5)

The backend and the admin dashboard (`/admin`).

**Collections**: `Brand` (theme options, tags, attribute rows, own page) and `Asset` (tied to one or many brands: PDF or links, vendor, tags, schedule, archive), plus `Category` (vertical: Appliance, Plumbing; owns brands), `Vendor` (a company whose files we carry; can own a file outright, so that asset has no brand), `Tag` (one shared list; some are departments), `User request` (every request a visitor sends), `Brand access` (admin users to verticals and brands), and an empty `Product` type.

**Public API** (no login, brand-scoped): `src/api/library` serves `GET /api/brands`, `/api/brands/:brand`, `/assets`, `/search`, `/assets/:slug`, `/pages`, `/download`, `POST /event`, and `/api/og/:brand/:slug` for link previews. Strapi's default content API has no public permissions.

**Search tables**: `lib_page_text` and `lib_sku` are plain Postgres tables written by the worker (created by `src/utils/search-schema.ts`).

**Uploads**: S3 provider pointed at MinIO (`config/plugins.ts`). Uploading a PDF into an Asset's `pdf` field queues the worker (processing state is kept on the asset). Replacing the PDF later does the same with the next version number; the asset's slug and public URL never change.

**Brand silos for admin users**: `src/utils/tenancy.ts` and `docs/tenancy.md`.

**Demo seed**: `src/seed/index.ts`, enabled by `SEED_DEMO=true` (see `docs/seeding.md`).

Run locally with Docker: see the root README.
