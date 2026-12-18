import { Link, useNavigate } from "react-router-dom";
import type { ApiBrand } from "@msupply/shared";

/** Masthead: the brand's logo (links to the brand page) and, when more than one brand is active, a brand switcher. */
export function Header({ brand, brands }: { brand: ApiBrand; brands: ApiBrand[] }) {
  const nav = useNavigate();
  const logo = brand.logo?.url ?? "/marcone-logo.svg";
  return (
    <header className="mu-header">
      <div className="mu-header__brand">
        <Link to={`/brand/${brand.slug}`} aria-label={`${brand.displayName} home`}>
          <img className="mu-header__logo" src={logo} alt={brand.displayName} width={153} height={32} draggable={false} />
        </Link>
      </div>
      {brands.length > 1 && (
        <div className="mu-header__side mu-header__side--end">
          <label className="brand-switch">
            <span className="sr-only">Switch brand</span>
            <select className="mu-select" value={brand.slug} onChange={(e) => nav(`/brand/${e.target.value}`)}>
              {[...new Set(brands.map((b) => b.category?.name ?? ""))].map((cat) => (
                <optgroup key={cat || "other"} label={cat || "Other"}>
                  {brands.filter((b) => (b.category?.name ?? "") === cat).map((b) => <option key={b.slug} value={b.slug}>{b.displayName}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
      )}
    </header>
  );
}
