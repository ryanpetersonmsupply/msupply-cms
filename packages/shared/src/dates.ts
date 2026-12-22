// Start and end dates mean a day at the company, not in the visitor's time zone: "November 6" reads the same in Vancouver
// as in New York. Stored as an instant, read and written as a day in this zone.
export const LIBRARY_TIME_ZONE = "America/New_York";

/** How far the library's clock is from UTC at that instant, in milliseconds (daylight saving included). */
const offsetAt = (t: number): number => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: LIBRARY_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
    .formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
};

/** "2026-11-06T00:00:00" or "2026-11-06", as the library's clock reads it, to an instant. A text that names its zone is kept. */
export function libraryDate(input: string | null | undefined, endOfDay = false): Date | null {
  const s = String(input ?? "").trim();
  if (!s) return null;
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(s) && s.includes("T")) return new Date(s);
  const wall = Date.parse(`${s.includes("T") ? s : `${s}T${endOfDay ? "23:59:59" : "00:00:00"}`}Z`);
  if (isNaN(wall)) return null;
  return new Date(wall - offsetAt(wall - offsetAt(wall)));
}

/** The day to show, in the visitor's language: "Nov 6, 2026". */
export function formatLibraryDate(input: string | null | undefined, locale?: string): string {
  const d = libraryDate(input);
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString(locale, { timeZone: LIBRARY_TIME_ZONE, year: "numeric", month: "short", day: "numeric" }) : "";
}
