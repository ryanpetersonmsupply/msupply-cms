import { useState } from "react";
import { countryCode, isRegion, REGIONS, type ApiBrand, type ApiFacet, type ApiFacets } from "@msupply/shared";
import type { Filters } from "../hooks";

interface Props {
  /** only on a brand page: enables the Archived view */
  brand?: ApiBrand;
  filters: Filters;
  facets?: ApiFacets;
  statusCounts?: { active: number; archived: number };
  onChange: (patch: Partial<Filters>) => void;
  onClear: () => void;
  /** opens the "Cannot find what you need?" dialog; sits at the bottom of the sidebar */
  onContact?: () => void;
}

function Group({ title, name, items, selected, onToggle }: { title: string; name: string; items: ApiFacet[]; selected: string[]; onToggle: (v: string, on: boolean) => void }) {
  // a choice that matches nothing is not offered, and a group with no choices left is not drawn
  const shown = items.filter((it) => it.count > 0 || selected.includes(it.value));
  if (!shown.length) return null;
  return (
    <details className="mu-group" open>
      <summary>{title}</summary>
      <div className="mu-group__items">
        {shown.map((it) => (
          <label className="mu-check" key={it.value}>
            <input type="checkbox" name={name} checked={selected.includes(it.value)} onChange={(e) => onToggle(it.value, e.target.checked)} />
            {it.label}
            <span className="mu-check__count">{it.count}</span>
          </label>
        ))}
      </div>
    </details>
  );
}

const toggle = (list: string[], v: string, on: boolean) => (on ? [...new Set([...list, v])] : list.filter((x) => x !== v));

export function FilterPanel({ brand, filters, facets, statusCounts, onChange, onClear, onContact }: Props) {
  const [open, setOpen] = useState(false); // phones: collapsed under one "Filters" header
  const activeCount = filters.content.length + filters.vendor.length + filters.type.length + filters.tag.length + filters.brand.length + (filters.status.length === 1 && filters.status[0] === "active" ? 0 : 1);

  // A region is stored as a tag, so each country's regions are its own group of the tag filter. Only regions that have
  // files are listed, so a brand with no Canadian content never shows a Canadian Regions group.
  const tagFacets = facets?.tags ?? [];
  const regionsOf = (code: string): ApiFacet[] => {
    const list = REGIONS[code] ?? [];
    return list.map((r) => tagFacets.find((t) => t.value === r)).filter((f): f is ApiFacet => !!f && f.count > 0);
  };
  const usRegions = regionsOf("US");
  const caRegions = regionsOf("CA");
  // everything that is not a region or a country name stays under Tags
  const plainTags = tagFacets.filter((t) => !isRegion(t.value) && !countryCode(t.value));
  // the aside runs the full height of the row (that is where the dividing line lives); the inner block is what sticks
  return (
    <aside aria-label="Filters" className={open ? "filters-open" : ""}>
      <div className="filters-sticky">
      <h2 className="filters-heading heading-sm">
        Filters {activeCount > 0 && <span className="mu-badge mu-badge--primary">{activeCount}</span>}
        {activeCount > 0 && <button type="button" className="filters-clear" onClick={onClear}>Clear all</button>}
      </h2>
      <button type="button" className="mu-btn mu-btn--outline filters-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="cluster" style={{ gap: ".5rem" }}>Filters {activeCount > 0 && <span className="mu-badge mu-badge--primary">{activeCount}</span>}</span>
        <svg className="filters-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div className="filters-panel">
        {brand?.showArchived && (
          <Group title="Status" name="status"
            items={[{ value: "active", label: "Active", count: statusCounts?.active ?? 0 }, { value: "archived", label: "Archived", count: statusCounts?.archived ?? 0 }]}
            selected={filters.status} onToggle={(v, on) => onChange({ status: toggle(filters.status, v, on) })} />
        )}
        {/* PDF or Email; only worth showing when the page holds both (or one is already picked) */}
        {((facets?.contentTypes ?? []).length > 1 || filters.content.length > 0) && (
          <Group title="Content type" name="content" items={facets?.contentTypes ?? []} selected={filters.content} onToggle={(v, on) => onChange({ content: toggle(filters.content, v, on) })} />
        )}
        <Group title="Brand" name="brand" items={facets?.brands ?? []} selected={filters.brand} onToggle={(v, on) => onChange({ brand: toggle(filters.brand, v, on) })} />
        <Group title="Type" name="type" items={facets?.types ?? []} selected={filters.type} onToggle={(v, on) => onChange({ type: toggle(filters.type, v, on) })} />
        <Group title="Vendor" name="vendor" items={facets?.vendors ?? []} selected={filters.vendor} onToggle={(v, on) => onChange({ vendor: toggle(filters.vendor, v, on) })} />
        <Group title="United States Regions" name="us-region" items={usRegions} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        <Group title="Canadian Regions" name="ca-region" items={caRegions} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        <Group title="Tags" name="tag" items={plainTags} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        {onContact && (
          <div className="filters-contact">
            <p className="paragraph-sm text-dim">Cannot find what you need?</p>
            <button type="button" className="mu-btn mu-btn--sm" onClick={onContact}>Ask us for it</button>
          </div>
        )}
      </div>
      </div>
    </aside>
  );
}
