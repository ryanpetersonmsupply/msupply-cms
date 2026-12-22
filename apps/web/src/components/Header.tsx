import { Link, useNavigate } from "react-router-dom";
import type { ApiBrand } from "@msupply/shared";
import { useText } from "../text";

/**
 * Brand masthead. On the left, an arrow back to the home page (all brands). Then the brand's logo for dark backgrounds,
 * because the header is dark; a brand with no dark-background logo shows its name instead, never a light logo on a dark
 * bar and never a white patch behind it. On the right, the brand switcher when more than one brand is active.
 */
export function Header({ brand, brands }: { brand: ApiBrand; brands: ApiBrand[] }) {
  const { t } = useText();
  const nav = useNavigate();
  const logo = brand.logoOnDark?.url ?? null;
  return (
    <header className="mu-header">
      <div className="mu-header__brand">
        <Link className="back-link" to="/" aria-label={t("nav.allBrands")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
          </svg>
        </Link>
        <Link className="header-brand" to={`/brand/${brand.slug}`} aria-label={t("site.home", { site: brand.displayName })}>
          {logo
            ? <img className="header-brand__logo" src={logo} alt={brand.displayName} draggable={false} />
            : <span className="header-brand__name">{brand.displayName}</span>}
        </Link>
      </div>
      <div className="mu-header__side mu-header__side--end">
        {brands.length > 1 && (
          <label className="brand-switch">
            <span className="sr-only">{t("nav.switchBrand")}</span>
            <select className="mu-select" value={brand.slug} onChange={(e) => nav(`/brand/${e.target.value}`)}>
              {[...new Set(brands.map((b) => b.category?.name ?? ""))].map((cat) => (
                <optgroup key={cat || "other"} label={cat || t("nav.otherBrands")}>
                  {brands.filter((b) => (b.category?.name ?? "") === cat).map((b) => <option key={b.slug} value={b.slug}>{b.displayName}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
    </header>
  );
}
