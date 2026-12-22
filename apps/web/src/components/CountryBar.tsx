import type { ApiFacet } from "@msupply/shared";
import { useText } from "../text";

/**
 * The high-level country selector, above the results. It only appears when this page actually holds files for more than
 * one country: a brand that sells only in the United States has nothing to choose, so no bar is drawn. Regions live
 * under it in the filters sidebar, one group per country.
 */
export function CountryBar({ options, value, onChange }: {
  /** countries that have files here, with their counts (from the list facets) */
  options: ApiFacet[];
  /** "" means every country */
  value: string;
  onChange: (code: string) => void;
}) {
  const { t } = useText();
  if (options.length < 2) return null;

  const all = [{ value: "", label: t("country.all"), count: 0 }, ...options];
  return (
    <div className="country-bar" role="group" aria-label={t("country.label")}>
      {all.map((c) => (
        <button key={c.value || "all"} type="button" className="country-bar__btn" aria-pressed={value === c.value} onClick={() => onChange(c.value)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}
