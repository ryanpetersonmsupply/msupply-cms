import { Link, useOutletContext } from "react-router-dom";
import { AssetList } from "../components/AssetList";
import type { BrandContext } from "./BrandLayout";

/**
 * domain.com/brand/<slug>: the brand's hero (logo, name, vertical, tagline), then the country selector, filters and its
 * files. Tags are not repeated here: they are in the filters. The hero sits on the page background, which is light, so
 * it uses the brand's light-background logo.
 */
export function BrandPage() {
  const { brand } = useOutletContext<BrandContext>();

  return (
    <>
      <section className="brand-hero">
        {brand.logo?.url && <img className="brand-hero__logo" src={brand.logo.url} alt={brand.displayName} draggable={false} />}
        <h1 className="display">{brand.displayName}</h1>
        {brand.category && (
          <p className="label-sm text-dim">
            Vertical: <Link to={`/category/${brand.category.slug}`}>{brand.category.name}</Link>
          </p>
        )}
        {brand.tagline && <p className="paragraph text-dim">{brand.tagline}</p>}
        {brand.description && brand.description !== brand.tagline && <p className="paragraph-sm text-dim">{brand.description}</p>}
      </section>

      <AssetList
        scope={{ kind: "brand", slug: brand.slug }}
        basePath={`/brand/${brand.slug}`}
        brand={brand}
        countries={brand.countries}
        contact={brand.contact}
        about={brand.displayName}
        emptyText={`${brand.displayName} has no published files right now.`}
      />
    </>
  );
}
