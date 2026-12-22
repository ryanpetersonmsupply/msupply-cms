# msupply.cms: notes for Claude Code

Read `project-context.md` first: it summarizes the project, decisions, current state and next steps. Update it after meaningful changes.

Multi-brand asset library. Monorepo (pnpm workspaces): `apps/web` (React), `apps/cms` (Strapi 5), `apps/worker` (PDF worker), `packages/shared`, `packages/ui`, `infra/` (Docker), `seed/` (demo content), `legacy/` (the old static site; do not change it unless asked).

- The platform is called **msupply.cms**; the repository and folder are `msupply-cms`. Hierarchy: **Category** (vertical: Appliance, Plumbing, HVAC) > **Brand** (business unit) > **Asset**. An asset may instead be owned by a **Vendor** (a company whose files we carry: GE Plumbing, Whirlpool) and have no brand. A vendor is never a brand.
- Three ways to browse: `/vertical/:vertical`, `/brand/:brand`, `/vendor/:vendor` (see `docs/browse.md`).
- **Country** (US, Canada) is a collection of its own. Every brand must have at least one (enforced in the brand lifecycle); an asset may have its own, and none means "everywhere its brands are". It is the high-level selector above the results; **regions** (Ontario, Southwest) are a collection too, each tied to one country, and sit under it in the filters. **Tags** are one shared list and sit on assets only; brands have none. A tag with **Department** on (Sales, Branch; `seed/tags.json`) shows under Department in the filters. There are no asset types any more. The filters say **Sales Regions** and never name a country there. Region lists are seeded from `seed/regions.json`, never hardcoded. No "National" tag: a country with no region means the whole country.
- Each brand has two logos: `logo` for light backgrounds, `logoOnDark` for the dark header. No logo is ever shown on a white patch; a brand without the dark version shows its name.
- Themes: `msupply` (navy/red) is the root theme off the brand pages; each brand has its own (`marcone`, plus token overrides for Plumbmaster blue and Wolverine Brass orange). Brands today: `marcone-appliance-parts`, `marcone-plumbing`, `plumbmaster`, `wolverine-brass`, plus the 14 HVAC and plumbing companies from the msupply.com carousel (`seed/brands.json`).
- The seed is the development reset: `docker compose run --rm reset` wipes the content and seeds `seed/` again. The ingest script (`docs/ingest.md`) turns a folder of PDFs into seed entries.
- "Can't find what you need?" opens a modal that builds a `mailto:`. The address is the **Contact** on the vertical (seeded from `seed/admins.json`, which also creates the admin users), falling back to `CONTACT_EMAIL`.
- Public API is brand-scoped and lives in `apps/cms/src/api/library`. The public rule is in `packages/shared/src/live-status.ts`: upcoming, ended and archived files are listed everywhere, only drafts never show.
- Page text and SKUs are plain tables (`lib_page_text`, `lib_sku`), not Strapi types.
- The machine this was first written on has no Node, Docker or Git: code may not have been run. When asked to fix something, ask for the error text or CI log.
- Site wording is never hardcoded in `apps/web`: add the key to `seed/site-text.json` and use `t("key")`. Admins edit it in **Site text**.
- `/ui` shows every UI element and theme (only when `SHOW_UI_LINK=true`); add new elements to it.
- Keep copy plain; no em dashes.