const svc = () => (globalThis as any).strapi.service("api::library.library") as any;

const STATUS_FOR_REASON: Record<string, number> = { not_found: 404, deleted: 410, archived: 410, expired: 410, scheduled: 404 };

// Very small per-address limiter for the request form: at most 5 submissions per 10 minutes. (Put a proper rate limit at the
// reverse proxy before a wide public launch.)
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

async function scoped(ctx: any, scope: { kind: "brand" | "category" | "vendor"; slug: string }, search: boolean) {
  const r = await svc().listScope(scope, ctx.query, search);
  if (!r) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
  ctx.body = r;
}

// the brand is optional: routes without /brands/:brand open a file with no brand (ctx.params.brand is then undefined)
const brandOf = (ctx: any): string | null => ctx.params.brand ?? null;

export default {
  /** The wording, plus the one setting the site needs before its first page: whether to show the UI icon (demo only). */
  async siteText(ctx) {
    ctx.body = { data: await svc().siteText(), meta: { uiLink: String(process.env.SHOW_UI_LINK || "").toLowerCase() === "true" } };
  },

  async brands(ctx) { ctx.body = { data: await svc().listBrands() }; },

  async categories(ctx) { ctx.body = { data: await svc().listCategories() }; },

  /** The heading of a vertical or vendor page. */
  async category(ctx) {
    const s = await svc().getScope({ kind: "category", slug: ctx.params.category });
    if (!s) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
    ctx.body = { data: s };
  },
  async vendor(ctx) {
    const s = await svc().getScope({ kind: "vendor", slug: ctx.params.vendor });
    if (!s) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
    ctx.body = { data: s };
  },
  async vendors(ctx) { ctx.body = { data: await svc().listVendors() }; },
  async categoryAssets(ctx) { await scoped(ctx, { kind: "category", slug: ctx.params.category }, false); },
  async categorySearch(ctx) { await scoped(ctx, { kind: "category", slug: ctx.params.category }, true); },
  async vendorAssets(ctx) { await scoped(ctx, { kind: "vendor", slug: ctx.params.vendor }, false); },
  async vendorSearch(ctx) { await scoped(ctx, { kind: "vendor", slug: ctx.params.vendor }, true); },

  async brand(ctx) {
    const b = await svc().getBrand(ctx.params.brand);
    if (!b) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
    ctx.body = { data: b };
  },

  async assets(ctx) {
    const r = await svc().listAssets(ctx.params.brand, ctx.query, false);
    if (!r) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
    ctx.body = r;
  },

  async search(ctx) {
    const r = await svc().listAssets(ctx.params.brand, ctx.query, true);
    if (!r) { ctx.status = 404; ctx.body = { unavailable: true, reason: "not_found" }; return; }
    ctx.body = r;
  },

  async asset(ctx) {
    const r = await svc().getAsset(brandOf(ctx), ctx.params.slug);
    if ("unavailable" in r) { ctx.status = STATUS_FOR_REASON[r.reason] ?? 404; ctx.body = r; return; }
    ctx.body = { data: r.asset };
  },

  async pages(ctx) {
    const r = await svc().getPages(brandOf(ctx), ctx.params.slug);
    if ("unavailable" in r) { ctx.status = STATUS_FOR_REASON[r.reason] ?? 404; ctx.body = r; return; }
    ctx.set("Cache-Control", "public, max-age=60");
    ctx.body = { data: r.manifest };
  },

  async download(ctx) {
    const r = await svc().getDownload(brandOf(ctx), ctx.params.slug);
    if ("unavailable" in r) { ctx.status = STATUS_FOR_REASON[r.reason] ?? 404; ctx.body = r; return; }
    ctx.redirect(r.url);
  },

  async view(ctx) {
    const ok = await svc().recordView(brandOf(ctx), ctx.params.slug);
    ctx.status = ok ? 204 : 404;
  },

  /** A visitor's request: stored in the User request collection. */
  async request(ctx) {
    if (tooMany(String(ctx.request.ip || "unknown"))) { ctx.status = 429; ctx.body = { error: "Too many requests. Please try again in a few minutes." }; return; }
    const body = (ctx.request.body ?? {}) as Record<string, unknown>;
    const r = await svc().createRequest(ctx.params.brand, body);
    if ("error" in r) { ctx.status = 400; ctx.body = r; return; }
    ctx.status = 201;
    ctx.body = { ok: true };
  },

  async og(ctx) {
    const html = await svc().ogHtml(ctx.params.brand, ctx.params.slug, ctx.request.origin || "");
    ctx.type = "text/html; charset=utf-8";
    ctx.body = html;
  },
};