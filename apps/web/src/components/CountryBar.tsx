import type { ApiCountryRef } from "@msupply/shared";

/**
 * The high-level country selector, above the results. It is not a filter chip: a brand states the countries it operates
 * in, and this picks one of them. Regions live under it in the filters sidebar. One country means nothing to choose, so
 * the bar shows that country as a plain label instead of buttons.
 */
export function CountryBar({ countries, value, onChange }: {
  countries: ApiCountryRef[];
  /** "" means every country */
  value: string;
  onChange: (code: string) => void;
}) {
  if (!countries.length) return null;

  if (countries.length === 1) {
    return <p className="country-bar country-bar--single label-sm text-dim">{countries[0].name}</p>;
  }

  const options = [{ code: "", name: "All countries" }, ...countries];
  return (
    <div className="country-bar" role="group" aria-label="Country">
      {options.map((c) => (
        <button key={c.code || "all"} type="button" className="country-bar__btn" aria-pressed={value === c.code} onClick={() => onChange(c.code)}>
          {c.name}
        </button>
      ))}
    </div>
  );
}
