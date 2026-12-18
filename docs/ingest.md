# Adding files: the ingest script

Two ways in. Both end up in the same place, and both extract the same things.

## 1. The Strapi admin (one file, by hand)
Create the Asset, choose its vertical, brands and/or vendors, drag the PDF in, save. The worker then reads the PDF and
fills in the page images, the page text, the part numbers and the **product phrases** ("4ft drain hose") by itself.

## 2. The ingest script (a folder of PDFs at once)
Drop the PDFs into `inbox/` and run:

```
docker compose run --rm --no-deps worker node dist/ingest.js /inbox --brand marcone-plumbing
```

For each PDF it reads three things:

| Source | What it takes |
|---|---|
| **File name** | display name, slug, the year, and the kind of document (Brochure, Flyer, Product Guide, Price List, Catalog, Spec Sheet) |
| **PDF metadata** (`pdfinfo`) | title, author, subject (used as the description), keywords, created date, page count |
| **The text** | product phrases such as "4ft drain hose" or "50gal electric water heater", phrases that repeat ("press fittings"), part numbers, and which known brands or vendors from `seed/brands.json` are named |

It writes the entry into `seed/<folder>/manifest.json` and copies the PDF to `seed/<folder>/pdfs/`. Then load it:

```
docker compose run --rm seed
```

The entry's `keywords` are stored on the asset and searched like its name and description, so a visitor who types
`4 ft drain hose`, `4-ft drain hose` or `4ft drain hose` finds the same file. (Measurements are compared without their
spaces, so all three spellings match.)

### Options
| Option | What it does |
|---|---|
| `--brand a,b` | brand slugs the file belongs to (otherwise guessed from the names in `seed/brands.json`) |
| `--vendor "GE Plumbing,Whirlpool"` | vendors on the file. A file with vendors and **no** brand is vendor-owned: it shows on its vertical page and on the vendor page |
| `--category plumbing` | the vertical, when neither a brand nor a vendor settles it |
| `--type Flyer` | overrides the kind of document read from the file name |
| `--folder NAME` | which `seed/<folder>` to write to (default: the first brand, else the first vendor) |
| `--dry-run` | prints the JSON it would write and changes nothing |

The script prints the full JSON for every file, so you can check what it found before seeding.

## What a manifest entry looks like
```json
{
  "slug": "2026-ge-electric-water-heater-product-guide",
  "displayName": "2026 GE Electric Water Heater Product Guide",
  "kind": "pdf",
  "category": "plumbing",
  "brands": [],
  "vendors": ["GE Plumbing"],
  "type": "Product Guide",
  "pdf": "pdfs/2026-ge-electric-water-heater-product-guide.pdf",
  "keywords": ["50gal electric water heater", "electric water heater"]
}
```
`brands` empty plus a vendor means the vendor owns the file. Re-running the script on the same PDF updates the entry and
keeps any keywords you added by hand.