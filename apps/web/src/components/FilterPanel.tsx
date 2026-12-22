import { useState } from "react";
import { type ApiFacet, type ApiFacets } from "@msupply/shared";
import type { Filters } from "../hooks";
import { useText } from "../text";

interface Props {
  filters: Filters;
  facets?: ApiFacets;
  statusCounts?: { active: number; archived: number };
  onChange: (patch: Partial<Filters>) => void;
  onClear: () => void;
  /** opens the "Can't find what you need?" dialog; sits at the bottom of the sidebar */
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

export function FilterPanel({ filters, facets, statusCounts, onChange, onClear, onContact }: Props) {
  const { t } = useText();
  const [open, setOpen] = useState(false); // phones: collapsed under one "Filters" header
  const activeCount = filters.content.length + filters.vendor.length + filters.type.length + filters.tag.length + filters.region.length + filters.brand.length + filters.status.length;

  // regions come from their own collection, each under one country: one group per country that has files here
  const regions = facets?.regions ?? [];
  const regionCountries = [...new Map(regions.map((r) => [r.country.code, r.country])).values()];
  // the aside runs the full height of the row (that is where the dividing line lives); the inner block is what sticks
  return (
    <aside aria-label={t("filters.title")} className={open ? "filters-open" : ""}>
      <div className="filters-sticky">
      <h2 className="filters-heading heading-sm">
        {t("filters.title")} {activeCount > 0 && <span className="mu-badge mu-badge--primary">{activeCount}</span>}
        {activeCount > 0 && <button type="button" className="filters-clear" onClick={onClear}>{t("filters.clearAll")}</button>}
      </h2>
      <button type="button" className="mu-btn mu-btn--outline filters-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="cluster" style={{ gap: ".5rem" }}>{t("filters.title")} {activeCount > 0 && <span className="mu-badge mu-badge--primary">{activeCount}</span>}</span>
        <svg className="filters-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div className="filters-panel">
        {/* only worth showing when there is something archived (or a status is picked) */}
        {((statusCounts?.archived ?? 0) > 0 || filters.status.length > 0) && (
          <Group title={t("filters.status")} name="status"
            items={[{ value: "active", label: t("status.active"), count: statusCounts?.active ?? 0 }, { value: "archived", label: t("status.archived"), count: statusCounts?.archived ?? 0 }]}
            selected={filters.status} onToggle={(v, on) => onChange({ status: toggle(filters.status, v, on) })} />
        )}
        {/* PDF or Email; only worth showing when the page holds both (or one is already picked) */}
        {((facets?.contentTypes ?? []).length > 1 || filters.content.length > 0) && (
          <Group title={t("filters.contentType")} name="content" items={facets?.contentTypes ?? []} selected={filters.content} onToggle={(v, on) => onChange({ content: toggle(filters.content, v, on) })} />
        )}
        <Group title={t("filters.brand")} name="brand" items={facets?.brands ?? []} selected={filters.brand} onToggle={(v, on) => onChange({ brand: toggle(filters.brand, v, on) })} />
        <Group title={t("filters.type")} name="type" items={facets?.types ?? []} selected={filters.type} onToggle={(v, on) => onChange({ type: toggle(filters.type, v, on) })} />
        <Group title={t("filters.vendor")} name="vendor" items={facets?.vendors ?? []} selected={filters.vendor} onToggle={(v, on) => onChange({ vendor: toggle(filters.vendor, v, on) })} />
        {regionCountries.map((c) => (
          <Group key={c.code} title={t("filters.regions", { country: c.name })} name={`region-${c.code}`} items={regions.filter((r) => r.country.code === c.code)} selected={filters.region} onToggle={(v, on) => onChange({ region: toggle(filters.region, v, on) })} />
        ))}
        <Group title={t("filters.tags")} name="tag" items={facets?.tags ?? []} selected={filters.tag} onToggle={(v, on) => onChange({ tag: toggle(filters.tag, v, on) })} />
        {onContact && (
          <div className="filters-contact">
            <p className="paragraph-sm text-dim">{t("contact.title")}</p>
            <button type="button" className="mu-btn mu-btn--sm" onClick={onContact}>{t("contact.button")}</button>
          </div>
        )}
      </div>
      </div>
    </aside>
  );
}
