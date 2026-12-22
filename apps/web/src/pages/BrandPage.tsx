import { useOutletContext } from "react-router-dom";
import { AssetList } from "../components/AssetList";
import type { BrandContext } from "./BrandLayout";

/**
 * domain.com/brand/<slug>: the brand's name and tagline, then the country selector, filters and its files.
 * The heading goes into the results column (above the search box), so the filters sidebar runs the full height beside
 * it. No logo here: it is already in the nav. Tags are not repeated either: they are in the filters.
 */
export function BrandPage() {
  const { brand } = useOutletContext<BrandContext>();

  const header = (
    <section className="brand-hero">
      <h1 className="heading">{brand.displayName}</h1>
      {brand.tagline && <p className="paragraph text-dim">{brand.tagline}</p>}
      {brand.description && brand.description !== brand.tagline && <p className="paragraph-sm text-dim">{brand.description}</p>}
    </section>
  );

  return (
    <AssetList
      scope={{ kind: "brand", slug: brand.slug }}
      basePath={`/brand/${brand.slug}`}
      countries={brand.countries}
      contact={brand.contact}
      about={brand.displayName}
      header={header}
    />
  );
}
