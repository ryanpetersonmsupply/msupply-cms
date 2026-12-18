// Pulls searchable facts out of a PDF's file name and text: product phrases ("4ft drain hose"), common keywords, a clean
// display name, the year and the kind of document. Pure functions, used by the worker (on every upload) and by the
// ingest script (apps/worker/src/ingest.ts).
import { slugify } from "./slug";

const UNIT_CANON: Record<string, string> = {
  ft: "ft", foot: "ft", feet: "ft", in: "in", inch: "in", inches: "in", mm: "mm", cm: "cm",
  gal: "gal", gallon: "gal", gallons: "gal", gpm: "gpm", psi: "psi", btu: "btu", kw: "kw", hp: "hp", oz: "oz", lb: "lb", lbs: "lb",
  volt: "v", volts: "v", amp: "a", amps: "a",
};
const UNIT_WORDS = Object.keys(UNIT_CANON).join("|");

const STOP = new Set(("a an and are as at be by for from has have in is it its of on or that the this to was were will with your you our we " +
  "all any can more most not new each per than then them their these those into out up over only also other such may use used using call visit " +
  "page pages www com www. contact phone fax email inc llc co ltd copyright rights reserved").split(/\s+/));

/**
 * Lower-case text with the spaces inside measurements removed, so "4 ft drain hose", "4-ft drain hose", "4ft drain hose"
 * and '4" drain hose' all compare equal. Used for the stored phrases and for the search words.
 */
export function normalizeText(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/(\d)\s*["\u201d\u2033]/g, "$1in")
    .replace(new RegExp(`(\\d)\\s*-?\\s*(${UNIT_WORDS})\\b`, "g"), (_m, n: string, u: string) => `${n}${UNIT_CANON[u]}`)
    .replace(/\s+/g, " ")
    .trim();
}

const MEASURE = new RegExp(`(\\d+(?:\\.\\d+)?(?:/\\d+)?)\\s?-?\\s?(${UNIT_WORDS})\\b((?:[ \\t]+[A-Za-z][A-Za-z-]+){1,3})`, "gi");

/** Measurement-led product phrases: "4ft drain hose", "50 gal electric water heater" -> "50gal electric water heater". */
export function extractMeasurePhrases(pages: string[]): string[] {
  const counts = new Map<string, number>();
  for (const page of pages) {
    for (const m of page.matchAll(MEASURE)) {
      const words: string[] = [];
      for (const w of m[3].trim().split(/\s+/)) { if (STOP.has(w.toLowerCase())) break; words.push(w.toLowerCase()); }
      if (!words.length) continue;
      const phrase = `${m[1]}${UNIT_CANON[m[2].toLowerCase()]} ${words.join(" ")}`;
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([p]) => p);
}

/** Two and three word phrases that repeat in the text ("press fittings", "water heater"), most repeated first. */
export function extractFrequentPhrases(pages: string[], max = 25): string[] {
  const counts = new Map<string, number>();
  for (const page of pages) {
    for (const line of page.toLowerCase().split(/[\n.;:!?()|\u2022]+/)) {
      const words = line.match(/[a-z][a-z-]{2,}/g) ?? [];
      for (let n = 2; n <= 3; n++) {
        for (let i = 0; i + n <= words.length; i++) {
          const gram = words.slice(i, i + n);
          if (STOP.has(gram[0]) || STOP.has(gram[n - 1])) continue;
          const key = gram.join(" ");
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] * b[0].length - a[1] * a[0].length || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([p]) => p);
}

/** Everything worth searching that is not already a full sentence on a page: measurement phrases first, then repeated phrases. */
export function extractKeywords(pages: string[], opts: { maxMeasure?: number; maxFrequent?: number } = {}): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => { const k = normalizeText(p); if (k && !seen.has(k)) { seen.add(k); out.push(p); } };
  extractMeasurePhrases(pages).slice(0, opts.maxMeasure ?? 40).forEach(add);
  extractFrequentPhrases(pages, opts.maxFrequent ?? 25).forEach(add);
  return out;
}

/** Joins two keyword lists (yours first), dropping repeats, capped. */
export function mergeKeywords(first: unknown, second: string[], cap = 80): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const list = [...(Array.isArray(first) ? first.map(String) : []), ...second];
  for (const p of list) { const k = normalizeText(p); if (k && !seen.has(k)) { seen.add(k); out.push(p); } }
  return out.slice(0, cap);
}

export interface FilenameInfo {
  /** readable title made from the file name */
  displayName: string;
  slug: string;
  year: number | null;
  /** "Brochure", "Flyer", "Product Guide", "Catalog" ... when the name says so */
  type: string | null;
}

const TYPE_WORDS: [RegExp, string][] = [
  [/\bsell\s*sheet\b/i, "Sell Sheet"], [/\bprice\s*list\b/i, "Price List"], [/\bproduct\s*guide\b/i, "Product Guide"],
  [/\bbrochure\b/i, "Brochure"], [/\bfl(?:y|ie)r\b/i, "Flyer"], [/\bcatalog(?:ue)?\b/i, "Catalog"],
  [/\bguide\b/i, "Guide"], [/\bmanual\b/i, "Manual"], [/\bspec(?:ification)?s?\b/i, "Spec Sheet"],
];

export function parseFilename(fileName: string): FilenameInfo {
  const base = String(fileName ?? "").replace(/^.*[\\/]/, "").replace(/\.[A-Za-z0-9]{2,4}$/, "");
  const displayName = base
    .replace(/\(\d+\)\s*$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_]+/g, " ")
    .replace(/\s+-\s+|-{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const year = /\b((?:19|20)\d\d)\b/.exec(displayName);
  const type = TYPE_WORDS.find(([re]) => re.test(displayName))?.[1] ?? null;
  return { displayName, slug: slugify(displayName), year: year ? Number(year[1]) : null, type };
}

/** Which of the given names (or aliases) appear as whole words in the text. */
export function findMentions<T extends { name: string; aliases?: string[] }>(text: string, candidates: T[]): T[] {
  const hay = ` ${String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  return candidates.filter((c) => [c.name, ...(c.aliases ?? [])].some((n) => {
    const needle = ` ${n.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
    return needle.trim().length > 1 && hay.includes(needle);
  }));
}
