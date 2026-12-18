import { Link, useNavigate } from "react-router-dom";
import type { ApiBrand } from "@msupply/shared";

/**
 * Brand masthead: the brand's own logo on a light chip (the logos are drawn for light backgrounds), the brand switcher
 * when more than one brand is active, and the white mSupply mark on the right, which leads back to the platform home.
 */
export function Header({ brand, brands }: { brand: ApiBrand; brands: ApiBrand[] }) {
  const nav = useNavigate();
  const logo = brand.logo?.url ?? "/marcone-logo-light.png";
  return (
    <header className="mu-header">
      <div className="mu-header__brand">
        <Link className="brand-logo-chip" to={`/brand/${brand.slug}`} aria-label={`${brand.displayName} home`}>
          <img src={logo} alt={brand.displayName} draggable={false} />
        </Link>
      </div>
      <div className="mu-header__side mu-header__side--end">
        {brands.length > 1 && (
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
        )}
        <Link className="platform-mark" to="/" aria-label="msupply.cms home">
          <span className="platform-mark__label">Part of</span>
          <img src="/msupply-logo-white.png" alt="msupply.cms" draggable={false} />
        </Link>
      </div>
    </header>
  );
}
