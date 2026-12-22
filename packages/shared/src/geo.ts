// The countries the library knows. Country is the high-level selector on every list page. Regions sit under a country and
// are a collection in Strapi (seeded from seed/regions.json), not a list in the code.

export interface Country {
  /** short code, stored on brands and assets */
  code: string;
  /** what the selector shows */
  name: string;
}

export const COUNTRIES: Country[] = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
];

/** Accepts a code or a name ("CA", "ca", "Canada") and returns the code, or null. */
export function countryCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const v = String(input).trim().toLowerCase();
  const hit = COUNTRIES.find((c) => c.code.toLowerCase() === v || c.name.toLowerCase() === v);
  if (hit) return hit.code;
  if (v === "canada") return "CA";
  if (v === "usa" || v === "united states of america" || v === "u.s." || v === "us") return "US";
  return null;
}

export function countryName(code: string): string {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code;
}
