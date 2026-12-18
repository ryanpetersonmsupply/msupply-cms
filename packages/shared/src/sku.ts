// SKU / part number extraction by pattern rules (no AI). The generic rule finds tokens that mix digits with letters or
// dashes. Brand-specific rules (Wolverine Brass, Delta, Novo ...) are added to SKU_RULES once real sample catalogs are
// available: see docs/sku-rules.md. Admins can always edit the extracted list on the asset.

export interface SkuHit {
  sku: string; // as printed, uppercased
  normalized: string; // letters and digits only, uppercased (what search compares)
  page: number; // 1-based
}

/** "111-032", "111032", "rp 111032" and "RP111032" all normalise alike. */
export function normalizeSku(s: string): string {
  return String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export interface SkuRule {
  name: string;
  pattern: RegExp; // must be global
  /** optional extra check on the raw match */
  accept?: (raw: string) => boolean;
}

const YEAR = /^(19|20)\d{2}$/;
const PHONE = /^\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}$/;
const ZIP = /^\d{5}(-\d{4})?$/;
const DATE = /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/;

/** Letters and digits (and - . /) in one token, at least one digit, 4 to 24 characters. */
export const GENERIC_RULE: SkuRule = {
  name: "generic",
  pattern: /(?<![A-Za-z0-9])[A-Za-z0-9]{1,8}(?:[-./][A-Za-z0-9]{1,10}){0,3}(?![A-Za-z0-9])/g,
  accept(raw) {
    const t = raw.trim();
    if (t.length < 4 || t.length > 24) return false;
    if (!/\d/.test(t)) return false;
    if (YEAR.test(t) || PHONE.test(t) || ZIP.test(t) || DATE.test(t)) return false;
    // pure digits must be long enough to be a part number (not a page number, quantity or price)
    if (/^\d+$/.test(t) && t.length < 5) return false;
    // lone decimals like 1.25 or 3/4 are measurements, not parts
    if (/^\d+([./]\d+)+$/.test(t)) return false;
    return true;
  },
};

/** Brand rules go here (most specific first). Empty until sample catalogs are provided. */
export const SKU_RULES: SkuRule[] = [GENERIC_RULE];

/** Finds SKU candidates on each page (pages[0] is page 1). Each SKU is reported once per page. */
export function extractSkus(pages: string[], rules: SkuRule[] = SKU_RULES): SkuHit[] {
  const out: SkuHit[] = [];
  pages.forEach((text, i) => {
    const seen = new Set<string>();
    for (const rule of rules) {
      const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes("g") ? rule.pattern.flags : rule.pattern.flags + "g");
      for (const m of String(text ?? "").matchAll(re)) {
        const raw = m[0];
        if (rule.accept && !rule.accept(raw)) continue;
        const normalized = normalizeSku(raw);
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        out.push({ sku: raw.toUpperCase(), normalized, page: i + 1 });
      }
    }
  });
  return out;
}

/** A search query that looks like a part number (so exact SKU matches should rank first). */
export function looksLikeSku(query: string): boolean {
  const q = String(query ?? "").trim();
  if (!q || /\s{2,}/.test(q) || q.split(/\s+/).length > 2) return false;
  const n = normalizeSku(q);
  return n.length >= 4 && /\d/.test(n);
}
