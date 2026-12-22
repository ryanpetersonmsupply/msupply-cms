import type {
  ApiAssetCard, ApiAssetDetail, ApiBrand, ApiCategory, ApiList, ApiPageManifest, ApiScope, ApiSiteText, ApiUnavailable, ApiUserRequestInput, ApiVendor,
} from "@msupply/shared";
import { mockApi } from "./mock";

// All calls go to the Strapi public API (see apps/cms/src/api/library). In dev, Vite proxies /api to Strapi.
// VITE_USE_MOCK=true runs the frontend alone against built-in sample data.
const BASE: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
export const USE_MOCK = (import.meta.env.VITE_USE_MOCK as string | undefined) === "true";

export interface ListParams {
  q?: string;
  /** country code from the high-level selector ("US", "CA"). Empty means every country. */
  country?: string;
  /** content type: "pdf" and/or "email" */
  content?: string[];
  vendor?: string[];
  department?: string[];
  tag?: string[];
  /** region slugs */
  region?: string[];
  /** brand display names, on a vertical or vendor page where files from several brands are listed */
  brand?: string[];
  /** "active" and/or "archived" ; none means both */
  status?: string[];
  page?: number;
  pageSize?: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok && res.status !== 404 && res.status !== 410) throw new ApiError(res.status, `Request failed (${res.status})`);
  return (await res.json()) as T;
}

const qs = (p: Record<string, string | number | undefined | null | string[]>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
    u.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : "";
};

/** Where a list is being browsed: one brand, one vertical (Appliance, Plumbing) or one vendor (GE Plumbing). */
export type Scope = { kind: "brand" | "category" | "vendor"; slug: string };
// a file opened under a brand keeps the brand in the path; from a vertical or vendor page there is no brand
const assetPath = (brand: string | null, slug: string) =>
  (brand ? `/brands/${encodeURIComponent(brand)}/assets/${encodeURIComponent(slug)}` : `/assets/${encodeURIComponent(slug)}`);
const scopePath = (s: Scope) => (s.kind === "brand" ? `/brands/${encodeURIComponent(s.slug)}` : s.kind === "category" ? `/categories/${encodeURIComponent(s.slug)}` : `/vendors/${encodeURIComponent(s.slug)}`);

export const api = {
  /** the wording of the site, by key (the Site text collection) */
  getSiteText: (): Promise<ApiSiteText> =>
    USE_MOCK ? mockApi.getSiteText() : getJson<ApiSiteText>("/site-text").then((r) => {
      if (!r.data) throw new Error("site text is missing");
      return r;
    }),

  listBrands: (): Promise<ApiBrand[]> =>
    USE_MOCK ? mockApi.listBrands() : getJson<{ data: ApiBrand[] }>("/brands").then((r) => r.data),

  getBrand: async (brand: string): Promise<ApiBrand | null> => {
    if (USE_MOCK) return mockApi.getBrand(brand);
    const r = await getJson<{ data?: ApiBrand; unavailable?: boolean }>(`/brands/${encodeURIComponent(brand)}`);
    return r.data ?? null;
  },

  listCategories: (): Promise<ApiCategory[]> =>
    USE_MOCK ? mockApi.listCategories() : getJson<{ data: ApiCategory[] }>("/categories").then((r) => r.data),

  listVendors: (): Promise<ApiVendor[]> =>
    USE_MOCK ? mockApi.listVendors() : getJson<{ data: ApiVendor[] }>("/vendors").then((r) => r.data),

  /** The heading block of a vertical or vendor page. */
  getScope: async (scope: Scope): Promise<ApiScope | null> => {
    if (USE_MOCK) return mockApi.getScope(scope);
    const r = await getJson<{ data?: ApiScope }>(scopePath(scope));
    return r.data ?? null;
  },

  /** With a search term this uses the search endpoint (SKU-first ranking, page hits); otherwise the plain list. */
  listScope: (scope: Scope, p: ListParams): Promise<ApiList<ApiAssetCard>> => {
    if (USE_MOCK) return mockApi.listScope(scope, p);
    const path = p.q?.trim() ? "search" : "assets";
    return getJson<ApiList<ApiAssetCard>>(
      `${scopePath(scope)}/${path}${qs({
        q: p.q?.trim(), country: p.country || undefined, content: p.content, vendor: p.vendor, department: p.department, tag: p.tag, region: p.region, brand: p.brand, status: p.status, page: p.page, pageSize: p.pageSize,
      })}`,
    );
  },

  listAssets(brand: string, p: ListParams): Promise<ApiList<ApiAssetCard>> { return this.listScope({ kind: "brand", slug: brand }, p); },

  getAsset: async (brand: string | null, slug: string): Promise<ApiAssetDetail | ApiUnavailable> => {
    if (USE_MOCK) return mockApi.getAsset(brand, slug);
    const r = await getJson<{ data?: ApiAssetDetail } & Partial<ApiUnavailable>>(`${assetPath(brand, slug)}`);
    return r.data ?? { unavailable: true, reason: r.reason ?? "not_found" };
  },

  getPages: (brand: string | null, slug: string): Promise<ApiPageManifest> =>
    USE_MOCK ? mockApi.getPages(brand, slug) : getJson<{ data: ApiPageManifest }>(`${assetPath(brand, slug)}/pages`).then((r) => r.data),

  downloadUrl: (brand: string | null, slug: string) =>
    USE_MOCK ? mockApi.downloadUrl(brand, slug) : `${BASE}${assetPath(brand, slug)}/download`,

  /** counts a view (a simple counter; nothing about the visitor is stored) */
  countView(brand: string | null, slug: string) {
    if (USE_MOCK) return;
    try {
      fetch(`${BASE}${assetPath(brand, slug)}/view`, { method: "POST", keepalive: true }).catch(() => undefined);
    } catch { /* counting must never break the page */ }
  },

  /** a visitor's request (copy of an asset, quote, new asset, anything else): stored in the User request collection */
  async submitRequest(brand: string, input: ApiUserRequestInput): Promise<{ ok: true } | { error: string }> {
    if (USE_MOCK) return mockApi.submitRequest(input);
    try {
      const res = await fetch(`${BASE}/brands/${encodeURIComponent(brand)}/requests`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(input),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      return res.ok && body.ok ? { ok: true } : { error: body.error || "Something went wrong. Please try again." };
    } catch {
      return { error: "Could not reach the server. Please try again." };
    }
  },
};