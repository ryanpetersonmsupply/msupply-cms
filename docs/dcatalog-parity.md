# DCatalog feature map

Reference: the DCatalog feature list. The first release is the core library for both brands plus the foundations that make later phases additive.

| DCatalog feature | Phase | How it lands here |
|---|---|---|
| PDF to interactive flipbook | **First release** | Worker pre-renders WebP pages; `react-pageflip` viewer (two-page spread on desktop, single page swipe on mobile, thumbnails, page jump, zoom) |
| Branded catalogs | **First release** | Brand theme options and logo; the viewer uses the brand theme |
| Search inside catalogs; "Virtual Cross-search Library" | **First release** | Per-page full-text and exact part-number search across a brand's assets, with page hits |
| Share links, masked/clean URL, link previews | **First release** | Stable slugs, `?page=`, `/api/og` for Teams/Outlook/Slack |
| Download original PDF | **First release** | Download button |
| Engagement tracking | **First release (data)** | `Event` table from day one |
| Embed in a web page; QR code | Phase 2 | `/embed/:brand/:slug` iframe route plus embed-code and QR generator |
| Links, GIFs, video on pages | Phase 2 | a Hotspot type (to be added) plus viewer overlays and a draw-on-page admin plugin |
| Product popups, product data, shoppable | Phase 2 | `Product` table from CSV, SKU hotspots, links to my.marcone.com |
| Quote list / cart, quote and order requests | Phase 2 | extends the existing `User request` collection (quote type), plus email and webhook |
| Analytics dashboard | Phase 2 | Charts from `Event` in a custom admin page |
| ADA-friendly | Phase 2 | Extracted page text as an accessible text layer, alt text on pages |
| Stitchbook (custom catalog from several) | Phase 3 | `Collection` of (asset, page) references |
| Catalog automation, PIM/ERP/DAM sync, price lists, templates | Phase 3 | Product import jobs and connectors |
| Login portal, secure documents, SSO/SAML, MFA, dealer portals, tiered pricing | Phase 3 | `visibility` on Asset (public only now), Microsoft 365 sign-in, customer accounts |
| User management with capabilities | Phase 3 | Brand-scoped roles beyond one level |
| AI search and chat over catalogs | Phase 3 | Retrieval over stored page text with Claude; also the parked AI suggestions for names, vendors, types, tags, SKUs |
| Catalog sites | Covered | The brand page |

Foundations in place: `User request` collection, view counters, an empty `Product` type, an embed-friendly viewer component, the per-page image manifest and stored text.
