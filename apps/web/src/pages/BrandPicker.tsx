import { Link, useSearchParams } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { useText, type Text } from "../text";

/** What the cards list. Kept in the URL (?by=vertical, ?by=vendor) so Back and shared links keep it; brand is the default. */
const VIEWS = ["vertical", "brand", "vendor"] as const;
type View = (typeof VIEWS)[number];

/** Site text keys for each view */
const TEXT: Record<View, { tab: string; title: string; copy: string; empty: string }> = {
  vertical: { tab: "home.vertical.tab", title: "home.vertical.title", copy: "home.vertical.copy", empty: "home.vertical.empty" },
  brand: { tab: "home.brand.tab", title: "home.brand.title", copy: "home.brand.copy", empty: "home.brand.empty" },
  vendor: { tab: "home.vendor.tab", title: "home.vendor.title", copy: "home.vendor.copy", empty: "home.vendor.empty" },
};

interface Card {
  key: string;
  to: string;
  name: string;
  /** the logo for light backgrounds; a card without one shows its name instead */
  logo?: string | null;
  /** the small line under the logo: the vertical, or how many brands a vertical has */
  note?: string | null;
  count?: number;
}

/**
 * "/" : the way in. A light header, then a hero that fills the rest of the window and holds the cards. The toggle above
 * the cards switches between verticals, brands and vendors. Brands and vendors are ordered by vertical, then by name.
 */
export function BrandPicker() {
  const { t, tn, uiLink } = useText();
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.find((v) => v === params.get("by")) ?? "brand";
  const { data, error } = useAsync(() => Promise.all([api.listCategories(), api.listBrands(), api.listVendors()]), []);

  const cards = data ? cardsFor(view, tn, ...data) : null;
  const text = TEXT[view];

  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: t("site.name"), noindex: true }}>
      <header className="mu-header mu-header--light">
        <div className="mu-header__brand">
          <img className="mu-header__logo" src="/msupply-logo.png" alt={t("site.name")} width={170} height={36} />
        </div>
        {uiLink && <Link className="icon-btn ui-link" to="/brand/standards" aria-label={t("nav.standards")} title={t("nav.standards")}>{t("nav.ui")}</Link>}
      </header>
      {/* the hero image is public/home-hero.svg, swap it for a photo any time */}
      <main className="home-hero">
        <div className="container home-hero__inner">
          <div className="home-hero__head">
            <div>
              <h1 className="home-hero__title">{t(text.title)}</h1>
              <p className="home-hero__copy">{t(text.copy)}</p>
            </div>
            <div className="mu-tabs" role="group" aria-label={t("home.browseBy")}>
              {VIEWS.map((v) => (
                <button key={v} type="button" className="mu-tab" aria-pressed={v === view}
                  onClick={() => setParams(v === "brand" ? {} : { by: v })}>{t(TEXT[v].tab)}</button>
              ))}
            </div>
          </div>

          {error && <div className="mu-alert mu-alert--error">{t("home.error")}</div>}
          {!error && !cards && <div className="mu-skeleton" style={{ height: "11rem" }} />}
          {cards && !cards.length && <p className="home-hero__copy">{t(text.empty)}</p>}
          {cards && cards.length > 0 && (
            <ul className="logo-cards" role="list">
              {cards.map((c) => (
                <li key={c.key}>
                  <Link className="logo-card" to={c.to}>
                    <span className="logo-card__logo">
                      {c.logo ? <img src={c.logo} alt={c.name} /> : <span className="logo-card__name">{c.name}</span>}
                    </span>
                    {c.note && <span className="logo-card__note label-sm">{c.note}</span>}
                    {c.count != null && <span className="logo-card__count label-sm text-dim">{tn("home.items", c.count)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </ThemeProvider>
  );
}

type Lists = [
  Awaited<ReturnType<typeof api.listCategories>>,
  Awaited<ReturnType<typeof api.listBrands>>,
  Awaited<ReturnType<typeof api.listVendors>>,
];

function cardsFor(view: View, tn: Text["tn"], ...[categories, brands, vendors]: Lists): Card[] {
  if (view === "vertical") {
    return categories.map((c) => ({ key: c.slug, to: `/category/${c.slug}`, name: c.name, note: tn("home.brands", c.brands.length), count: c.count }));
  }
  // the API gives verticals in their own order (Appliance, Plumbing ...); anything without a vertical goes last
  const order = new Map(categories.map((c, i) => [c.slug, i]));
  const rank = (x: { category?: { slug: string } | null }) => order.get(x.category?.slug ?? "") ?? categories.length;

  if (view === "vendor") {
    return vendors.filter((v) => v.count > 0)
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .map((v) => ({ key: v.slug, to: `/vendor/${v.slug}`, name: v.name, note: v.category?.name, count: v.count }));
  }
  return [...brands]
    .sort((a, b) => rank(a) - rank(b) || a.displayName.localeCompare(b.displayName))
    .map((b) => ({ key: b.slug, to: `/brand/${b.slug}`, name: b.displayName, logo: b.logo?.url, note: b.category?.name, count: b.count }));
}
