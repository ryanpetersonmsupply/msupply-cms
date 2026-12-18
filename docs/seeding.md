# Demo content and seeding

`seed/` is a bundle the cms can load on start when `SEED_DEMO=true`. It is the MVP test environment and demo; production runs with `SEED_DEMO=false`.

```
seed/
  brands.json                        verticals, brands (theme, logo, tags, attribute rows) and vendors
  shared/                            logos: mSupply, Marcone, Plumbmaster, Wolverine Brass
  marcone-appliance-parts/           10 campaigns from the old static library
    manifest.json                    one item per file: slug, name, description, type, tags, dates, links, pdf, cover, keywords
    pdfs/  covers/
  marcone-plumbing/                  drop-in: starts empty
  plumbmaster/                       the Plumbmaster facility brochure
  wolverine-brass/                   the WB press fittings brochure
  ge-plumbing/                       vendor-owned: the GE water heater guide (no brand)
```

Every item may carry:
- `brands`: brand slugs it belongs to. **Leave it empty and give `vendors` instead for a vendor-owned file.**
- `vendors`: vendor names on the file. Several are allowed, so one search for a vendor finds all of its files.
- `category`: the vertical, when no brand settles it (a vendor-owned file).
- `keywords`: product phrases ("4ft drain hose"). The worker adds what it finds in the PDF to whatever is listed here.

`seed/` is mounted into the cms and seed containers, so files added there are picked up without rebuilding the images. The ingest script writes these entries for you (`docs/ingest.md`).

## How it behaves
- Runs automatically as the one-shot `seed` service in `compose.yaml` once the cms is healthy (`apps/cms/scripts/seed.js` -> `apps/cms/src/seed/index.ts`). `SEED_DEMO=false` turns it into a no-op (production overlay).
- **Idempotent**: an asset whose slug already exists is skipped (or, if the manifest lists an extra brand, linked to it). Brands that exist are left alone. Running twice creates nothing new.
- PDFs and covers are uploaded through Strapi's normal upload path, so the worker then extracts text, part numbers and page images exactly as for real uploads. Appliance Parts fills in over a minute or two.
- Old campaign ids are kept as slugs, so old share links keep their ids (`/brand/marcone-appliance-parts/assets/2026-install-flyer`).
- Mapping from the old data: first category becomes the **type**, other categories plus countries and regions become **tags**, start/end dates become the schedule, email links become **links** (with their pasted text so they are searchable). Campaigns with a PDF are `pdf` assets (any email link sits beside the PDF), the rest are `link` assets. Ended campaigns show under Archived because the Appliance Parts brand has `showArchived`.

## Adding Plumbing content
See `seed/marcone-plumbing/README.md`. Add PDFs and manifest items, then restart the cms with `SEED_DEMO=true`. An item can belong to several brands (`"brands": ["marcone-plumbing", "marcone-appliance-parts"]`).

## Regenerating the Appliance Parts bundle
It was generated from `legacy/campaign-library/data/assets.js` and its `assets/` folder by a one-off script (not kept). To add a campaign later, either add an item to `manifest.json` or create it in the Strapi admin (production does not use the seed at all).

## Starting over in development
```
docker compose run --rm reset
```
Deletes every asset, user request, tag, vendor, asset type, brand access row, brand and vertical, clears the search tables, then seeds again from `seed/`. The database, the admin user and the uploaded files stay. It only runs with `SEED_RESET=true`, which that service sets, so it cannot fire in production.

Use `docker compose down -v` instead when the database schema itself changed (new fields or collections): that removes the volumes, and the next `up` builds and seeds from scratch.

## Seeding from the command line
`pnpm --filter @msupply/cms seed` loads Strapi, runs the seed and exits (see `docs/run-on-laptop.md`). Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to also create a demo super admin when none exists (reviews only).

## Seeding inside the Docker container
`docker compose exec -e SEED_DEMO=false cms node scripts/seed.js` loads Strapi in the running container, runs the seed and exits (prints the real error on failure). `docker compose restart cms` also re-runs it (the bootstrap starts the seed when `SEED_DEMO` is true).
