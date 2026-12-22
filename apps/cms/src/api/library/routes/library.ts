// Public, brand-scoped API. The default Strapi content API stays closed (no public permissions are granted);
// everything the public site needs is here, and every route is tied to one brand.
const open = { auth: false, policies: [], middlewares: [] };

export default {
  routes: [
    // the wording of the public site, by key
    { method: "GET", path: "/site-text", handler: "library.siteText", config: open },
    { method: "GET", path: "/categories", handler: "library.categories", config: open },
    // browse by vertical (Appliance, Plumbing ...) and by vendor (GE Plumbing, Whirlpool ...), across brands
    { method: "GET", path: "/categories/:category", handler: "library.category", config: open },
    { method: "GET", path: "/categories/:category/assets", handler: "library.categoryAssets", config: open },
    { method: "GET", path: "/categories/:category/search", handler: "library.categorySearch", config: open },
    { method: "GET", path: "/vendors", handler: "library.vendors", config: open },
    { method: "GET", path: "/vendors/:vendor", handler: "library.vendor", config: open },
    { method: "GET", path: "/vendors/:vendor/assets", handler: "library.vendorAssets", config: open },
    { method: "GET", path: "/vendors/:vendor/search", handler: "library.vendorSearch", config: open },
    // one file without a brand (opened from a vertical or vendor page, or owned only by a vendor)
    { method: "GET", path: "/assets/:slug", handler: "library.asset", config: open },
    { method: "GET", path: "/assets/:slug/pages", handler: "library.pages", config: open },
    { method: "GET", path: "/assets/:slug/download", handler: "library.download", config: open },
    { method: "POST", path: "/assets/:slug/view", handler: "library.view", config: open },
    { method: "GET", path: "/brands", handler: "library.brands", config: open },
    { method: "GET", path: "/brands/:brand", handler: "library.brand", config: open },
    { method: "GET", path: "/brands/:brand/assets", handler: "library.assets", config: open },
    { method: "GET", path: "/brands/:brand/search", handler: "library.search", config: open },
    { method: "GET", path: "/brands/:brand/assets/:slug", handler: "library.asset", config: open },
    { method: "GET", path: "/brands/:brand/assets/:slug/pages", handler: "library.pages", config: open },
    { method: "GET", path: "/brands/:brand/assets/:slug/download", handler: "library.download", config: open },
    { method: "POST", path: "/brands/:brand/assets/:slug/view", handler: "library.view", config: open },
    // a visitor's request (copy of an asset, quote, new asset, anything else) -> User request collection
    { method: "POST", path: "/brands/:brand/requests", handler: "library.request", config: open },
    // Link previews: Caddy sends unfurl bots (Teams, Outlook, Slack ...) for /brand/:brand/assets/:slug here as /og/...
    { method: "GET", path: "/og/:brand/:slug", handler: "library.og", config: open },
  ],
};