// Built-in sample data for running the frontend with no backend (VITE_USE_MOCK=true). It mirrors the shapes of the real
// API and a few of the seeded items, including a vendor-owned flyer (GE Plumbing) that belongs to no brand.
import { CONTENT_TYPES, contentTypeOf, countStatuses, isListed, liveStatus, normalizeText, statusGroup, type ApiAssetCard, type ApiAssetDetail, type ApiBrand, type ApiCategory, type ApiFacet, type ApiList, type ApiPageManifest, type ApiScope, type ApiSiteText, type ApiUnavailable, type ApiVendor } from "@msupply/shared";
import type { ListParams, Scope } from "./client";

const logo = { url: "/marcone-logo-light.svg" };          // for light backgrounds (the page hero)
const logoOnDark = { url: "/marcone-logo-on-dark.svg" };  // for dark backgrounds (the header bar)
const US = { code: "US", name: "United States" };
const CA = { code: "CA", name: "Canada" };

// the contact behind "Cannot find what you need?" (seeded from seed/admins.json in the real stack)
const contact = { email: "ryan.peterson@marcone.com", firstName: "Ryan", lastName: "Peterson", title: "Senior Marketing Coordinator", photo: null };

const brands: ApiBrand[] = [
  {
    slug: "marcone-appliance-parts", name: "Marcone Appliance Parts", displayName: "Marcone Appliance Parts", category: { slug: "appliance", name: "Appliance", sortOrder: 1 },
    tagline: "Literature, flyers and campaigns for appliance parts", description: "Flyers, price lists and customer emails for Marcone Appliance Parts.",
    siteTitle: "Marcone Appliance Parts Library", logo, logoOnDark, favicon: { url: "/favicon.ico" }, themePreset: "marcone", theme: { headerBg: "#1C1917" }, countries: [US, CA],
    attributes: [],
    noindex: true, contact,
  },
  {
    slug: "marcone-plumbing", name: "Marcone Plumbing", displayName: "Marcone Plumbing", category: { slug: "plumbing", name: "Plumbing", sortOrder: 2 },
    tagline: "Plumbing catalogs and flyers", description: "Catalogs and flyers for Marcone Plumbing.",
    siteTitle: "Marcone Plumbing Library", logo, logoOnDark, favicon: { url: "/favicon.ico" }, themePreset: "marcone", theme: { headerBg: "#1C1917" }, countries: [US],
    attributes: [],
    noindex: true, contact,
  },
  {
    slug: "plumbmaster", name: "Plumbmaster", displayName: "Plumbmaster", category: { slug: "plumbing", name: "Plumbing", sortOrder: 2 },
    tagline: "Plumbmaster brochures and flyers", description: "National brochures and flyers for Plumbmaster.",
    siteTitle: "Plumbmaster Library", logo: { url: "/plumbmaster-logo.png" }, logoOnDark: { url: "/plumbmaster-logo-on-dark.png" }, favicon: { url: "/favicon.ico" }, themePreset: "marcone", countries: [US],
    theme: { primary: "#15639B", primaryHover: "#0F4E7B", accent: "#3FA9E0", headerBg: "#0B2538", headerText: "#FFFFFF", text: "#28313A" },
    attributes: [], noindex: true, contact,
  },
  {
    slug: "wolverine-brass", name: "Wolverine Brass", displayName: "Wolverine Brass", category: { slug: "plumbing", name: "Plumbing", sortOrder: 2 },
    tagline: "Wolverine Brass brochures and flyers", description: "National brochures and flyers for Wolverine Brass.",
    siteTitle: "Wolverine Brass Library", logo: { url: "/wolverine-brass-logo.png" }, logoOnDark: { url: "/wolverine-brass-logo-white.png" }, favicon: { url: "/favicon.ico" }, themePreset: "marcone", countries: [US],
    theme: { primary: "#F26522", primaryHover: "#E0571A", primaryText: "#FFFFFF", link: "#C2410C", accent: "#F26522", headerBg: "#3F3F3F", headerText: "#FFFFFF", text: "#3F3F3F" },
    attributes: [], noindex: true, contact,
  },
];

const vendors: Omit<ApiVendor, "brands">[] = [
  { slug: "ge-plumbing", name: "GE Plumbing", category: { slug: "plumbing", name: "Plumbing" }, brand: null, count: 1 },
  { slug: "whirlpool", name: "Whirlpool", category: { slug: "appliance", name: "Appliance" }, brand: null, count: 0 },
];

function pageSvg(title: string, n: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100"><rect width="850" height="1100" fill="#fff"/><rect x="0" y="0" width="850" height="140" fill="#404040"/><text x="48" y="88" font-family="Arial" font-size="44" font-weight="700" fill="#fff">marcone</text><text x="48" y="260" font-family="Arial" font-size="46" font-weight="700" fill="#D9202C">${title.replace(/&/g, "and").replace(/</g, "")}</text><text x="48" y="330" font-family="Arial" font-size="26" fill="#444">Sample page ${n}</text><rect x="48" y="400" width="754" height="560" rx="16" fill="#f3f4f6"/><text x="425" y="1040" text-anchor="middle" font-family="Arial" font-size="24" fill="#777">${n}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const ref = (slug: string) => ({ slug, name: brands.find((b) => b.slug === slug)?.displayName ?? slug });

/** Every country covered by the given brands, in a fixed order. */
const allCountries = (slugs: string[]) => {
  const codes = new Set(slugs.flatMap((s) => brands.find((b) => b.slug === s)?.countries ?? []).map((c) => c.code));
  return [US, CA].filter((c) => codes.has(c.code));
};

interface MockAsset extends ApiAssetDetail { _pages: number; _archived: boolean; _category: string }
const mk = (slug: string, name: string, over: Partial<MockAsset>): MockAsset => ({
  slug, displayName: name, description: "", kind: "pdf", vendors: [], brands: [ref("marcone-appliance-parts")], keywords: [], departments: [], tags: ["Flyer"], countries: ["US"], regions: [],
  cover: { url: pageSvg(name, 1) }, pageCount: 6, startDate: null, endDate: null, liveStatus: "live", links: [], pdfUrl: "#",
  _pages: 6, _archived: false, _category: "appliance", ...over,
});

const assets: MockAsset[] = [
  mk("2026-install-flyer", "2026 Install Flyer", { description: "Install parts price list, good through December 31, 2026.", departments: ["Sales"], tags: ["Flyer"], startDate: "2026-06-01", endDate: "2026-12-31", _pages: 4 }),
  mk("r600a-in-stock", "R600a In Stock", { description: "ChemPenn R-600a refrigerant is in stock and ready to ship.", departments: ["Sales"], tags: ["Flyer"], startDate: "2026-08-13", _pages: 1 }),
  mk("holiday-shipping-update", "Holiday Shipping Update", { description: "Holiday shipping schedule and cutoff reminders.", departments: ["Operations"], tags: [], startDate: "2026-11-01", endDate: "2027-01-07", _pages: 1 }),
  mk("houston-ship-out-branch", "Houston Ship Out Branch", { description: "Marcone Houston-Vantage is now a full ship-out location.", departments: ["Branch", "Operations"], tags: [], regions: [{ slug: "southwest", name: "Southwest", country: US }], startDate: "2026-11-30", endDate: "2026-12-14", links: [{ url: "https://example.com/email", label: "Email" }] }),
  mk("mymarcone-next-customer-beta-launch", "myMarcone NEXT Customer Beta Launch", { description: "Customers are invited to join the myMarcone NEXT beta.", departments: [], tags: ["Industry", "Digital"], kind: "link", startDate: "2026-11-06", links: [{ url: "https://example.com/beta", label: "Email" }], pageCount: null, _pages: 0 }),
  mk("plumbmaster-facility-brochure", "Plumbmaster Facility Brochure", { description: "National brochure for the Plumbmaster brand.", departments: [], tags: ["Brochure"], brands: [ref("plumbmaster"), ref("marcone-plumbing"), ref("wolverine-brass")], vendors: ["Sloan", "Speakman", "Chicago Faucets", "Delta", "Moen"].map((name) => ({ name, slug: name.toLowerCase().replace(/ /g, "-") })), _category: "plumbing", keywords: ["facility brochure"], _pages: 16 }),
  mk("wb-press-fittings-brochure", "WB Press Fittings Brochure", { description: "National brochure for Wolverine Brass press fittings.", departments: [], tags: ["Brochure"], brands: [ref("wolverine-brass"), ref("plumbmaster")], _category: "plumbing", keywords: ["press fittings", "4ft drain hose"], _pages: 12 }),
  // vendor-owned: no brand at all, shown on the Plumbing vertical page and the GE Plumbing vendor page
  mk("2026-ge-electric-water-heater-product-guide", "2026 GE Electric Water Heater Product Guide", { description: "GE 2026 electric water heater product guide.", departments: [], tags: ["Product Guide"], brands: [], vendors: [{ name: "GE Plumbing", slug: "ge-plumbing" }], _category: "plumbing", keywords: ["electric water heater", "50gal electric water heater"], _pages: 11 }),
  // Canada: shows the country selector and the Canadian regions at work
  mk("canada-holiday-shipping-update", "Canada Holiday Shipping Update", { description: "Holiday shipping schedule for Canadian branches.", departments: ["Operations"], tags: [], countries: ["CA"], startDate: "2026-11-01", endDate: "2027-01-07", _pages: 1 }),
  mk("reliable-outage-email", "Reliable Outage Email", { description: "Sent in English and French; the French version is for Quebec.", departments: [], tags: ["Industry"], kind: "link", regions: [{ slug: "quebec", name: "Quebec", country: CA }], countries: ["CA"], startDate: "2026-10-30", links: [{ url: "https://example.com/fr", label: "French" }], pageCount: null, _pages: 0 }),
].map((a) => ({ ...a, liveStatus: liveStatus({ status: "published", startDate: a.startDate, endDate: a.endDate, archived: a._archived }) }));

const categories: Omit<ApiCategory, "count">[] = [
  { slug: "appliance", name: "Appliance", description: "Appliance parts and related businesses", sortOrder: 1, contact, brands: brands.filter((b) => b.category?.slug === "appliance").map((b) => ({ slug: b.slug, displayName: b.displayName })), vendors: vendors.filter((v) => v.category?.slug === "appliance").map((v) => ({ slug: v.slug, name: v.name })) },
  { slug: "plumbing", name: "Plumbing", description: "Plumbing products and related businesses", sortOrder: 2, contact, brands: brands.filter((b) => b.category?.slug === "plumbing").map((b) => ({ slug: b.slug, displayName: b.displayName })), vendors: vendors.filter((v) => v.category?.slug === "plumbing").map((v) => ({ slug: v.slug, name: v.name })) },
];

const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 60));

function facet(list: MockAsset[], pick: (a: MockAsset) => (string | null | undefined)[]): ApiFacet[] {
  const m = new Map<string, number>();
  list.forEach((a) => new Set(pick(a).filter(Boolean) as string[]).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
  return [...m.entries()].map(([value, count]) => ({ value, label: value, count })).sort((a, b) => a.label.localeCompare(b.label));
}

const inScope = (a: MockAsset, s: Scope) =>
  s.kind === "brand" ? a.brands.some((b) => b.slug === s.slug)
  : s.kind === "category" ? a._category === s.slug
  : a.vendors.some((v) => v.slug === s.slug);

const filesIn = (s: Scope) => assets.filter((a) => isListed(a.liveStatus) && inScope(a, s)).length;

interface SiteTextFile { sections: { texts: { key: string; text: string }[] }[] }

export const mockApi = {
  /** Straight from the seed bundle. A glob, so a build without the seed/ folder (the web image) still works. */
  async getSiteText(): Promise<ApiSiteText> {
    const [load] = Object.values(import.meta.glob<SiteTextFile>("../../../../seed/site-text.json", { import: "default" }));
    const file = await load?.();
    return { data: Object.fromEntries((file?.sections ?? []).flatMap((s) => s.texts.map((t) => [t.key, t.text]))), meta: { uiLink: true } };
  },
  listBrands: () => delay(brands.map((b) => ({ ...b, count: filesIn({ kind: "brand", slug: b.slug }) }))),
  getBrand: (slug: string) => delay(brands.find((b) => b.slug === slug) ?? null),
  listCategories: () => delay(categories.map((c) => ({ ...c, count: filesIn({ kind: "category", slug: c.slug }) }))),
  listVendors: () => delay(vendors.map((v) => ({ ...v, brands: [...new Map([...(v.brand ? [v.brand] : []), ...assets.filter((a) => isListed(a.liveStatus) && inScope(a, { kind: "vendor", slug: v.slug })).flatMap((a) => a.brands.map((b) => ({ slug: b.slug, displayName: b.name })))].map((b) => [b.slug, b])).values()] }))),

  getScope(scope: Scope): Promise<ApiScope | null> {
    if (scope.kind === "brand") {
      const b = brands.find((x) => x.slug === scope.slug);
      return delay(b ? { kind: "brand", slug: b.slug, name: b.displayName, description: b.description, category: b.category ? { slug: b.category.slug, name: b.category.name } : null, brands: [], contact: b.contact ?? null, countries: b.countries } : null);
    }
    if (scope.kind === "category") {
      const c = categories.find((x) => x.slug === scope.slug);
      return delay(c ? { kind: "category", slug: c.slug, name: c.name, description: c.description, category: { slug: c.slug, name: c.name }, brands: c.brands, contact, countries: allCountries(c.brands.map((x) => x.slug)) } : null);
    }
    const v = vendors.find((x) => x.slug === scope.slug);
    return delay(v ? { kind: "vendor", slug: v.slug, name: v.name, description: null, category: v.category, brands: v.brand ? [v.brand] : [], contact, countries: allCountries(v.brand ? [v.brand.slug] : categories.find((c) => c.slug === v.category?.slug)?.brands.map((b) => b.slug) ?? []) } : null);
  },

  listScope(scope: Scope, p: ListParams): Promise<ApiList<ApiAssetCard>> {
    const mine = assets.filter((a) => inScope(a, scope) && isListed(a.liveStatus));
    const wanted = (a: MockAsset) => !p.status?.length || p.status.includes(statusGroup(a.liveStatus));
    const q = p.q?.trim() ? normalizeText(p.q) : "";
    const country = (p.country ?? "").toUpperCase();
    const pass = (a: MockAsset, skip?: "vendor" | "department" | "tag" | "region" | "brand" | "country" | "content") =>
      (skip === "content" || !p.content?.length || p.content.includes(contentTypeOf(a.kind))) &&
      (!q || normalizeText([a.displayName, a.description, ...a.departments, ...a.tags, ...a.regions.map((r) => r.name), ...a.keywords, ...a.vendors.map((v) => v.name), ...a.brands.map((x) => x.name)].join(" ")).includes(q)) &&
      (skip === "vendor" || !p.vendor?.length || a.vendors.some((v) => p.vendor!.includes(v.name))) &&
      (skip === "brand" || !p.brand?.length || a.brands.some((x) => p.brand!.includes(x.name))) &&
      (skip === "department" || !p.department?.length || a.departments.some((d) => p.department!.includes(d))) &&
      // a file with no country applies everywhere
      (skip === "country" || !country || !a.countries.length || a.countries.includes(country)) &&
      (skip === "region" || !p.region?.length || a.regions.some((r) => p.region!.includes(r.slug))) &&
      (skip === "tag" || !p.tag?.length || a.tags.some((t) => p.tag!.includes(t)));
    const rows = mine.filter((a) => pass(a) && wanted(a));
    const base = mine.filter((a) => pass(a));
    const page = p.page ?? 1, size = p.pageSize ?? 24;
    return delay({
      data: rows.slice((page - 1) * size, page * size).map(({ _pages, _archived, _category, pdfUrl, ...card }) => card),
      meta: {
        total: rows.length, page, pageSize: size,
        facets: {
          // like the server: each group ignores its own choice, so ticking one region keeps the others listed
          vendors: facet(mine.filter((a) => pass(a, "vendor")), (a) => a.vendors.map((v) => v.name)),
          departments: facet(mine.filter((a) => pass(a, "department")), (a) => a.departments),
          tags: facet(mine.filter((a) => pass(a, "tag")), (a) => a.tags),
          regions: [...new Map(mine.flatMap((a) => a.regions).map((r) => [r.slug, r])).values()].filter((r) => !country || r.country.code === country)
            .map((r) => ({ value: r.slug, label: r.name, country: r.country, count: mine.filter((a) => pass(a, "region") && a.regions.some((x) => x.slug === r.slug)).length })).filter((f) => f.count > 0),
          brands: scope.kind === "brand" ? [] : facet(mine.filter((a) => pass(a, "brand")), (a) => a.brands.map((x) => x.name)),
          contentTypes: CONTENT_TYPES.map((c) => ({ value: c.value, label: c.label, count: mine.filter((a) => pass(a, "content") && contentTypeOf(a.kind) === c.value).length })).filter((f) => f.count > 0),
          // the country bar reflects the page as it first loads
          countries: [US, CA].map((c) => ({ value: c.code, label: c.name, count: mine.filter(wanted).filter((a) => !a.countries.length || a.countries.includes(c.code)).length })).filter((f) => f.count > 0),
        },
        statusCounts: countStatuses(base.map((a) => a.liveStatus)),
      },
    });
  },

  listAssets(brand: string, p: ListParams) { return this.listScope({ kind: "brand", slug: brand }, p); },

  async getAsset(brand: string | null, slug: string): Promise<ApiAssetDetail | ApiUnavailable> {
    const a = assets.find((x) => x.slug === slug && (!brand || x.brands.some((y) => y.slug === brand)));
    if (!a) return delay({ unavailable: true, reason: "not_found" } as ApiUnavailable);
    if (!isListed(a.liveStatus)) return delay({ unavailable: true, reason: "not_found" } as ApiUnavailable);
    return delay(a);
  },

  getPages(_brand: string | null, slug: string): Promise<ApiPageManifest> {
    const a = assets.find((x) => x.slug === slug);
    const n = a?._pages ?? 0;
    return delay({
      pageCount: n,
      pages: Array.from({ length: n }, (_, i) => ({ page: i + 1, src: pageSvg(a!.displayName, i + 1), thumb: pageSvg(a!.displayName, i + 1), large: pageSvg(a!.displayName, i + 1), width: 850, height: 1100 })),
    });
  },

  downloadUrl: (_b: string | null, _s: string) => "#",

  submitRequest: (input: { email: string; message: string }) => delay(input.email && input.message ? ({ ok: true } as const) : ({ error: "Please fill in your email and message." } as const)),
};
