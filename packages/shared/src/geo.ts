// Countries and the regions that belong to them. Country is the high-level selector on every list page; region is a
// filter under it. The lists come from the old campaign library, so region names carry over unchanged.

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

export const REGIONS: Record<string, string[]> = {
  US: ["Northeast", "Southeast", "Midwest", "Southwest", "Northwest"],
  CA: ["West", "Prairies", "Ontario", "Quebec", "East"],
};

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

/** Every region of the given countries, in country order. No countries given means every region. */
export function regionsFor(codes: string[] | null | undefined): string[] {
  const list = codes?.length ? codes : COUNTRIES.map((c) => c.code);
  return list.flatMap((c) => REGIONS[c] ?? []);
}

/** The country a region belongs to, or null when the name is not a region. */
export function countryOfRegion(region: string): string | null {
  const v = region.trim().toLowerCase();
  for (const [code, list] of Object.entries(REGIONS)) {
    if (list.some((r) => r.toLowerCase() === v)) return code;
  }
  return null;
}

export const isRegion = (name: string): boolean => countryOfRegion(name) !== null;
