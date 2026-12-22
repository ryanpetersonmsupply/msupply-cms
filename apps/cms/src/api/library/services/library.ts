import {
  isListed, liveStatus, looksLikeSku, normalizeSku, normalizeText, validateThemeTokens,
  COUNTRIES, CONTENT_TYPES, contentTypeOf, STATUS_GROUPS, statusGroup, countStatuses,
  type ApiAssetCard, type ApiAssetDetail, type ApiBrand, type ApiCountryRef, type ApiFacet, type ApiFacets, type ApiMedia, type ApiPageManifest, type ApiContact, type ApiRegion, type ApiScope, type ApiSearchHit, type ApiVendor, type LiveStatus,
} from "@msupply/shared";

const A = "api::asset.asset";
const B = "api::brand.brand";
const C = "api::category.category";
const R = "api::user-request.user-request";
const V = "api::vendor.vendor";
const TEXT = "api::site-text.site-text";
/** Falls back to CONTACT_EMAIL (compose default) when a vertical has no contact set, so the form always has somewhere to go. With no name, the form shows the "contact.team" site text. */
function toContact(c: any): ApiContact | null {
  if (!c?.email) {
    const fallback = String(process.env.CONTACT_EMAIL || "").trim();
    return fallback ? { email: fallback, firstName: "", lastName: null, title: null, photo: null } : null;
  }
  return { email: c.email, firstName: c.firstName, lastName: c.lastName ?? null, title: c.title ?? null, photo: media(c.photo) };
}

/** What a list is about: one brand, one vertical (Appliance, Plumbing ...) or one vendor (GE Plumbing, Whirlpool ...). */
export type ScopeRef = { kind: "brand" | "category" | "vendor"; slug: string };

const PAGE_SIZE_MAX = 60;
const csv = (v: unknown): string[] => (typeof v === "string" && v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const pad = (n: number) => String(n).padStart(4, "0");

type Unavailable = { unavailable: true; reason: "not_found" | "archived" | "expired" | "deleted" };

function media(m: any): ApiMedia | null {
  if (!m?.url) return null;
  return { url: m.url, width: m.width ?? null, height: m.height ?? null, alt: m.alternativeText ?? null };
}

/** Country rows to the API shape, in the order of COUNTRIES so the selector always reads the same way. */
function toCountries(list: any): ApiCountryRef[] {
  const codes = new Set((list ?? []).map((c: any) => String(c.code || "").toUpperCase()).filter(Boolean));
  return COUNTRIES.filter((c) => codes.has(c.code)).map((c) => ({ code: c.code, name: c.name }));
}

/** Every country covered by a list of brands, de-duplicated. */
function unionCountries(brands: any[]): ApiCountryRef[] {
  return toCountries((brands ?? []).flatMap((b: any) => b.countries ?? []));
}

function toApiBrand(b: any): ApiBrand {
  return {
    slug: b.slug, name: b.name, displayName: b.displayName || b.name, tagline: b.tagline ?? null, description: b.description ?? null,
    siteTitle: b.siteTitle ?? null, logo: media(b.logo), logoOnDark: media(b.logoOnDark), favicon: media(b.favicon),
    countries: toCountries(b.countries),
    category: b.category ? { slug: b.category.slug, name: b.category.name, sortOrder: b.category.sortOrder ?? 0 } : null,
    contact: toContact(b.category?.contact), // requests go to the vertical's contact
    themePreset: b.themePreset || "marcone", theme: validateThemeTokens(b.theme).tokens,
    attributes: (b.attributeItems ?? []).map((a: any) => ({ key: a.key, label: a.label, value: a.value, kind: a.kind, sortOrder: a.sortOrder ?? 0 })),
    noindex: b.noindex !== false,
  };
}

const CONTACT_POPULATE = { contact: { populate: { photo: true } } };
const BRAND_POPULATE = { logo: true, logoOnDark: true, favicon: true, theme: true, attributeItems: true, countries: true, category: { populate: CONTACT_POPULATE } };
const ASSET_POPULATE = { vendors: true, tags: { populate: { icon: true } }, links: true, coverImage: true, pdf: true, countries: true, regions: { populate: { country: true } }, brands: { select: ["id", "slug", "displayName"] } };

/** The countries a file is for: its own, plus the countries of its regions. None means everywhere its brands are. */
const countriesOf = (a: any): string[] => toCountries([...(a.countries ?? []), ...(a.regions ?? []).map((r: any) => r.country).filter(Boolean)]).map((c) => c.code);

function toRegions(list: any): ApiRegion[] {
  return [...(list ?? [])]
    .sort((x: any, y: any) => (x.country?.sortOrder ?? 99) - (y.country?.sortOrder ?? 99) || (x.sortOrder ?? 0) - (y.sortOrder ?? 0) || x.name.localeCompare(y.name))
    .map((r: any) => ({ slug: r.slug, name: r.name, country: { code: r.country?.code ?? "", name: r.country?.name ?? "" } }));
}

/** The names of a file's department tags, or of its other tags. */
const tagNames = (a: any, department: boolean): string[] => (a.tags ?? []).filter((t: any) => !!t.department === department).map((t: any) => t.name);

function toCard(a: any): ApiAssetCard {
  // the image of a file with no cover: what it is (Flyer) says more than whose it is (Sales), so departments come last
  const withIcon = (a.tags ?? []).filter((t: any) => t.icon);
  const iconTag = withIcon.find((t: any) => !t.department) ?? withIcon[0];
  const cover = media(a.coverImage) ?? (a.coverUrl ? { url: a.coverUrl } : null);
  return {
    slug: a.slug, displayName: a.displayName, description: a.description ?? null, kind: a.kind,
    vendors: (a.vendors ?? []).map((v: any) => ({ name: v.name, slug: v.slug })),
    brands: (a.brands ?? []).map((b: any) => ({ name: b.displayName || b.name || b.slug, slug: b.slug })),
    keywords: Array.isArray(a.keywords) ? a.keywords.map(String) : [],
    departments: tagNames(a, true), tags: tagNames(a, false),
    countries: countriesOf(a), regions: toRegions(a.regions),
    cover, defaultIcon: media(iconTag?.icon), pageCount: a.pageCount ?? null, startDate: a.startDate ?? null, endDate: a.endDate ?? null,
    liveStatus: a._status as LiveStatus,
    links: (a.links ?? []).map((l: any) => ({ label: l.label ?? null, url: l.url })),
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_TYPES = ["asset_request", "quote", "new_asset", "other"];

export default ({ strapi }: { strapi: any }) => {
  const db = () => strapi.db;

  async function brandRow(slug: string) {
    return db().query(B).findOne({ where: { slug, isActive: true }, populate: BRAND_POPULATE });
  }

  /** The published files, each with its computed status. Upcoming, ended and archived ones are included; only drafts are left out. */
  const visible = (rows: any[]) => {
    const now = new Date();
    return rows
      .map((r: any) => ({ ...r, _status: liveStatus({ status: r.publishStatus, startDate: r.startDate, endDate: r.endDate, archived: r.archived }, now) }))
      .filter((r: any) => isListed(r._status));
  };

  /**
   * Files per id, archived ones included, for the cards on the home page. `idsOf` names what a file counts towards; a file counts once for
   * each. The rules match the lists behind the cards (see scopeRows), so a card and its page always agree.
   */
  async function fileCounts(populate: any, idsOf: (a: any) => (number | null | undefined)[]): Promise<Map<number, number>> {
    const assets = await db().query(A).findMany({ where: { publishStatus: "published" }, populate });
    const counts = new Map<number, number>();
    for (const a of visible(assets)) {
      for (const id of new Set(idsOf(a))) if (id != null) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }

  /** Resolves a scope (a brand, a vertical or a vendor) to its files. */
  async function scopeRows(scope: ScopeRef): Promise<{ rows: any[]; showBrandFacet: boolean } | null> {
    let where: any;
    if (scope.kind === "brand") {
      const b = await db().query(B).findOne({ where: { slug: scope.slug, isActive: true }, select: ["id"] });
      if (!b) return null;
      where = { publishStatus: "published", brands: { id: b.id } };
    } else if (scope.kind === "category") {
      const c = await db().query(C).findOne({ where: { slug: scope.slug } });
      if (!c) return null;
      where = { publishStatus: "published", $or: [{ category: { id: c.id } }, { brands: { category: { id: c.id } } }, { vendors: { category: { id: c.id } } }] };
    } else {
      const v = await db().query(V).findOne({ where: { slug: scope.slug } });
      if (!v) return null;
      where = { publishStatus: "published", vendors: { id: v.id } };
    }
    const found = await db().query(A).findMany({ where, populate: ASSET_POPULATE });
    const seen = new Set<number>();
    const unique = found.filter((r: any) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
    return { rows: visible(unique), showBrandFacet: scope.kind !== "brand" };
  }

  function facetsOf(rows: any[]): ApiFacets {
    const count = (pick: (a: any) => (string | null | undefined)[]): ApiFacet[] => {
      const m = new Map<string, number>();
      rows.forEach((a) => new Set(pick(a).filter(Boolean) as string[]).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
      return [...m.entries()].map(([value, c]) => ({ value, label: value, count: c })).sort((x, y) => x.label.localeCompare(y.label));
    };
    return {
      vendors: count((a) => (a.vendors ?? []).map((v: any) => v.name)),
      departments: count((a) => tagNames(a, true)),
      tags: count((a) => tagNames(a, false)),
      brands: count((a) => (a.brands ?? []).map((b: any) => b.displayName || b.slug)),
      // a file with no country applies everywhere, so it is counted under every country
      countries: COUNTRIES
        .map((c) => ({ value: c.code, label: c.name, count: rows.filter((a) => countriesOf(a).length === 0 || countriesOf(a).includes(c.code)).length }))
        .filter((f) => f.count > 0),
      // every region some file here has, by country and in the collection's own order
      regions: toRegions([...new Map(rows.flatMap((a) => a.regions ?? []).map((r: any) => [r.id, r])).values()])
        .map((r) => ({ value: r.slug, label: r.name, country: r.country, count: rows.filter((a) => (a.regions ?? []).some((x: any) => x.slug === r.slug)).length })),
      contentTypes: CONTENT_TYPES
        .map((c) => ({ value: c.value, label: c.label, count: rows.filter((a) => contentTypeOf(a.kind) === c.value).length }))
        .filter((f) => f.count > 0),
    };
  }

  function applyFilters(rows: any[], q: Record<string, any>, skip?: "vendor" | "department" | "tag" | "region" | "brand" | "country" | "content") {
    const vendor = csv(q.vendor), department = csv(q.department), tag = csv(q.tag), region = csv(q.region), brand = csv(q.brand);
    const content = csv(q.content).map((c) => c.toLowerCase());
    const country = csv(q.country).map((c) => c.toUpperCase());
    return rows.filter((a) =>
      (skip === "vendor" || !vendor.length || (a.vendors ?? []).some((v: any) => vendor.includes(v.name))) &&
      (skip === "brand" || !brand.length || (a.brands ?? []).some((b: any) => brand.includes(b.displayName || b.slug))) &&
      (skip === "department" || !department.length || tagNames(a, true).some((t) => department.includes(t))) &&
      (skip === "content" || !content.length || content.includes(contentTypeOf(a.kind))) &&
      // no country on a file means it applies to every country
      (skip === "country" || !country.length || countriesOf(a).length === 0 || countriesOf(a).some((c) => country.includes(c))) &&
      (skip === "region" || !region.length || (a.regions ?? []).some((r: any) => region.includes(r.slug))) &&
      (skip === "tag" || !tag.length || (a.tags ?? []).some((t: any) => tag.includes(t.name))));
  }

  return {
    /** The wording of the public site as { key: text }. Admins edit it in the Site text collection. */
    async siteText(): Promise<Record<string, string>> {
      const rows = await db().query(TEXT).findMany({ select: ["key", "text"] });
      return Object.fromEntries(rows.map((r: any) => [r.key, r.text ?? ""]));
    },

    async listBrands(): Promise<ApiBrand[]> {
      const rows = await db().query(B).findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, populate: BRAND_POPULATE });
      const counts = await fileCounts({ brands: { select: ["id"] } }, (a) => (a.brands ?? []).map((b: any) => b.id));
      return rows.map((b: any) => ({ ...toApiBrand(b), count: counts.get(b.id) ?? 0 }));
    },

    async getBrand(slug: string): Promise<ApiBrand | null> {
      const b = await brandRow(slug);
      return b ? toApiBrand(b) : null;
    },

    /** Master categories (Appliance, Plumbing ...) with the brands under each. */
    async listCategories() {
      const rows = await db().query(C).findMany({ orderBy: { sortOrder: "asc" }, populate: { icon: true, brands: { where: { isActive: true }, select: ["slug", "displayName"] }, ...CONTACT_POPULATE } });
      const category = { select: ["id"] };
      const counts = await fileCounts(
        { category, brands: { select: ["id"], populate: { category } }, vendors: { select: ["id"], populate: { category } } },
        (a) => [a.category, ...(a.brands ?? []).map((b: any) => b.category), ...(a.vendors ?? []).map((v: any) => v.category)].map((c: any) => c?.id),
      );
      return rows.map((c: any) => ({ slug: c.slug, name: c.name, icon: media(c.icon), count: counts.get(c.id) ?? 0, description: c.description ?? null, sortOrder: c.sortOrder ?? 0, contact: toContact(c.contact), brands: (c.brands ?? []).map((b: any) => ({ slug: b.slug, displayName: b.displayName })) }));
    },

    /** Plain list (search = false) or ranked search (search = true, needs ?q) of one brand, vertical or vendor. Returns null when it does not exist. */
    async listScope(scope: ScopeRef, q: Record<string, any>, search: boolean) {
      const resolved = await scopeRows(scope);
      if (!resolved) return null;
      const { rows, showBrandFacet } = resolved;

      // status filter: nothing picked means all of them
      const status = q.status ? csv(q.status) : [];
      const byStatus = (list: any[]) => list.filter((a) => !status.length || status.includes(statusGroup(a._status)));

      const filtered = applyFilters(rows, q);
      const facets: ApiFacets = {
        vendors: facetsOf(byStatus(applyFilters(rows, q, "vendor"))).vendors,
        departments: facetsOf(byStatus(applyFilters(rows, q, "department"))).departments,
        tags: facetsOf(byStatus(applyFilters(rows, q, "tag"))).tags,
        // with a country picked, only that country's regions
        regions: facetsOf(byStatus(applyFilters(rows, q, "region"))).regions.filter((r) => !q.country || csv(q.country).some((c) => c.toUpperCase() === r.country.code)),
        brands: showBrandFacet ? facetsOf(byStatus(applyFilters(rows, q, "brand"))).brands : [],
        // the country bar is the top-level toggle: it reflects the page as it first loads, so ticking a region never hides it
        countries: facetsOf(byStatus(rows)).countries,
        contentTypes: facetsOf(byStatus(applyFilters(rows, q, "content"))).contentTypes,
      };
      const statusCounts = countStatuses(filtered.map((a) => a._status));
      let scoped = byStatus(filtered);

      let hitsByAsset = new Map<number, ApiSearchHit[]>();
      let scores = new Map<number, number>();
      const text = String(q.q ?? "").trim();
      if (search && text) {
        ({ hitsByAsset, scores } = await runSearch(strapi, text, scoped));
        scoped = scoped.filter((a) => scores.has(a.id));
        scoped.sort((x, y) => (scores.get(y.id) ?? 0) - (scores.get(x.id) ?? 0) || x.displayName.localeCompare(y.displayName));
      } else {
        // what is current first, then what is coming (soonest first), then the archive; the rest newest first
        const rank = (a: any) => STATUS_GROUPS.indexOf(statusGroup(a._status));
        const start = (a: any) => new Date(a.startDate ?? 0).getTime();
        scoped.sort((x, y) => (rank(x) - rank(y)) || (x._status === "scheduled" ? start(x) - start(y) : start(y) - start(x)) || x.displayName.localeCompare(y.displayName));
      }

      const pageSize = Math.min(PAGE_SIZE_MAX, Math.max(1, Number(q.pageSize) || 24));
      const page = Math.max(1, Number(q.page) || 1);
      const slice = scoped.slice((page - 1) * pageSize, page * pageSize).map((a) => ({ ...toCard(a), hits: hitsByAsset.get(a.id) }));
      return { data: slice, meta: { total: scoped.length, page, pageSize, facets, statusCounts } };
    },

    listAssets(slug: string, q: Record<string, any>, search: boolean) { return (this as any).listScope({ kind: "brand", slug }, q, search); },

    /** The heading block of a vertical or vendor page. */
    async getScope(scope: ScopeRef): Promise<ApiScope | null> {
      if (scope.kind === "category") {
        const c = await db().query(C).findOne({ where: { slug: scope.slug }, populate: { brands: { where: { isActive: true }, select: ["slug", "displayName"], populate: { countries: true } }, ...CONTACT_POPULATE } });
        return c ? { kind: "category", slug: c.slug, name: c.name, description: c.description ?? null, category: { slug: c.slug, name: c.name }, contact: toContact(c.contact), countries: unionCountries(c.brands), brands: (c.brands ?? []).map((b: any) => ({ slug: b.slug, displayName: b.displayName })) } : null;
      }
      if (scope.kind === "vendor") {
        const v = await db().query(V).findOne({ where: { slug: scope.slug }, populate: { category: { populate: { ...CONTACT_POPULATE, brands: { where: { isActive: true }, select: ["id"], populate: { countries: true } } } }, brand: { select: ["slug", "displayName"], populate: { countries: true } } } });
        // a vendor tied to a brand covers that brand's countries, else those of the brands in its vertical, else every country
        return v ? { kind: "vendor", slug: v.slug, name: v.name, description: null, category: v.category ? { slug: v.category.slug, name: v.category.name } : null, contact: toContact(v.category?.contact), countries: v.brand ? unionCountries([v.brand]) : v.category?.brands?.length ? unionCountries(v.category.brands) : COUNTRIES.map((c) => ({ code: c.code, name: c.name })), brands: v.brand ? [{ slug: v.brand.slug, displayName: v.brand.displayName }] : [] } : null;
      }
      const b = await brandRow(scope.slug);
      return b ? { kind: "brand", slug: b.slug, name: b.displayName || b.name, description: b.description ?? null, category: b.category ? { slug: b.category.slug, name: b.category.name } : null, contact: toContact(b.category?.contact), countries: toCountries(b.countries), brands: [] } : null;
    },

    /** Every vendor with the number of live files it has, for the vendor index. */
    async listVendors(): Promise<ApiVendor[]> {
      const vendors = await db().query(V).findMany({ orderBy: { name: "asc" }, populate: { category: true, brand: { select: ["slug", "displayName"] } } });
      const brandsOf = new Map<number, Map<string, string>>(); // vendor id -> its brands, slug to name
      const link = (vendorId: number, b: any) => { if (b) brandsOf.set(vendorId, (brandsOf.get(vendorId) ?? new Map()).set(b.slug, b.displayName)); };
      vendors.forEach((v: any) => link(v.id, v.brand));
      const counts = await fileCounts({ vendors: { select: ["id"] }, brands: { where: { isActive: true }, select: ["id", "slug", "displayName"] } }, (a) => {
        const ids = (a.vendors ?? []).map((v: any) => v.id);
        ids.forEach((id: number) => (a.brands ?? []).forEach((b: any) => link(id, b)));
        return ids;
      });
      return vendors.map((v: any) => ({
        slug: v.slug, name: v.name, count: counts.get(v.id) ?? 0,
        category: v.category ? { slug: v.category.slug, name: v.category.name } : null,
        brand: v.brand ? { slug: v.brand.slug, displayName: v.brand.displayName } : null,
        brands: [...(brandsOf.get(v.id) ?? [])].map(([slug, displayName]) => ({ slug, displayName })),
      }));
    },

    /** One asset. With a brand it must belong to that brand; with no brand (a vertical or vendor page, or a vendor-owned flyer) it just has to be published and started. */
    async getAsset(brandSlug: string | null, slug: string): Promise<{ asset: ApiAssetDetail } | Unavailable> {
      const brand = brandSlug ? await brandRow(brandSlug) : null;
      if (brandSlug && !brand) return { unavailable: true, reason: "not_found" };
      const a = await db().query(A).findOne({ where: brand ? { slug, brands: { id: brand.id } } : { slug }, populate: ASSET_POPULATE });
      if (!a || a.publishStatus !== "published") return { unavailable: true, reason: "not_found" }; // also what a deleted asset's old link shows
      const s = liveStatus({ status: a.publishStatus, startDate: a.startDate, endDate: a.endDate, archived: a.archived });
      if (!isListed(s)) return { unavailable: true, reason: "not_found" };
      const detail: ApiAssetDetail = { ...toCard({ ...a, _status: s }), pdfUrl: a.pdf?.url ?? null };
      return { asset: detail };
    },

    async getPages(brandSlug: string | null, slug: string): Promise<{ manifest: ApiPageManifest } | Unavailable> {
      const r = await (this as any).getAsset(brandSlug, slug);
      if ("unavailable" in r) return r;
      const row = await db().query(A).findOne({ where: { slug }, select: ["id", "pageCount", "pageWidth", "pageHeight", "storagePrefix"] });
      // the pages of the last finished version stay available while a newer upload is still being processed
      if (!row?.pageCount || !row.storagePrefix) return { manifest: { pageCount: 0, pages: [] } };
      const base = String(process.env.S3_PUBLIC_URL || "").replace(/\/+$/, "");
      const w = row.pageWidth || 850, h = row.pageHeight || 1100;
      const pages = Array.from({ length: row.pageCount }, (_, i) => {
        const n = i + 1, f = `${base}/${row.storagePrefix}`;
        return { page: n, src: `${f}/pages/${pad(n)}.webp`, thumb: `${f}/thumbs/${pad(n)}.webp`, large: `${f}/pages/${pad(n)}.webp`, width: w, height: h };
      });
      return { manifest: { pageCount: row.pageCount, pages } };
    },

    async getDownload(brandSlug: string | null, slug: string): Promise<{ url: string } | Unavailable> {
      const r = await (this as any).getAsset(brandSlug, slug);
      if ("unavailable" in r) return r;
      if (!r.asset.pdfUrl) return { unavailable: true, reason: "not_found" };
      const row = await db().query(A).findOne({ where: { slug }, select: ["id"] });
      if (row) await db().connection("assets").where({ id: row.id }).increment("download_count", 1).catch(() => undefined);
      return { url: r.asset.pdfUrl };
    },

    /** Counts a view (a simple counter on the asset; no per-visit records are kept). */
    async recordView(brandSlug: string | null, slug: string): Promise<boolean> {
      const brand = brandSlug ? await brandRow(brandSlug) : null;
      if (brandSlug && !brand) return false;
      const row = await db().query(A).findOne({ where: brand ? { slug, brands: { id: brand.id } } : { slug }, select: ["id"] });
      if (!row) return false;
      await db().connection("assets").where({ id: row.id }).increment("view_count", 1).catch(() => undefined);
      return true;
    },

    /** Stores a visitor's request (copy of an asset, quote, new asset, anything else) so admins can see them all in one place. */
    async createRequest(brandSlug: string, body: Record<string, any>): Promise<{ ok: true } | { error: string }> {
      const brand = await brandRow(brandSlug);
      if (!brand) return { error: "Unknown brand" };
      if (String(body.website ?? "").trim()) return { ok: true }; // hidden field: only bots fill it in; pretend success
      const email = String(body.email ?? "").trim().slice(0, 200);
      const message = String(body.message ?? "").trim();
      if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };
      if (message.length < 3) return { error: "Please tell us what you need." };
      if (message.length > 4000) return { error: "That message is too long (4,000 characters at most)." };
      const requestType = REQUEST_TYPES.includes(String(body.requestType)) ? String(body.requestType) : "other";
      let asset: any = null;
      if (body.assetSlug) asset = await db().query(A).findOne({ where: { slug: String(body.assetSlug), brands: { id: brand.id } }, select: ["id"] });
      await db().query(R).create({
        data: {
          brand: brand.id, asset: asset?.id ?? null, requestType, email, message,
          name: String(body.name ?? "").trim().slice(0, 120) || null, company: String(body.company ?? "").trim().slice(0, 160) || null,
          phone: String(body.phone ?? "").trim().slice(0, 60) || null, pageUrl: String(body.pageUrl ?? "").slice(0, 500) || null, status: "new",
        },
      });
      return { ok: true };
    },

    async ogHtml(brandSlug: string, slug: string, origin: string): Promise<string> {
      const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
      const spaUrl = `${process.env.PUBLIC_SITE_URL || origin}/brand/${encodeURIComponent(brandSlug)}/assets/${encodeURIComponent(slug)}`;
      const r = await (this as any).getAsset(brandSlug, slug);
      const brand = await brandRow(brandSlug);
      const text = "unavailable" in r ? await (this as any).siteText() : {};
      const title = "unavailable" in r ? text["unavailable.title"] : `${r.asset.displayName} | ${brand?.siteTitle || brand?.displayName || "Library"}`;
      const desc = "unavailable" in r ? text["unavailable.copy"] : (r.asset.description || `${r.asset.displayName} from ${brand?.displayName}`);
      const img = "unavailable" in r ? null : r.asset.cover?.url;
      return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="robots" content="noindex"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(spaUrl)}">${img ? `<meta property="og:image" content="${esc(img)}">` : ""}
<meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url=${esc(spaUrl)}"></head>
<body><a href="${esc(spaUrl)}">${esc(title)}</a></body></html>`;
    },
  };
};

// ---------------------------------------------------------------------------------------------------------------
// Search: exact SKU first, then the asset's own words (name, description, tags, link text), then page text.
async function runSearch(strapi: any, text: string, rows: any[]) {
  const hitsByAsset = new Map<number, ApiSearchHit[]>();
  const scores = new Map<number, number>();
  const ids = rows.map((a) => a.id);
  if (!ids.length) return { hitsByAsset, scores };
  const bump = (id: number, n: number) => scores.set(id, (scores.get(id) ?? 0) + n);
  const addHit = (id: number, h: ApiSearchHit) => { const l = hitsByAsset.get(id) ?? []; if (l.length < 5 && !l.some((x) => x.page === h.page && x.kind === h.kind)) l.push(h); hitsByAsset.set(id, l); };
  const knex = strapi.db.connection;
  const marks = ids.map(() => "?").join(","); // asset id list as explicit placeholders (knex would expand an array binding itself)

  const pg = strapi.config.get("database.connection.client") !== "sqlite";
  // 1. part numbers (Postgres only)
  if (pg && looksLikeSku(text)) {
    const n = normalizeSku(text);
    const exact = await knex.raw(`SELECT asset_id, page_number FROM lib_sku WHERE normalized = ? AND asset_id IN (${marks}) ORDER BY page_number`, [n, ...ids]);
    for (const r of exact.rows) { bump(r.asset_id, 1000); addHit(r.asset_id, { page: r.page_number, kind: "sku" }); }
    if (!exact.rows.length) {
      const prefix = await knex.raw(`SELECT asset_id, page_number FROM lib_sku WHERE normalized LIKE ? AND asset_id IN (${marks}) ORDER BY page_number LIMIT 100`, [`${n}%`, ...ids]);
      for (const r of prefix.rows) { bump(r.asset_id, 400); addHit(r.asset_id, { page: r.page_number, kind: "sku" }); }
    }
  }

  // 2. the asset's own fields (every word must appear)
  // Measurements are compared without their spaces, so "4 ft drain hose" finds "4ft drain hose".
  const words = normalizeText(text).split(" ").filter(Boolean);
  for (const a of rows) {
    const own = normalizeText([a.displayName, a.description, ...(a.vendors ?? []).map((v: any) => v.name), ...(a.brands ?? []).map((b: any) => b.displayName), ...(a.tags ?? []).map((t: any) => t.name), ...(a.regions ?? []).map((r: any) => r.name), ...(a.links ?? []).flatMap((l: any) => [l.label, l.text])].filter(Boolean).join(" "));
    const kw = normalizeText((Array.isArray(a.keywords) ? a.keywords : []).join(" | "));
    if (words.every((w) => own.includes(w))) bump(a.id, normalizeText(String(a.displayName)).includes(words[0]) ? 200 : 100);
    else if (kw && words.every((w) => kw.includes(w))) bump(a.id, 150); // a product phrase pulled from the file ("4ft drain hose")
  }

  // 3. text inside the PDFs (page level, Postgres only)
  if (pg) {
    try {
      const res = await knex.raw(
        `SELECT p.asset_id, p.page_number, ts_rank(p.tsv, q) AS rank,
                ts_headline('english', p.text, q, 'MaxFragments=1, MaxWords=18, MinWords=8, StartSel=[[, StopSel=]]') AS snippet
           FROM lib_page_text p, websearch_to_tsquery('english', ?) q
          WHERE p.tsv @@ q AND p.asset_id IN (${marks})
            AND p.version_number = (SELECT current_version_number FROM assets WHERE id = p.asset_id)
          ORDER BY rank DESC LIMIT 300`, [text, ...ids]);
      for (const r of res.rows) { bump(r.asset_id, 10 * Number(r.rank)); addHit(r.asset_id, { page: r.page_number, kind: "text", snippet: r.snippet }); }
    } catch (err) {
      strapi.log.warn(`page text search failed: ${(err as Error).message}`);
    }
  }
  return { hitsByAsset, scores };
}
