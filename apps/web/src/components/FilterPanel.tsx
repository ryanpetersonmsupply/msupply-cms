import { useState } from "react";
import { countryCode, isRegion, regionsFor, type ApiBrand, type ApiFacet, type ApiFacets } from "@msupply/shared";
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
  if (!items.length) return null;
  return (
    <details className="mu-group" open>
      <summary>{title}</summary>
      <div className="mu-group__items">
        {items.map((it) => (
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
  const activeCount = filters.vendor.length + filters.type.length + filters.tag.length + filters.brand.length + (filters.status.length === 1 && filters.status[0] === "active" ? 0 : 1);

  // Regions sit under the country selector: the list is the country's own regions, not only the ones that have files,
  // so the geography always reads the same. A region is stored as a tag, so picking one sets the tag filter.
  const tagFacets = facets?.tags ?? [];
  const countOf = (name: string) => tagFacets.find((t) => t.value === name)?.count ?? 0;
  const regionItems: ApiFacet[] = regionsFor(filters.country ? [filters.country] : null).map((r) => ({ value: r, label: r, count: countOf(r) }));
  // everything that is not a region or a country name stays under Tags
  const plainTags = tagFacets.filter((t) => !isRegion(t.value) && !countryCode(t.value));
  return (
    <aside aria-label="Filters" className={open ? "filters-open" : ""}>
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
        <Group title="Brand" name="brand" items={facets?.brands ?? []} selected={filters.brand} onToggle={(v, on) => onChange({ brand: toggle(filters.brand, v, on) })} />
        <Group title="Type" name="type" items={facets?.types ?? []} selected={filters.type} onToggle={(v, on) => onChange({ type: toggle(filters.type, v, on) })} />
        <Group title="Vendor" name="vendor" items={facets?.vendors ?? []} selected={filters.vendor} onToggle={(v, on) => onChange({ vendor: toggle(filters.vendor, v, on) })} />
        <Group title="Regions" name="region" items={regionItems} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        <Group title="Tags" name="tag" items={plainTags} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        {onContact && (
          <div className="filters-contact">
            <p className="paragraph-sm text-dim">Cannot find what you need?</p>
            <button type="button" className="mu-btn mu-btn--sm" onClick={onContact}>Ask us for it</button>
          </div>
        )}
      </div>
    </aside>
  );
}
