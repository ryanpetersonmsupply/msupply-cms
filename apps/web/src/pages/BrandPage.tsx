import { Link, useOutletContext } from "react-router-dom";
import { useFilters } from "../hooks";
import { AssetList } from "../components/AssetList";
import { AttributesBlock } from "../components/AttributesBlock";
import type { BrandContext } from "./BrandLayout";

/** domain.com/brand/<slug>: the brand's header block (tagline, attributes, tag chips), filters and its files. */
export function BrandPage() {
  const { brand } = useOutletContext<BrandContext>();
  const { filters, update } = useFilters();

  return (
    <>
      <section className="brand-hero">
        <h1 className="display">{brand.displayName}</h1>
        {brand.category && (
          <p className="label-sm text-dim">
            Vertical: <Link to={`/category/${brand.category.slug}`}>{brand.category.name}</Link>
          </p>
        )}
        {brand.tagline && <p className="paragraph text-dim">{brand.tagline}</p>}
        {brand.description && brand.description !== brand.tagline && <p className="paragraph-sm text-dim">{brand.description}</p>}
        <AttributesBlock brand={brand} />
        {brand.tags.length > 0 && (
          <div className="cluster brand-tags" role="group" aria-label="Quick tags">
            {brand.tags.map((t) => {
              const on = filters.tag.includes(t.name);
              return (
                <button key={t.slug} type="button" className="mu-pill" aria-pressed={on}
                  onClick={() => update({ tag: on ? filters.tag.filter((x) => x !== t.name) : [...filters.tag, t.name] })}>
                  {t.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <AssetList
        scope={{ kind: "brand", slug: brand.slug }}
        basePath={`/brand/${brand.slug}`}
        brand={brand}
        contact={brand.contact}
        about={brand.displayName}
        emptyText={`${brand.displayName} has no published files right now.`}
      />
    </>
  );
}
