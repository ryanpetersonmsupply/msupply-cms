# Architecture

```
                    browser
                       |
                    [ Caddy ]  HTTPS, one public entry point
      /api/*   /admin*  /media/*   everything else   (link-preview bots -> /api/og)
         |        |        |              |
       [ cms: Strapi 5 ]  [MinIO]       [ web: nginx + React SPA ]
         |   \               ^
         |    \ enqueue      | page images, covers, PDFs
     [Postgres]  \           |
     (content,    [ pg-boss queue, same Postgres ]
      lib_page_text,           |
      lib_sku)           [ worker: poppler + sharp ]
```

## Collections (Strapi)
**The hierarchy**: **Category** (a vertical such as Appliance or Plumbing) has many **Brands** (business units); a Brand sits under exactly one Category and **owns its tags**; **Assets** belong to one or many brands.

| Collection | What it is |
|---|---|
| **Category** | Master category / vertical: Appliance, Plumbing. Groups brands. |
| **Brand** | A business unit and its site identity (`/brand/<slug>`): theme options, the tags it owns, attribute rows, logo, switches (Show archived, Noindex, Active). Sits under one Category. |
| **Asset** | One library item (a `pdf` or `link`). Belongs to one or many brands; has a vertical (Category), vendor, asset type, tags, schedule, archive flag, publish status, the PDF, cover, links, counters, and its own PDF processing state (queued, processing, done, failed, pages done, where the page images are). |
| **Tag** | A label **owned by one brand**. The same word under two brands is two separate tags. An asset only ever shows the tags of the brand it is viewed under. |
| **Vendor** | A company whose files the library carries (GE Plumbing, Whirlpool, Delta). It can **own** a file: a vendor flyer needs no brand at all. Optionally tied to a vertical and to a brand. An asset can carry several vendors, so searching one vendor finds every file it is on. A vendor is never a brand. |
| **Asset type** | Kind of document (Flyer, Brochure, Product Guide ...), per vertical. |
| **User request** | Every request a visitor sends (a copy of an asset, a quote, a new asset, anything else): brand, optional asset, type, name, email, company, phone, message, status (new, in progress, done, spam), admin note. Submitted through `POST /api/brands/:brand/requests` from the request forms. |
| **Brand access** | Which admin user (by email) can see which verticals and brands. |
| **Product** | Empty, reserved for part-number popups (Phase 2). |

Reusable rows: **Attribute** (a brand page info row) and **Link** (an external link on an asset, with optional pasted text for search).

`lib_page_text` and `lib_sku` are plain tables (not Strapi types) holding per-page text and part numbers. The worker writes them; the public API reads them. They are not Strapi types because Strapi's schema sync would remove the generated `tsvector` column.

## Public rule
An asset is public when `published AND (no start or start passed) AND (no end or end not passed) AND not archived` (`packages/shared/src/live-status.ts`). A brand with `showArchived = true` also lists and opens ended/archived assets under an Archived filter (the Appliance Parts demo uses this); drafts and scheduled assets are never public. A deleted asset's old link shows the "no longer available" page (it simply is not found).

## Flow of a PDF
1. An admin uploads a PDF into the Asset's `pdf` field (or replaces it).
2. The Asset lifecycle gives the upload the next version number, marks the asset `queued` and queues a job.
3. The worker downloads the PDF, extracts text per page, part numbers and product phrases (saved on the asset as `keywords`), renders WebP pages and thumbnails, makes the cover, writes search rows, then marks the asset `done` (unless a newer upload has replaced it) and removes older text.
4. The page manifest and search use only the latest finished version. The slug and URL never change. Older PDFs stay in storage.

## URLs
`/` home (verticals, their brands, their vendors) · `/brand/:brand` brand page (`?q=&vendor=&type=&tag=&brand=&status=&page=`) · `/category/:category` a whole vertical · `/vendor/:vendor` one vendor · `/...​/assets/:slug` viewer (`?page=12`) · `/brand/:brand/unavailable`. API under `/api/categories`, `/api/vendors`, `/api/brands/...` and `/api/assets/:slug` (plus `POST /brands/:brand/requests`). Files under `/media/...` (MinIO bucket). See `docs/browse.md`.

## Search
Exact normalised part number first, then the asset's own words (name, description, vendors, brands, type, tags, link text) and the product phrases pulled from the file ("4ft drain hose"), then Postgres full-text on page text with page numbers. Measurements are compared without their spaces, so "4 ft", "4-ft" and "4ft" all match. All scoped to one brand. Behind a single function (`runSearch` in `apps/cms/src/api/library/services/library.ts`) so Meilisearch can replace it later.

## Known limits (first release)
- Listing and filtering for a brand happens in memory in the API (fine for hundreds of assets per brand; move to SQL if it grows to thousands).
- The request form has a hidden honeypot field and a small per-address limit; add rate limiting at the reverse proxy before a wide public launch. Requests are stored, not emailed.
- The S3 bucket is public-read, so previous PDF versions are "not listed" rather than technically private.
- Views and downloads are simple counters on the asset; there is no per-visit analytics yet.
- Favourites from the old site are not carried over yet.