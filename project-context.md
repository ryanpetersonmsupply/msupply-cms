# Project context: msupply-cms

Read this first in any new chat or when resuming work. It records what the project is, what was decided and why, the current state, and what is next. Keep it updated (see the last section).

Last updated: 2026-12-17. Owner/user: Ryan Peterson (mSupply, Marcone). Repo: https://github.com/ryanpetersonmsupply/msupply-cms.git (nothing pushed yet).

## 1. What this is
A **multi-brand asset library**: PDF catalogs, flyers and links, browsable by the public, managed by a few named admins. It is the successor to the **Marcone Marketing Asset Library**, a zero-build static site (kept in `legacy/`). Reference product for features: **DCatalog** (PDF to flipbook, search inside catalogs, share links, analytics, product popups, quotes, gated access, AI chat), delivered in phases (`docs/dcatalog-parity.md`).

**Brands** (business units) are the unit of identity and data. Launch brands, both on the Marcone look (the only theme for now):
- **Marcone Appliance Parts**: `/brand/marcone-appliance-parts`, seeded with the existing campaigns (10 items, with PDFs, covers, email links). Shows an Archived filter (`showArchived: true`).
- **Marcone Plumbing**: `/brand/marcone-plumbing`, empty until its PDFs and links are dropped in `seed/marcone-plumbing/`.

An **asset** belongs to one or many brands. A **vendor** (Wolverine Brass, Delta, Novo) is only a label on assets, never a brand or masthead.

## 2. Decisions (and who made them)
Decided by the user in the planning interview unless noted:
- Frontend: Vite + React + TypeScript + React Router; keep the existing Marcone CSS as `packages/ui`; Marcone is the default and only theme.
- Backend: Strapi 5 + PostgreSQL; the Strapi admin is the MVP admin dashboard. **Hierarchy: Category (vertical: Appliance, Plumbing) > Brand (business unit) > Assets (many-to-many with brands).** Brands own their own Tags. Every visitor request is stored in the `User request` collection. Admins are limited by Brand access to verticals and/or brands (a Plumbing admin never sees Appliance).
- Storage: self-hosted S3 = **MinIO**, via Strapi's S3 upload provider. Images: `cgr.dev/chainguard/minio` for the server and `mc` from `cgr.dev/chainguard/minio-client` in `infra/minio-init.Dockerfile`, because MinIO took `minio/minio` and `minio/mc` off Docker Hub (December 2026). The Chainguard server runs as a non-root user, so an older volume created by the root `minio/minio` image may need its owner changed.
- Search: Postgres full-text first, behind one function so Meilisearch can replace it later.
- Viewer: pre-rendered WebP page images produced by a worker at upload (target: page 1 under 3 s on a phone).
- AI suggestions: skipped, a roadmap item. SKUs are found by pattern rules.
- Public viewing, no login. Multiple Strapi admins, each assigned to one or more brands (silos).
- Demo content bundled for the MVP test environment; `SEED_DEMO` off in production so the same images go to production elsewhere.
- Hosting: POC at https://msupply.ryanjpeterson.dev on Ryan's OVH VPS (`jimbo-vps`, `~/msupply-cms`), seeded with the demo content. The stack's Caddy listens on `127.0.0.1:4600` behind the host's nginx, which holds the certbot certificate; secrets live only in that checkout's `.env`. Production hosting undecided (not necessarily Netlify).
- Dev: written on Ryan's work PC (no Node, Docker or Git, no admin rights, PowerShell script files blocked by endpoint security, so inline commands only); pushed from a GitHub Codespace or the MacBook; **run and tested on Ryan's MacBook Air**. Code has not been executed yet.
- Demo admin (seeded): `test@msupply.com` / `Password123` (demo only; never in production). Strapi requires 8+ characters with an uppercase letter and a number when a password is set through its own tools, so the demo password was changed from `msupply` to `Password123`.
- My (assistant) defaults that were not answered: view counter on the asset, `noindex` by default (a per-brand setting), vendors Wolverine Brass/Delta/Novo, types from the old categories, brand in the URL path (`/brand/:brand`), hostname mapping optional, Plumbing has `showArchived: false`.

**User preferences about how to work**: concise, plain wording; no em dashes; do not mention a PRD in plans or docs (a plumbing-literature PRD was pasted earlier; its requirements shaped the design but should not be cited); confirm outward-facing actions; keep the zip deliverable current; check results by actually running tests where possible.

## 3. Repository map
```
apps/web        React app: routes /, /brand/:brand, /brand/:brand/assets/:slug (?page=), /brand/:brand/unavailable
apps/cms        Strapi 5: content types, public API (src/api/library), tenancy, seeder, cron, lifecycles
apps/worker     Node worker: pdfinfo/pdftotext/pdftoppm + sharp; writes lib_page_text, lib_sku, page images, cover
packages/shared pure TS: liveStatus/isPublic, slugify, extractSkus/normalizeSku/looksLikeSku, theme tokens + validation, API types (vitest tests)
packages/ui     tokens/base/components CSS (themes/marcone.css), ThemeProvider
compose.yaml, compose.prod.yml, .env.example, .env.prod.example (repo root)  |  infra/: compose.dev.yml (Postgres+MinIO only), Caddyfile, run-demo.sh, smoke-test.sh, backup.sh, minio-init.sh
seed/           brands.json, marcone-appliance-parts/ (manifest + pdfs + covers), marcone-plumbing/ (drop-in), shared/marcone-logo.svg
docs/           architecture, tenancy, seeding, run-on-laptop, promote-to-production, admin-guide, add-a-brand, sku-rules, dcatalog-parity, dependencies, push-to-github
legacy/campaign-library/   the original static site (do not change unless asked) + .claude/skills/marketing-asset-library (skill for the legacy site)
```
Root files: `README.md` (setup + outline), `CLAUDE.md` (short notes), this file, `.npmrc` (hoisted node_modules, needed by Strapi), `.dockerignore`, `turbo.json`, `pnpm-workspace.yaml`, CI in `.github/workflows/ci.yml`, `.devcontainer/`.

## 4. How it works
**Data model (Strapi)**: `Category` (vertical; has brands), `Brand` (category, name, slug, displayName, adminLabel, tagline, description, siteTitle, logo, favicon, themePreset `marcone`|`msupply`, themeTokens JSON, owned `tags`, own `vendors`, `attributeItems` component, hostnames, showArchived, noindex, isActive, sortOrder), `Asset` (category, brands [may be empty], `vendors` many-to-many, kind pdf|link, assetType, tags, `keywords` JSON, schedule, archive, publishStatus, liveStatus, pdf processing fields, counters, skus, links component), `Tag` (brand-owned), `Vendor` (a company whose files we carry: GE Plumbing, Whirlpool; optional category and brand; can own a file outright), `Asset type` (per vertical), `User request`, `Brand access` (admin email -> categories and brands), empty `Product`. Removed on purpose: File version, Deleted slug, Event, Hotspot, Quote request.

**Public rule** (`packages/shared/src/live-status.ts`): public = published AND within dates AND not archived. A brand with `showArchived` also lists/opens expired and archived assets under an Archived filter; drafts and scheduled are never public.

**PDF flow**: admin uploads into the Asset's `pdf` field -> asset lifecycle queues a pg-boss job (state kept on the asset) -> worker extracts per-page text and part numbers, renders `pages/` and `thumbs/` WebP and `cover.jpg` to MinIO under `assets/<id>/v<n>/`, then marks the asset done and removes older text. Replacing the PDF repeats this; the slug and URL never change. A deleted asset simply is not found ("no longer available").

**Public API** (`apps/cms/src/api/library`, auth off, brand-scoped): `GET /api/categories`, `/brands`, `/brands/:brand`, `/assets`, `/search?q=` (exact part number, then own words, then page text with page numbers), `/assets/:slug`, `/pages`, `/download`, `POST /assets/:slug/view`, `POST /brands/:brand/requests` (honeypot + rate limit), `/og/:brand/:slug`. Caddy only exposes this allow-list.

**Admin silos** (`apps/cms/src/utils/tenancy.ts`, `docs/tenancy.md`): BrandAccess rows map an admin email to brands; two RBAC conditions (`asset-in-my-brands`, `brand-is-mine`) plus a write guard. This is a **spike, unproven**.

**Seeding** (`apps/cms/src/seed/index.ts`): `SEED_DEMO=true` loads brands.json and each `seed/<brand>/manifest.json` (uploads PDFs and covers, creates vendors/types/tags/links, idempotent per slug) and can create the demo admin (`SEED_ADMIN_EMAIL/PASSWORD`). Also `pnpm --filter @msupply/cms seed`. Old campaign ids are the slugs. The Appliance Parts bundle was generated from `legacy/campaign-library/data/assets.js`.

**Run modes**: **this is a Docker Compose repo: `docker compose up --build` from the repo root is the primary and only required way to run it** (compose.yaml at the root, every setting has a demo default, `.env.example` is optional, `compose.prod.yml` is the production overlay). Optional extras: Lite = SQLite + local uploads, no Docker (`DATABASE_CLIENT=sqlite`, `UPLOAD_PROVIDER=local`, `pnpm review`); no page images or text/part-number search. Docker demo = `bash infra/run-demo.sh` (full stack on http://localhost:8080). Dev = Postgres+MinIO in Docker, apps on host. Frontend only = `VITE_USE_MOCK=true`.

## 5. Current state
- Everything above is **written but never executed** (no Node/Docker on the authoring PC). A first-run fix-up loop is expected: run it, send the error text or CI log, fix.
**Public API** (`apps/cms/src/api/library`, auth off): `GET /api/categories`, `/categories/:c`, `/categories/:c/assets|search`, `/vendors`, `/vendors/:v`, `/vendors/:v/assets|search`, `/brands`, `/brands/:b`, `/brands/:b/assets|search`, `/assets/:slug` (+ `/pages`, `/download`, `POST /view`, also under `/brands/:b/`), `POST /brands/:b/requests`, `/og/:brand/:slug`. Caddy only exposes this allow-list. Search: exact part number, then the file's own words and its `keywords` product phrases ("4ft drain hose", compared without spaces), then page text.
- Dependencies audited: no undeclared imports; Dockerfiles install system packages (`docs/dependencies.md`); `.dockerignore` added; the cms container now starts Strapi directly (no package manager at runtime).
- Deliverable: `msupply-cms-scaffold.zip` in the `myMarcone CSS` folder (rebuilt after each change; unzip creates `msupply-cms/`).
- Unit tests exist only for `packages/shared`. The compose smoke test (`infra/smoke-test.sh`) covers the stack end to end.

**Likeliest first-run trouble**: Strapi RBAC conditions/tenancy; pg-boss API usage; S3 provider + `/media` proxy; seeder upload call and demo-admin creation (Strapi admin internals); `react-pageflip` on touch; Strapi TS globals (`strapi` is read via `globalThis` in lifecycles/controllers); whether DB lifecycles fire for admin (Document Service) writes.

## 6. Not built yet (roadmap)
Phase 2: embed + QR, hotspots/video/GIF overlays, product popups from CSV, quote/order requests, analytics dashboard, ADA text layer. Phase 3: stitchbooks, catalog automation and PIM/ERP sync, gated access + Microsoft 365 (Entra) sign-in, customer accounts and tiered pricing, per-brand roles beyond one level, AI search/chat and AI suggestions (Claude). Also: favourites (existed in the legacy UI), Meilisearch swap-in, rate limiting, brand-specific SKU rules (needs 2 to 3 sample catalogs), logos per brand.

## 7. Open items
Largest PDF size (sets upload limit and render storage) · sample catalogs for SKU rules · which people manage which brand · the Plumbing PDFs and links · production hosting and IT sign-off · DCatalog renewal date.

## 8. The legacy site (for reference)
`legacy/campaign-library/` is the original Netlify Drop site: plain HTML/CSS/JS, database = `data/assets.js` (`window.MARCONE_CATALOG`: settings, access [Microsoft 365 smoke-screen sign-in, off], announcement bar [Eastern time], locations [US/Canada regions], assets with id/name/description/dates/isActive/categories/countries/regions/image/pdfs/emails), generated `data/search-index.js` (PDF text and email text with keywords from `js/keywords.js`), `admin/index-builder.html` (builds the index in a browser) and `admin/self-test.html` (146 checks), a Claude skill `marketing-asset-library` (in `.claude/skills/` at the repo root and in the legacy folder's parent project) for adding campaigns, and a Netlify zip workflow. A separate share kit zip (`marketing-asset-library-share-kit-*.zip`) exists one folder above the repo for another business unit. Keep it as reference and fallback; do not change it unless asked.

## 9. Environment notes for assistants
- The authoring PC is Windows; use inline PowerShell (script files are blocked). No Node/Python/Git/Docker there. Headless Edge was used for the legacy site's checks.
- Files are delivered by zip; the user pushes from Codespaces or the MacBook (`docs/push-to-github.md`).
- When asked to fix something, ask for the error text or the CI log first.

## 10. Keeping this file current
After any meaningful change, update: section 5 (state), 6/7 (roadmap and open items), and the date at the top. Add new decisions to section 2 with the reason.

## 7. December 2026: msupply.cms, vendors and ingest

- The platform is now called **msupply.cms**. The repository and folder are now `msupply-cms`. Old text said: the repo folder stays `msupply-cms`. The root theme (home page, vertical pages, vendor pages) is the new `msupply` preset: navy `#1B355E`, red `#D9272F`, with the mSupply logo. Brand pages keep their own theme: Marcone red, Plumbmaster blue `#1C7CC1`, Wolverine Brass orange `#F26522`. Buttons and links in the root theme are mSupply red; navy is the chrome. Two mSupply logos: `msupply-logo-white.png` on the navy header, `msupply-logo.png` on light backgrounds. Logos live in `seed/shared/` and `apps/web/public/`.
- **Three ways to browse** (`docs/browse.md`): `/category/:vertical`, `/brand/:brand`, `/vendor/:vendor`. Vertical and vendor pages list live files across brands and have an extra Brand filter; the Archived view stays on brand pages.
- **Vendors** are first class: a vendor can own a file (no brand at all, like the GE water heater guide), a file can carry several vendors, and a vendor is optionally tied to a vertical and/or a brand. That tie decides which admins see it (`vendor-is-mine` condition).
- **Brands added**: Plumbmaster and Wolverine Brass, both under Plumbing, each with a national brochure in `seed/`.
- **Keyword extraction** (`packages/shared/src/extract.ts`): the worker pulls product phrases ("4ft drain hose", "50gal electric water heater") and repeated phrases out of every PDF into the asset''s `keywords`, which search treats like its name. Measurements are normalised, so "4 ft", "4-ft" and "4ft" all match.
- **Ingest script** (`apps/worker/src/ingest.ts`, `docs/ingest.md`): reads a folder of PDFs, takes the file name, the PDF metadata and the text, guesses brands and vendors from `seed/brands.json`, and writes entries into `seed/<folder>/manifest.json`. Drop PDFs in `inbox/`.
- **Development reset**: `docker compose run --rm reset` deletes all content and seeds again from `seed/` (needs `SEED_RESET=true`, which that service sets). `seed/` is mounted into the cms and seed containers, so new files need no rebuild. Use `docker compose down -v` when the database schema changed.
- **Build and seed are separate**: `docker compose up --build` starts an empty stack (the demo admin is still created so you can log in), `./seed.sh` loads the content, `./reset.sh` wipes and reloads it. The `seed` and `reset` services sit in the `tools` profile so `up` never touches them. `Makefile` wraps the same commands.
- **Contacts and the ask modal**: "Cannot find what you need?" sits at the bottom of the filters sidebar on every list page, and "Ask about this file" on every file page. Both open a full-screen modal (`apps/web/src/components/ContactModal.tsx`) that builds a `mailto:` with the page URL, the file name and what the visitor typed. Nothing is stored. The address comes from a **Contact** row on the vertical (`api::contact.contact`, related from `category.contact`), with the `CONTACT_EMAIL` env var as the fallback. `RequestForm` is gone; the User request collection and its route stay for later.
- **Admin users in the seed**: `seed/admins.json` creates both the Strapi admin user and the matching Contact row (optional photo), sets each vertical's contact from `contactFor`, and writes a full brand access row when `allAccess` is set. Ryan Peterson is seeded as super admin and as the contact for both verticals. Seeded passwords are demo only.
- **Countries and regions**: a **Country** collection (US, Canada). A brand must name at least one (the brand lifecycle refuses to save otherwise); an asset may name its own, and none means every country its brands operate in. The country selector sits above the results, not in the filters; the Regions group under it lists the selected country's regions (US: Northeast, Southeast, Midwest, Southwest, Northwest; Canada: West, Prairies, Ontario, Quebec, East) and sets the matching tag. Lists live in `packages/shared/src/geo.ts`. Country names are no longer tags. Marcone Appliance Parts is US and Canada; the other three brands are US only.
- **Logos by background**: every brand has `logo` (dark ink, light backgrounds, used in the page hero) and `logoOnDark` (light ink, used in the dark header). The dark variants were generated from the light ones by turning near-neutral pixels white and brightening dark brand colours; measured contrast against the navy header is 6.8 to 9.5, and the light ones score 2.4 to 9.9 on white. No logo sits on a white chip any more, and a brand with no dark variant shows its name in the header.
- **Brand page**: the attribute rows (audience, regions, website) and the tag chip row are gone; tags live in the filters. No logo in the page body, since it is already in the nav. The heading and copy sit in the results column above the search box, so the filters sidebar runs the full height beside them with its own right border. The header has a back arrow to the home page on the left, is sticky, and the "Part of mSupply" mark is gone.
- **Empty filters are not drawn**: every group (including the two region groups and the country bar) appears only when the current view actually has files for it. The country bar needs two or more countries with files, intersected with the brand's declared countries, so a US-only brand never shows it. Regions are two groups, United States Regions and Canadian Regions.
- **Opening a file**: a card opens `AssetModal` over the list (`?asset=<slug>&p=<page>` in the URL, so Back closes it and the view is shareable). Pages are shown small and one at a time on the left, options on the right, and "Full screen flipbook" hands the manifest to the existing `Viewer` over the whole window. On a phone (max-width 760px) there is no dialog: a PDF opens on its own and a single-link file opens its link. The standalone asset page stays for links shared earlier.
- **Approved themes (Dec 2026)**: Marcone brands use the official vector logos (`marcone-logo-light.svg`, `marcone-logo-on-dark.svg`) on a charcoal header `#1C1917` (red m 3.5:1). Plumbmaster: header `#0B2538`, buttons `#15639B` / hover `#0F4E7B`, new logo with background removed. Wolverine Brass: all-white header logo (`wolverine-brass-logo-white.png`), orange buttons with dark text (`primaryText`), links `#C2410C` (`link`). The light Wolverine logo's orange is 2.9:1 on white; accepted as brand artwork. New theme tokens `primaryText` (--text-on-element) and `link` (--text-primary). The approval mockup is `theme-mockup.html` beside the repo folder.
- **Home page**: light header (`.mu-header--light` in the msupply theme: white bar, navy text, full-colour `msupply-logo.png`), a hero (`public/home-hero.svg`, placeholder), and one logo card per brand overlaid on the hero's lower edge, showing only the light logo, name and vertical. Verticals and vendors are one link line each under the cards. Vertical and vendor pages still use the navy header with the white logo.
- **Flipbook layout**: thumbnails in a left column (strip under the controls on phones); the book height is window height minus its top edge and one control row.
- **Content type filter**: `?content=pdf,email`, mapped from `kind` by `contentTypeOf` / `CONTENT_TYPES` in `packages/shared/src/types.ts`. Server facet `contentTypes` ignores its own choice like the other groups; the sidebar group shows only when two types exist (or one is picked).
- **Content type wording**: kind `link` is shown everywhere as **Email** (badges, buttons, headings); the stored enum value stays `link` so no data migration is needed. Every file, single emails included, opens in the dialog on desktop. The dialog lists every item of a file (its PDF and each email) in a `mu-tabs` toggle; the actions follow the selected item (email: Open in new tab; PDF: Open flipbook overlay, Download PDF). Preview pane is shaded, a border divides it from the copy, and the copy/? icons sit at the bottom with space between. The `Viewer` measures the window and sizes the book so controls and thumbnails always fit (remounts on resize, keyed by height). Icon-only buttons use `.round-btn` / `.icon-btn` (circles).
- **Dialog contents and actions (previous round, partly superseded above)**: a link file shows its first link in a sandboxed iframe (senders that forbid framing show a note instead). **Open** sends a link file to its URL in a new tab, and sends a PDF to the full page viewer with `state.from` set to the list URL, so its Back link (and page turns, which keep the state) return to the exact view. Copy link and Ask about this file are small icon buttons (`.icon-btn`).
- **Filters**: country facet is computed from the unfiltered page (status only), so the bar never vanishes when a region is ticked; every other group ignores its own choice. `Group` hides choices with a count of 0 and hides itself when nothing is left.
- **Layout**: the sidebar `<aside>` stretches the full row height and carries the right border; the inner `.filters-sticky` block sticks under the header and scrolls only when the filters are taller than the window.