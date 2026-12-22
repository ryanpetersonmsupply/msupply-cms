import { Link, useParams } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { AssetList } from "../components/AssetList";
import { Footer } from "../components/Footer";
import { NotFound } from "./NotFound";
import { useText } from "../text";

/**
 * Browsing across brands:
 *   /category/:category   everything in a vertical (Appliance, Plumbing), whichever brand or vendor it belongs to
 *   /vendor/:vendor       everything that carries one vendor (GE Plumbing, Whirlpool), including vendor-owned flyers
 */
export function ScopePage({ kind }: { kind: "category" | "vendor" }) {
  const { t } = useText();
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
      <h1 className="heading">{scopeData.name}</h1>
      <p className="paragraph text-dim">
        {kind === "category" ? t("category.copy") : t("vendor.copy")}
      </p>
      {scopeData.description && <p className="paragraph-sm text-dim">{scopeData.description}</p>}
      {kind === "vendor" && scopeData.category && (
        <p className="label-sm text-dim">{t("vendor.vertical")} <Link to={`/category/${scopeData.category.slug}`}>{scopeData.category.name}</Link></p>
      )}
      {scopeData.brands.length > 0 && (
        <div className="cluster brand-tags">
          {scopeData.brands.map((b) => <Link key={b.slug} className="mu-pill" to={`/brand/${b.slug}`}>{b.displayName}</Link>)}
        </div>
      )}
    </section>
  );

  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: `${scopeData.name} | ${t("site.name")}`, noindex: true }}>
      <header className="mu-header">
        <div className="mu-header__brand">
          <Link className="back-link" to="/" aria-label={t("nav.allBrands")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
            </svg>
          </Link>
          <Link to="/" aria-label={t("site.home", { site: t("site.name") })}>
            <img className="mu-header__logo" src="/msupply-logo-white.png" alt={t("site.name")} width={153} height={32} draggable={false} />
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
          header={header}
        />
      </main>
      <Footer />
    </ThemeProvider>
  );
}
