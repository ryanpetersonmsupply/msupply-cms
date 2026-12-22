# Marcone Plumbing seed folder (drop-in)

This brand has no files of its own yet; it shows two shared files, the Plumbmaster facility brochure (`seed/plumbmaster`) and the GE guide (`seed/ge-plumbing`). When Marcone Plumbing PDFs and links are ready:

1. Put each PDF in `pdfs/` and, optionally, a cover image in `covers/` (otherwise the worker makes the cover from page 1).
2. Add an item to `manifest.json`, for example:

```json
{
  "slug": "wolverine-brass-faucet-shower-collection-2026",
  "displayName": "Wolverine Brass Faucet and Shower Collection 2026",
  "description": "Full line catalog.",
  "kind": "pdf",
  "brands": ["marcone-plumbing"],
  "type": "Catalog",
  "vendor": "Wolverine Brass",
  "tags": ["Faucets", "Showers"],
  "startDate": "2026-12-01T00:00:00",
  "endDate": null,
  "archived": false,
  "pdf": "pdfs/wolverine-brass-faucet-shower-collection-2026.pdf",
  "cover": null,
  "links": []
}
```

3. Restart the `cms` service with `SEED_DEMO=true` (see `docs/seeding.md`). Existing items are skipped; new ones are created, uploaded, and processed by the worker (text, part numbers, page images).

An item can belong to several brands: `"brands": ["marcone-plumbing", "marcone-appliance-parts"]`.