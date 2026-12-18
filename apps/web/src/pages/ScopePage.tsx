import { Link, useParams } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { AssetList } from "../components/AssetList";
import { Footer } from "../components/Footer";
import { NotFound } from "./NotFound";

/**
 * Browsing across brands:
 *   /category/:category   everything in a vertical (Appliance, Plumbing), whichever brand or vendor it belongs to
 *   /vendor/:vendor       everything that carries one vendor (GE Plumbing, Whirlpool), including vendor-owned flyers
 * Both list only live files; the Archived view stays on the brand pages.
 */
export function ScopePage({ kind }: { kind: "category" | "vendor" }) {
  const params = useParams();
  const slug = (kind === "category" ? params.category : params.vendor) ?? "";
  const scope = { kind, slug } as const;
  const s = useAsync(() => api.getScope(scope), [kind, slug]);

  if (s.loading && !s.data) return <div className="page container"><div className="mu-skeleton" style={{ height: "10rem" }} /></div>;
  if (!s.data) return <NotFound />;
  const scopeData = s.data;
  const base = `/${kind}/${slug}`;

  // the heading block sits in the results column, above the search box
  const header = (
    <section className="brand-hero">
      <h1 className="display">{scopeData.name}</h1>
      <p className="paragraph text-dim">
        {kind === "category" ? "Everything in this vertical, across its brands and vendors." : "Every file that carries this vendor."}
      </p>
      {scopeData.description && <p className="paragraph-sm text-dim">{scopeData.description}</p>}
      {kind === "vendor" && scopeData.category && (
        <p className="label-sm text-dim">Vertical: <Link to={`/category/${scopeData.category.slug}`}>{scopeData.category.name}</Link></p>
      )}
      {scopeData.brands.length > 0 && (
        <div className="cluster brand-tags">
          {scopeData.brands.map((b) => <Link key={b.slug} className="mu-pill" to={`/brand/${b.slug}`}>{b.displayName}</Link>)}
        </div>
      )}
    </section>
  );

  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: `${scopeData.name} | msupply.cms`, noindex: true }}>
      <header className="mu-header">
        <div className="mu-header__brand">
          <Link className="back-link" to="/" aria-label="All brands">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
            </svg>
          </Link>
          <Link to="/" aria-label="msupply.cms home">
            <img className="mu-header__logo" src="/msupply-logo-white.png" alt="msupply.cms" width={153} height={32} draggable={false} />
          </Link>
        </div>
      </header>
      <main className="container page">
        <AssetList
          scope={scope}
          basePath={base}
          countries={scopeData.countries}
          contact={scopeData.contact}
          about={scopeData.name}
          emptyText={`${scopeData.name} has no published files right now.`}
          header={header}
        />
      </main>
      <Footer />
    </ThemeProvider>
  );
}
