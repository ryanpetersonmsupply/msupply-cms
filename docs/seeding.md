# Demo content and seeding

`seed/` is a bundle you load on demand with `./seed.sh` (`docker compose run --rm seed`). It is the MVP test environment and demo; `docker compose up` never seeds, and production runs with `SEED_DEMO=false`.

```
seed/
  brands.json                        verticals, brands (theme, logo, attribute rows) and vendors
  tags.json                          the department tags, and the default icon of a tag, for files with no cover
  regions.json                       the regions of each country (loaded once, while there are none)
  admins.json                        admin users, what each can see, and who the contacts are
  site-text.json                     the standard wording of the public site (headings, buttons, messages)
  shared/                            logos (a light and a dark version per brand, plus mSupply) and contact photos
  marcone-appliance-parts/           10 campaigns from the old static library
    manifest.json                    one item per file: slug, name, description, tags, dates, links, pdf, cover, keywords
    pdfs/  covers/
  marcone-plumbing/                  drop-in: no files of its own yet; it shares the Plumbmaster brochure and the GE guide
  plumbmaster/                       the Plumbmaster facility brochure
  wolverine-brass/                   the WB press fittings brochure
  ge-plumbing/                       the GE water heater guide, also under Marcone Plumbing
```

A brand in `brands.json` carries:
- `countries`: **required**, `["US"]`, `["CA"]` or both. The seeder creates the Country rows (US, Canada) first and links them.
- `logo`: the logo for light backgrounds (page hero).
- `logoOnDark`: the light-ink logo for the dark header bar. Leave it out and the header shows the brand name instead.
- `theme`: only the colors that differ from the preset, as hex codes.

Every item may carry:
- `brands`: brand slugs it belongs to. **Leave it empty and give `vendors` instead for a vendor-owned file.**
- `countries`: where the file applies. Left out, the seeder reads "US" or "Canada" off the item's tags; with neither, the file applies to every country its brands operate in.
- `regions`: region names (`["Southwest"]`), from `regions.json`. Leave it out when the file covers the whole country; there is no "National" tag.
- `vendors`: vendor names on the file. Several are allowed, so one search for a vendor finds all of its files.
- `was`: the earlier `description` and `tags` of an entry that changed. The next seed replaces them on a file that still has exactly those; anything an admin edited stays.
- `category`: the vertical, when no brand settles it (a vendor-owned file).
- `keywords`: product phrases ("4ft drain hose"). The worker adds what it finds in the PDF to whatever is listed here.

`seed/` is mounted into the cms and seed containers, so files added there are picked up without rebuilding the images. The ingest script writes these entries for you (`docs/ingest.md`).

## Admin users and contacts

`seed/admins.json` is the list of people who run the library:

| Login | Sees |
|---|---|
| `test@msupply.com` | everything. This is the admin: they decide what everyone else can see |
| `ryan.peterson@marcone.com` | only Appliance: its brands, vendors, files and requests |

```json
{
  "email": "ryan.peterson@marcone.com",
  "firstName": "Ryan",
  "lastName": "Peterson",
  "title": "Senior Marketing Coordinator",
  "photo": "shared/ryan-peterson.png",
  "access": { "verticals": ["appliance"], "brands": [] },
  "contactFor": ["appliance", "plumbing", "hvac"]
}
```

- Each entry becomes a **Strapi admin user** (password from `SEED_ADMIN_PASSWORD`, `Password123` by default; a user that already exists keeps the password it has).
- `"superAdmin": true` sees everything and gives others access. Anyone else gets the **Brand Admin** role and a **Brand access** row with the verticals and brands in `access` (`docs/tenancy.md`).
- `access` is only the start. After that the admin decides: seeding again never changes the role or access of someone who has them. A reset does start over from this file.
- `contactFor` lists the verticals whose contact this person is, and makes a **Contact** row with the same details, which is who "Can't find what you need?" writes to. It gives no access. `title` and `photo` are for that form.

Set `CONTACT_EMAIL` to catch verticals that have no contact yet; without both, the modal says no contact is set.

The seeded passwords are for demo and review only. Change them before anything real.

## Site text

`seed/site-text.json` holds all the standard wording of the public site. Each entry becomes a **Site text** row, which admins edit in Strapi. The web app has no wording of its own, so this is not demo content: rows that are missing are added every time the cms starts, in production too. What an admin wrote is never overwritten. To change a standard text for sites that already run, put the old wording in a `was` list beside the new `text`: rows that still say exactly that move to the new text on the next start, and edited rows stay. Keys the site no longer uses go in the `removed` list, which deletes their rows.

To add wording: add the key here, then use `t("the.key")` in `apps/web`. A test (`packages/shared/src/site-text.test.ts`) fails when the site asks for a key that is not in the file, or the file has one the site never uses.

## How it behaves
- Runs as the one-shot `seed` service when you ask for it: `./seed.sh`, or `docker compose run --rm seed` (`apps/cms/scripts/seed.js` -> `apps/cms/src/seed/index.ts`). Nothing is loaded by `docker compose up`.
- **Idempotent**: an asset whose slug already exists is skipped (or, if the manifest lists an extra brand, linked to it). Brands that exist are left alone. Running twice creates nothing new.
- PDFs and covers are uploaded through Strapi's normal upload path, so the worker then extracts text, part numbers and page images exactly as for real uploads. Appliance Parts fills in over a minute or two.
- Old campaign ids are kept as slugs, so old share links keep their ids (`/brand/marcone-appliance-parts/assets/2026-install-flyer`).
- Mapping from the old data: categories become **tags**, countries and regions their own fields, start/end dates become the schedule, email links become **links** (with their pasted text so they are searchable). Campaigns with a PDF are `pdf` assets (any email link sits beside the PDF), the rest are `link` assets. Ended campaigns show with an Archived badge.

## Adding Plumbing content
See `seed/marcone-plumbing/README.md`. Add PDFs and manifest items, then run `./seed.sh` again. An item can belong to several brands (`"brands": ["marcone-plumbing", "marcone-appliance-parts"]`).

## Regenerating the Appliance Parts bundle
It was generated from `legacy/campaign-library/data/assets.js` and its `assets/` folder by a one-off script (not kept). To add a campaign later, either add an item to `manifest.json` or create it in the Strapi admin (production does not use the seed at all).

## Starting over in development
```
./reset.sh          # or: docker compose run --rm reset
```
Deletes every asset, user request, tag, vendor, brand access row, brand, vertical, contact, country, region and site text (admin edits to the wording included), clears the search tables, then seeds again from `seed/`. The database, the admin users and the uploaded files stay, but what each person can see goes back to `seed/admins.json`. It only runs with `SEED_RESET=true`, which that service sets, so it cannot fire in production.

Use `docker compose down -v` instead when the database schema itself changed (new fields or collections): that removes the volumes, and the next `up` builds and seeds from scratch.

## Seeding from the command line
`pnpm --filter @msupply/cms seed` loads Strapi, runs the seed and exits (see `docs/run-on-laptop.md`). Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to also create a demo super admin when none exists (reviews only).

## Seeding inside the Docker container
`docker compose exec -e SEED_DEMO=true cms node scripts/seed.js` loads Strapi in the running container, runs the seed and exits (prints the real error on failure). `./seed.sh` does the same in a throwaway container.
