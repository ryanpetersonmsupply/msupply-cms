// search.js: tiny dependency-free ranked search over asset metadata + extracted PDF text.
// Classic script (no modules) so the site also works when index.html is opened straight from disk.
(function () {
const norm = (s) => (s || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const tokenize = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

// Every string value anywhere on a campaign is searchable (name, description, categories, countries, regions,
// link labels, and any field added later). Ranking: name > description/tags/labels > other text (links, dates) > PDF text.
// Keys that are bookkeeping rather than content are skipped; links and dates count, but rank lower.
const SKIP_KEYS = new Set(["id", "types", "name"]);
const LOW_KEYS = new Set(["url", "image", "thumbnail", "startDate", "endDate"]);
function collectStrings(v, key, meta, low) {
  if (v == null) return;
  if (typeof v === "string") { (LOW_KEYS.has(key) ? low : meta).push(v); return; }
  if (Array.isArray(v)) { v.forEach((x) => collectStrings(x, key, meta, low)); return; }
  if (typeof v === "object" && !(v instanceof Date)) {
    for (const k of Object.keys(v)) if (!SKIP_KEYS.has(k) && k[0] !== "_") collectStrings(v[k], k, meta, low);
  }
}

/**
 * Build a searchable record per asset.
 * @param assets   normalized campaigns
 * @param textById { [assetId]: { text: string } } PDF text per campaign
 * @param lookup   { typeName(id) } display names for "pdf" / "email"
 */
function buildIndex(assets, textById = {}, lookup = {}) {
  return assets.map((a) => {
    const body = textById[a.id]?.text || "", kw = (textById[a.id]?.keywords || []).join(" ");
    const meta = [], low = [];
    for (const k of Object.keys(a)) if (!SKIP_KEYS.has(k) && k[0] !== "_") collectStrings(a[k], k, meta, low);
    for (const t of a.types || []) { const n = lookup.typeName?.(t); if (n) meta.push(n); }
    return {
      asset: a,
      body,
      fields: {
        title: tokenize(a.name),
        meta: tokenize(meta.join(" ")),
        kw: tokenize(kw), // keywords extracted from the PDFs / emails by the importer
        low: tokenize(low.join(" ")),
        body: tokenize(body),
      },
    };
  });
}

function termHits(tokens, term, isLast) {
  // exact = 1.0, prefix = 0.7 (prefix only for >=2 chars; always allowed on the term being typed)
  let best = 0;
  for (const t of tokens) {
    if (t === term) return 1;
    if (term.length >= 2 && t.startsWith(term)) best = Math.max(best, isLast ? 0.7 : 0.6);
  }
  return best;
}

/** Returns [{asset, score, snippet}] sorted by score. Every query term must match somewhere (AND). */
function search(index, query) {
  const terms = tokenize(query);
  if (!terms.length) return null; // null = no query, caller shows everything
  const out = [];
  for (const rec of index) {
    let score = 0, ok = true;
    terms.forEach((term, i) => {
      const last = i === terms.length - 1;
      const t = termHits(rec.fields.title, term, last) * 6;
      const m = termHits(rec.fields.meta, term, last) * 2.5;
      const k = termHits(rec.fields.kw, term, last) * 1.6;
      const l = termHits(rec.fields.low, term, last) * 1.2;
      const b = termHits(rec.fields.body, term, last) * 1;
      const s = Math.max(t, m, k, l, b) + (t && m ? 0.5 : 0);
      if (!s) ok = false; else score += s;
    });
    if (!ok) continue;
    out.push({ asset: rec.asset, score, snippet: makeSnippet(rec.body, terms) });
  }
  return out.sort((a, b) => b.score - a.score || a.asset.name.localeCompare(b.asset.name));
}

/** ~170 character excerpt around the first body hit, as an array of {t, hit} parts (no HTML, safe to render). */
function makeSnippet(body, terms) {
  if (!body) return null;
  const lower = norm(body);
  let pos = -1;
  for (const term of terms) { const p = lower.indexOf(term); if (p >= 0 && (pos < 0 || p < pos)) pos = p; }
  if (pos < 0) return null;
  const start = Math.max(0, pos - 60), end = Math.min(body.length, pos + 110);
  const raw = body.slice(start, end).replace(/\s+/g, " ");
  const parts = [], rlow = norm(raw);
  const ranges = [];
  for (const term of terms) { let i = 0; while ((i = rlow.indexOf(term, i)) >= 0) { ranges.push([i, i + term.length]); i += term.length; } }
  ranges.sort((a, b) => a[0] - b[0]);
  let cur = 0;
  for (const [s, e] of ranges) { if (s < cur) continue; if (s > cur) parts.push({ t: raw.slice(cur, s) }); parts.push({ t: raw.slice(s, e), hit: true }); cur = e; }
  if (cur < raw.length) parts.push({ t: raw.slice(cur) });
  if (start > 0) parts.unshift({ t: "… " });
  if (end < body.length) parts.push({ t: " …" });
  return parts;
}

window.MUSearch = { buildIndex, search, tokenize };
})();
