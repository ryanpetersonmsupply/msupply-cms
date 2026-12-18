import { Link } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";

/**
 * "/" : the way in. Each vertical (Appliance, Plumbing) is a heading with a link to the whole vertical, the business
 * units under it, and the vendors whose files it carries (GE Plumbing, Whirlpool ...).
 */
export function BrandPicker() {
  const brands = useAsync(() => api.listBrands(), []);
  const cats = useAsync(() => api.listCategories(), []);
  const vendors = useAsync(() => api.listVendors(), []);

  if (brands.loading && !brands.data) return <div className="page container"><div className="mu-skeleton" style={{ height: "10rem" }} /></div>;
  if (brands.error) return <div className="page container"><div className="mu-alert mu-alert--error">Could not load the library. Please try again.</div></div>;

  const all = brands.data ?? [];
  const known = cats.data ?? [];
  // verticals in their set order, then anything whose vertical is missing
  const groups = [
    ...known.map((c) => ({ slug: c.slug, name: c.name, brands: all.filter((b) => b.category?.slug === c.slug) })),
    ...(all.some((b) => !b.category) ? [{ slug: "other", name: "Other", brands: all.filter((b) => !b.category) }] : []),
  ].filter((g) => g.brands.length > 0 || g.slug !== "other");

  const vendorsOf = (slug: string) => (vendors.data ?? []).filter((v) => v.category?.slug === slug && v.count > 0);

  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: "msupply.cms", noindex: true }}>
      <header className="mu-header"><div className="mu-header__brand"><img className="mu-header__logo" src="/msupply-logo-white.png" alt="msupply.cms" width={170} height={36} /></div></header>
      <main className="container page">
        <h1 className="heading-lg">msupply.cms</h1>
        <p className="paragraph text-dim">Browse by vertical, by brand or by vendor.</p>
        {groups.map((g) => (
          <section key={g.slug} className="category-group">
            <h2 className="heading-md">
              {g.slug === "other" ? g.name : <Link to={`/category/${g.slug}`}>{g.name}</Link>}
            </h2>
            {g.slug !== "other" && <p className="paragraph-sm text-dim"><Link to={`/category/${g.slug}`}>See everything in {g.name}</Link></p>}
            <div className="grid">
              {g.brands.map((b) => (
                <article className="mu-card" key={b.slug}>
                  <div className="mu-card__body">
                    {b.logo?.url && <img className="card-logo" src={b.logo.url} alt={b.displayName} loading="lazy" />}
                    <h3 className="heading-sm">{b.displayName}</h3>
                    {b.tagline && <p className="paragraph-sm text-dim">{b.tagline}</p>}
                  </div>
                  <div className="mu-card__footer"><Link className="mu-btn card-view" to={`/brand/${b.slug}`}>Open library</Link></div>
                </article>
              ))}
            </div>
            {vendorsOf(g.slug).length > 0 && (
              <>
                <p className="label text-dim vendor-label">Vendors</p>
                <div className="cluster brand-tags">
                  {vendorsOf(g.slug).map((v) => (
                    <Link key={v.slug} className="mu-pill" to={`/vendor/${v.slug}`}>{v.name} ({v.count})</Link>
                  ))}
                </div>
              </>
            )}
          </section>
        ))}
        {!all.length && <p className="text-dim">No brands are active yet.</p>}
      </main>
    </ThemeProvider>
  );
}
