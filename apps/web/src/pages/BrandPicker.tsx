import { Link } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";

/**
 * "/" : the way in. A light header with the full-colour msupply logo, a hero image, then one card per brand (overlaid
 * on the bottom of the hero) showing only its logo
 * (the version drawn for light backgrounds), its name and its vertical. The whole card opens the brand.
 * Below the cards, one quiet line each for the verticals and the vendors, so those pages stay reachable.
 */
export function BrandPicker() {
  const brands = useAsync(() => api.listBrands(), []);
  const cats = useAsync(() => api.listCategories(), []);
  const vendors = useAsync(() => api.listVendors(), []);

  if (brands.loading && !brands.data) return <div className="page container"><div className="mu-skeleton" style={{ height: "10rem" }} /></div>;
  if (brands.error) return <div className="page container"><div className="mu-alert mu-alert--error">Could not load the library. Please try again.</div></div>;

  const all = brands.data ?? [];
  const order = new Map((cats.data ?? []).map((c, i) => [c.slug, i]));
  // vertical order first (Appliance, Plumbing ...), then the brand's own order as the API gives it
  const sorted = [...all].sort((a, b) => (order.get(a.category?.slug ?? "") ?? 99) - (order.get(b.category?.slug ?? "") ?? 99));
  const shownVendors = (vendors.data ?? []).filter((v) => v.count > 0);

  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: "msupply.cms", noindex: true }}>
      <header className="mu-header mu-header--light">
        <div className="mu-header__brand">
          <img className="mu-header__logo" src="/msupply-logo.png" alt="msupply.cms" width={170} height={36} />
        </div>
      </header>
      {/* the hero image (public/home-hero.svg, swap it for a photo any time) with the brand cards overlaid on its lower edge */}
      <section className="home-hero" aria-labelledby="home-title">
        <div className="container home-hero__inner">
          <h1 id="home-title" className="home-hero__title">Brands</h1>
          <p className="home-hero__copy">Catalogs, flyers and emails for every brand.</p>
        </div>
      </section>
      <main className="container page home-page">
        <ul className="logo-cards" role="list">
          {sorted.map((b) => (
            <li key={b.slug}>
              <Link className="logo-card" to={`/brand/${b.slug}`}>
                <span className="logo-card__logo">
                  {b.logo?.url ? <img src={b.logo.url} alt="" loading="lazy" /> : <span className="logo-card__initial" aria-hidden="true">{b.displayName.charAt(0)}</span>}
                </span>
                <span className="logo-card__name heading-sm">{b.displayName}</span>
                {b.category && <span className="logo-card__vertical label-sm text-dim">{b.category.name}</span>}
              </Link>
            </li>
          ))}
        </ul>
        {!all.length && <p className="text-dim">No brands are active yet.</p>}

        {((cats.data ?? []).length > 0 || shownVendors.length > 0) && (
          <nav className="home-more paragraph-sm text-dim" aria-label="Other ways to browse">
            {(cats.data ?? []).length > 0 && (
              <p>Everything in a vertical: {(cats.data ?? []).map((c, i) => (
                <span key={c.slug}>{i > 0 && " · "}<Link to={`/category/${c.slug}`}>{c.name}</Link></span>
              ))}</p>
            )}
            {shownVendors.length > 0 && (
              <p>Vendors: {shownVendors.map((v, i) => (
                <span key={v.slug}>{i > 0 && " · "}<Link to={`/vendor/${v.slug}`}>{v.name}</Link></span>
              ))}</p>
            )}
          </nav>
        )}
      </main>
    </ThemeProvider>
  );
}
