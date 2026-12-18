import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useFilters } from "../hooks";
import { AssetList } from "../components/AssetList";
import { AttributesBlock } from "../components/AttributesBlock";
import { RequestForm } from "../components/RequestForm";
import type { BrandContext } from "./BrandLayout";

/** domain.com/brand/<slug>: the brand's header block (tagline, attributes, tag chips), filters and its files. */
export function BrandPage() {
  const { brand } = useOutletContext<BrandContext>();
  const { filters, update } = useFilters();
  const [askOpen, setAskOpen] = useState(false);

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
        emptyText={`${brand.displayName} has no published files right now.`}
      >
        <div className="ask-more">
          <p className="paragraph-sm text-dim">Cannot find what you need?</p>
          <button type="button" className="mu-btn mu-btn--outline" aria-expanded={askOpen} onClick={() => setAskOpen((o) => !o)}>Send us a request</button>
        </div>
        {askOpen && <RequestForm brand={brand.slug} defaultType="new_asset" title={`Request something from ${brand.displayName}`} />}
      </AssetList>
    </>
  );
}
