// app.js: Marketing Asset Library SPA (no build step, classic script so it also runs from file://).
// DOM is built with createElement, never innerHTML with data.
(function () {
const { buildIndex, search } = window.MUSearch;
const { buildRequest } = window.MUMail;
const { TYPES, normalize, status: statusOf, allCategories, assembleText, locations, regionsFor, locationText } = window.MUData;

const $ = (s, r = document) => r.querySelector(s);
const ICONS = {
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" width="44" height="44"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" width="44" height="44"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
  heart: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  pdfSm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
  emailSm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
};
// The top-right tag says Active / Upcoming / Archived (an Expired badge is not needed: Archived plus the end date on the card already says it).
const STATUS_BADGE = {};

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v; // ONLY used with the static ICONS above
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

// view: "all" (every campaign) or "fav" (favourites tab). Not remembered between visits.
const state = { q: "", cat: new Set(), type: new Set(), country: new Set(), region: new Set(), sort: "relevance", view: "all", status: new Set() }; // status: checkboxes in Filters, none ticked by default (= every campaign shows)
let cat, assets, idx, now, loc;
const typeLabel = (id) => (TYPES[id] ? TYPES[id].label : id);

// ---------- boot ----------------------------------------------------------
function boot() {
  cat = window.MARCONE_CATALOG;
  if (!cat || !Array.isArray(cat.assets)) {
    $("#results").replaceChildren(h("div", { class: "mu-alert mu-alert--error" },
      "Could not read data/assets.js. It is probably missing or has a typo (check commas and quotes). Open admin/index-builder.html to find the problem."));
    return;
  }
  now = new Date();
  loc = locations(cat);
  assets = normalize(cat);
  const files = (window.MARCONE_SEARCH_INDEX && window.MARCONE_SEARCH_INDEX.files) || {};
  idx = buildIndex(assets, assembleText(assets, files, (window.MARCONE_SEARCH_INDEX && window.MARCONE_SEARCH_INDEX.emails) || {}), { typeName: typeLabel });
  const title = (cat.settings && cat.settings.siteTitle) || "Marketing Asset Library";
  document.title = title; // browser tab title ("siteTitle" in assets.js); the page heading (h1) is set in index.html
  // Announcement bar (red strip above the nav): shown only while isActive and inside the Eastern-time window.
  const an = cat.announcement;
  if (window.MUData.announcementVisible(an, now)) {
    $("#announcement-text").textContent = an.message;
    const link = window.MUData.announcementLink(an), btn = $("#announcement-link");
    if (link) { btn.href = link; btn.textContent = "Click here"; btn.hidden = false; } else { btn.hidden = true; btn.removeAttribute("href"); } // no link, no button
    $("#announcement").hidden = false;
  }  const build = cat.settings && cat.settings.buildDate; // footer "Build 2026-11-25"
  if (build) { $("#build-tag").textContent = `Build ${build}`; $("#build-tag").hidden = false; }
  normalizeCountry();
  $("#q").value = ""; $("#sort").value = "relevance"; // everything except country (and favourites) starts fresh on every load
  render();
  openFromUrl();
}

// ---------- shareable link to one campaign ----------------------------------
// While a campaign's popup is open the page address carries ?id=<campaign id> (the id is the slug of its name, for example
// ?id=sacramento-ship-out-branch). Opening such a link opens that campaign's popup. An unknown id is ignored: no popup.
function setUrlId(id) {
  try {
    const u = new URL(window.location.href);
    if (id) u.searchParams.set("id", id); else u.searchParams.delete("id");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  } catch (e) { /* some browsers restrict address changes on file:// pages; the popup still works */ }
}
function shareUrl(id) {
  const u = new URL(window.location.href);
  u.search = ""; u.hash = ""; u.searchParams.set("id", id);
  return u.toString();
}
$("#viewer-share").addEventListener("click", async () => {
  if (!viewing) return;
  const url = shareUrl(viewing.id);
  try { await navigator.clipboard.writeText(url); toast("Link copied. Anyone who opens it lands on this campaign.", "success"); return; } catch (e) { /* fall through */ }
  try { // older browsers / blocked clipboard API: copy through a temporary text box
    const ta = h("textarea", { "aria-hidden": "true", style: "position:fixed;opacity:0;top:0;left:0" }); ta.value = url;
    $("#viewer-dialog").append(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove();
    if (ok) { toast("Link copied. Anyone who opens it lands on this campaign.", "success"); return; }
  } catch (e) { /* fall through */ }
  toast("Copy blocked by the browser. Copy this link from the address bar: " + url);
});
function openFromUrl() {
  let id = null;
  try { id = new URL(window.location.href).searchParams.get("id"); } catch (e) { return; }
  if (id == null) return;
  const a = assets.find((x) => x.id === id.trim().toLowerCase());
  if (a) openViewer(a); else setUrlId(null); // not a campaign: show the normal page and tidy the address
}

// ---------- country toggle (US / Canada) -----------------------------------
// Exactly one country is always selected. The ONLY things remembered between visits are this choice and the
// favourites (both in localStorage). Search, filters, sort and the tab all reset on every page load.
const STORE_KEY = "marcone-asset-library:country";
const getStored = () => { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } };
const setStored = (v) => { try { localStorage.setItem(STORE_KEY, v); } catch (e) { /* private mode / blocked: still works, just not remembered */ } };
function normalizeCountry() {
  const keys = Object.keys(loc);
  if (!keys.length) { state.country = new Set(); return; }
  const stored = getStored();
  const pick = keys.includes(stored) ? stored : (keys.includes("US") ? "US" : keys[0]);
  state.country = new Set([pick]);
  setStored(pick);
}
function setCountry(c) { state.country = new Set([c]); setStored(c); render(); }
function renderToggle() {
  const keys = Object.keys(loc), box = $("#country-toggle");
  $("#country-switch").hidden = !keys.length;
  if (box.children.length !== keys.length) box.replaceChildren(...keys.map((c) => h("button", { class: "mu-tab", type: "button", "data-country": c, onclick: () => setCountry(c) }, c)));
  for (const b of box.children) b.setAttribute("aria-pressed", String(state.country.has(b.dataset.country))); // updated in place so keyboard focus stays on the button
}

// ---------- favourites (saved in localStorage, shared across both countries) -
// Stored as a list of campaign ids (the slug of the campaign name), so renaming a campaign un-favourites it.
const FAV_KEY = "marcone-asset-library:favourites";
const favs = (() => {
  try { const v = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []); }
  catch (e) { return new Set(); }
})();
const saveFavs = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch (e) { /* blocked: works this visit only */ } };
const favCount = () => countryAssets().filter((a) => favs.has(a.id)).length;

function toggleFav(a, btn) {
  const on = !favs.has(a.id);
  on ? favs.add(a.id) : favs.delete(a.id);
  saveFavs();
  if (state.view === "fav") { render(); return; } // the card leaves the Favourites tab
  btn.setAttribute("aria-pressed", String(on)); // otherwise update in place (no card re-animation)
  if (on) { btn.classList.remove("fav-pop"); void btn.offsetWidth; btn.classList.add("fav-pop"); btn.addEventListener("animationend", (e) => { if (e.target === btn) btn.classList.remove("fav-pop"); }, { once: true }); } // the pop
  btn.setAttribute("aria-label", `${on ? "Remove from" : "Add to"} favourites: ${a.name}`);
  btn.title = on ? "Remove from favourites" : "Add to favourites";
  renderTabs();
}

// "All campaigns | Favourites (n)" tabs above the results.
function renderTabs() {
  const box = $("#view-tabs"), n = favCount();
  const want = [["all", "All campaigns"], ["fav", `Favourites (${n})`]];
  if (box.children.length !== want.length) box.replaceChildren(...want.map(([v]) => h("button", { class: "mu-tab", type: "button", "data-view": v, onclick: () => { state.view = v; render(); } })));
  want.forEach(([v, text], i) => { const b = box.children[i]; b.textContent = text; b.setAttribute("aria-pressed", String(state.view === v)); });
}

// ---------- filtering -----------------------------------------------------
// Within a filter: OR. Across filters: AND. By default only "live" campaigns show: isActive, started, not ended.
// The type filter matches campaigns that CONTAIN a PDF / an email.
// Country/region: a campaign with no countries applies to every country; one with no regions applies to every
// region of its countries. So "Ontario" matches a Canada-wide campaign but not a US-only one.
const appliesToCountry = (a, c) => window.MUData.appliesToCountry(a, c);
const appliesToRegion = (a, r) => window.MUData.appliesToRegion(a, r, loc);
// The Favourites tab shows your favourites whatever their status (expired ones are badged), within the chosen country.
const statusKey = (a) => { const s = statusOf(a, now); return s === "live" ? "active" : s === "scheduled" ? "scheduled" : "archived"; };
function passes(a, skip) {
  return (state.view !== "fav" || favs.has(a.id))
      && (skip === "status" || state.view === "fav" || !state.status.size || state.status.has(statusKey(a))) // Active = live campaigns; Upcoming = start date in the future; Archived = everything else (isActive false, ended); several ticked = any of them; none ticked = no status filter
      && (skip === "cat" || !state.cat.size || a.categories.some((c) => state.cat.has(c)))
      && (skip === "type" || !state.type.size || a.types.some((t) => state.type.has(t)))
      && (skip === "country" || !state.country.size || [...state.country].some((c) => appliesToCountry(a, c)))
      && (skip === "region" || !state.region.size || [...state.region].some((r) => appliesToRegion(a, r)));
}
// Everything is scoped to the chosen country: its regions, and the categories / types used by its campaigns.
// Anything selected that no longer exists in that scope is dropped BEFORE filtering.
const countryAssets = () => assets.filter((a) => !state.country.size || [...state.country].some((c) => appliesToCountry(a, c)));
function pruneRegions() {
  const ok = new Set(regionsFor(loc, state.country)); for (const r of [...state.region]) if (!ok.has(r)) state.region.delete(r);
  const sub = countryAssets(), cats = new Set(allCategories(sub)), types = new Set(sub.flatMap((a) => a.types));
  for (const c of [...state.cat]) if (!cats.has(c)) state.cat.delete(c);
  for (const t of [...state.type]) if (!types.has(t)) state.type.delete(t);
}

function computeResults() {
  const hits = search(idx, state.q);
  const all = hits || idx.map((r) => ({ asset: r.asset, score: 0, snippet: null }));
  let rows = all.filter((r) => passes(r.asset));
  const byStart = (a, b) => ((b.asset._start || 0) - (a.asset._start || 0));
  if (state.sort === "newest" || (state.sort === "relevance" && !hits)) rows = [...rows].sort(byStart);
  else if (state.sort === "name") rows = [...rows].sort((a, b) => a.asset.name.localeCompare(b.asset.name));
  return { rows, all };
}

// ---------- render --------------------------------------------------------
function render() {
  pruneRegions();
  renderToggle();
  renderRegions();
  renderTabs();
  const { rows, all } = computeResults();
  renderFilters(all);
  renderChips();
  $("#count").textContent = `${rows.length} ${rows.length === 1 ? "campaign" : "campaigns"}`;
  const list = $("#results");
  if (!rows.length && state.view === "fav" && !favCount()) {
    list.replaceChildren(h("div", { class: "empty" },
      h("p", { class: "heading-sm" }, "No favourites yet"),
      h("p", { class: "text-dim" }, "Tap the heart on a campaign to save it here. Favourites are remembered on this device."),
      h("button", { class: "mu-btn mu-btn--outline", type: "button", onclick: () => { state.view = "all"; render(); } }, "Browse all campaigns")));
    return;
  }
  if (!rows.length) {
    list.replaceChildren(h("div", { class: "empty" },
      h("p", { class: "heading-sm" }, "No campaigns match"),
      h("p", { class: "text-dim" }, "Try fewer filters or a different word. Can't find it? Ask for something similar:"),
      h("a", { class: "mu-btn mu-btn--outline", href: genericMailto() }, "Email Ryan")));
    return;
  }
  list.replaceChildren(...rows.map((r, i) => card(r, i)));
}

function genericMailto() {
  const s = cat.settings;
  const q = state.q ? ` (searched: "${state.q}")` : "";
  return `mailto:${s.requestEmail}?subject=${encodeURIComponent(`${s.requestSubjectPrefix}: looking for an asset`)}&body=${encodeURIComponent(`Hi Ryan,\r\n\r\nI could not find a marketing asset I was looking for${q}.\r\n\r\nWhat I need: \r\nCountry / region: \r\nNeeded by: \r\n\r\nThanks!`)}`;
}

const fmt = (d) => d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
function runText(a) {
  if (a._start && a._end) return `${fmt(a._start)} to ${fmt(a._end)}`;
  if (a._start && !a._end && a.types.length === 1 && a.types[0] === "email") return `Sent ${fmt(a._start)}`; // one-off email: its start date is the send date
  if (a._start) return `From ${fmt(a._start)}, no end date`;
  if (a._end) return `Until ${fmt(a._end)}`;
  return "No set dates";
}

function card({ asset: a, snippet }, i) {
  const st = statusOf(a, now), sb = STATUS_BADGE[st];
  const emailOnly = a.types.length === 1 && a.types[0] === "email";
  const isFav = favs.has(a.id);
  const favBtn = h("button", { class: "mu-btn mu-btn--sm mu-btn--outline mu-btn--icon card-fav", type: "button", "aria-pressed": String(isFav), "aria-label": `${isFav ? "Remove from" : "Add to"} favourites: ${a.name}`, title: isFav ? "Remove from favourites" : "Add to favourites", html: ICONS.heart });
  favBtn.addEventListener("click", () => toggleFav(a, favBtn));
  // Top-left: heart (favourite). Top-right: green "Active" / grey "Archived" tag. "Request this" lives in the View assets popup.
  const live = st === "live", sched = st === "scheduled";
  const statusTag = h("span", { class: "card-status " + (live ? "is-active" : sched ? "is-scheduled" : "is-archived") }, live ? "Active" : sched ? "Upcoming" : "Archived");
  // Optional "image" (or the older "thumbnail") fills the picture area; no image, or one that fails to load, shows the icon instead.
  const iconSpan = () => h("span", { html: emailOnly ? ICONS.email : ICONS.file });
  const picUrl = typeof (a.image || a.thumbnail) === "string" ? (a.image || a.thumbnail).trim() : "";
  let pic = iconSpan();
  if (picUrl) { pic = h("img", { src: picUrl, alt: "", loading: "lazy" }); pic.addEventListener("error", () => pic.replaceWith(iconSpan())); }
  // Bottom-right corner of the picture: the region, as a solid pill. (The date sits under the title, in the card body.)
  const regionText = Object.keys(loc).length ? locationText(a, loc) : "";
  const regionPill = regionText ? h("span", { class: "card-pill card-pill--right", title: regionText }, regionText) : null;
  const media = h("div", { class: "mu-card__media" }, pic, favBtn, statusTag, regionPill);
  const count = (list, kind) => list.length ? h("span", { class: "mu-badge mu-badge--primary" }, list.length > 1 ? `${list.length} ${typeLabel(kind)}s` : typeLabel(kind)) : null;
  const tags = h("div", { class: "cluster" },
    count(a.pdfs, "pdf"), count(a.emails, "email"),
    a.categories.map((c) => h("span", { class: "mu-badge" }, c)),
    sb && h("span", { class: `mu-badge ${sb[0]}` }, sb[1]));
  const body = h("div", { class: "mu-card__body" },
    tags,
    h("h3", { class: "heading-sm" }, a.name),
    h("p", { class: "label-sm text-dim" }, runText(a)),
    a.description && h("p", { class: "paragraph-sm text-dim" }, a.description),
    snippet && h("p", { class: "paragraph-sm snippet" }, snippet.map((p) => p.hit ? h("mark", { class: "mu-mark" }, p.t) : p.t)));
  const foot = h("div", { class: "mu-card__footer" },
    h("button", { class: "mu-btn card-view", type: "button", onclick: () => openViewer(a) }, h("span", { html: ICONS.eye }), "View assets"));  const el = h("article", { class: "mu-card animate-cascade-in" + (st === "live" ? "" : " is-dim") }, media, body, foot);
  el.style.animationDelay = `${Math.min(i, 12) * 30}ms`;
  return el;
}

// ---------- filters -------------------------------------------------------
// On small screens every filter group lives under one master "Filters" header that is collapsed by default
// (see #filters-toggle). Once it is opened the groups inside start open.
const groupState = {};
const groupOpen = (facet) => facet in groupState ? groupState[facet] : true;
function renderFilters(all) {
  const matchers = {
    type: (a, v) => a.types.includes(v), cat: (a, v) => a.categories.includes(v),
    country: (a, v) => appliesToCountry(a, v), region: (a, v) => appliesToRegion(a, v),
    status: (a, v) => statusKey(a) === v,
  };
  const count = (facet, value) => all.filter((r) => passes(r.asset, facet)).filter((r) => matchers[facet](r.asset, value)).length;
  const group = (title, facet, items) => h("details", { class: "mu-group", open: groupOpen(facet), ontoggle: (e) => { groupState[facet] = e.target.open; } }, h("summary", {}, title),
    h("div", { class: "mu-group__items" }, items.map((it) => {
      const input = h("input", { type: "checkbox", checked: state[facet].has(it.id), onchange: (e) => { e.target.checked ? state[facet].add(it.id) : state[facet].delete(it.id); render(); } });
      return h("label", { class: "mu-check" }, input, it.name, h("span", { class: "mu-check__count" }, String(count(facet, it.id))));
    })));
  // Categories are shared by PDFs and emails alike, so they are listed once for the whole country (not per type).
  const sub = countryAssets();
  $("#filters").replaceChildren(...[
    state.view === "fav" ? null : group("Status", "status", [{ id: "active", name: "Active" }, { id: "scheduled", name: "Upcoming" }, { id: "archived", name: "Archived" }]), // the Favourites tab shows favourites whatever their status
    group("Category", "cat", allCategories(sub).map((c) => ({ id: c, name: c }))),
    group("Asset Type", "type", Object.keys(TYPES).filter((t) => sub.some((a) => a.types.includes(t))).map((t) => ({ id: t, name: typeLabel(t) }))),
  ].filter(Boolean));
  const n = state.cat.size + state.type.size + state.region.size; // active filter count shown on the Filters headers (country is always on, so not counted)
  for (const id of ["#filters-count", "#filters-count-desktop"]) { $(id).textContent = String(n); $(id).hidden = !n; }
  $("#filters-clear").hidden = !(n + state.status.size);
}
$("#filters-clear").addEventListener("click", () => { ["cat", "type", "region", "status"].forEach((f) => state[f].clear()); render(); });

// Region toggles (top of page, under the country switch): only the chosen country's regions. None on = all regions.
function renderRegions() {
  const box = $("#region-toggle"), regs = regionsFor(loc, state.country);
  $("#region-switch").hidden = !regs.length;
  const keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const pill = (key, text, on, fn) => h("button", { class: "mu-pill", type: "button", "data-key": key, "aria-pressed": String(on), onclick: fn }, text);
  box.replaceChildren(
    pill("__all", "All regions", !state.region.size, () => { state.region.clear(); render(); }),
    // One region at a time: clicking the active region goes back to "All regions"; clicking another switches to it.
    ...regs.map((r) => pill(r, r, state.region.has(r), () => { state.region = state.region.has(r) ? new Set() : new Set([r]); render(); })));
  if (keep) { const b = [...box.children].find((x) => x.dataset.key === keep); if (b) b.focus(); } // keep keyboard focus after re-render
}

function renderChips() {
  const chips = [];
  for (const [facet, fn] of [["cat", (x) => x], ["type", typeLabel]]) // country and regions are the top toggles, not chips
    for (const id of state[facet]) chips.push(h("span", { class: "mu-chip" }, fn(id), h("button", { type: "button", "aria-label": `Remove ${fn(id)}`, onclick: () => { state[facet].delete(id); render(); } }, "×")));
  if (chips.length) chips.push(h("button", { class: "mu-btn mu-btn--ghost", type: "button", onclick: () => { ["cat", "type"].forEach((f) => state[f].clear()); render(); } }, "Clear filters"));
  $("#chips").replaceChildren(...chips);
}

// ---------- request dialog (preview + mailto + copy fallback) -------------
// The subject and message are editable. The mailto link is rebuilt from whatever is in the boxes
// (so it also works on click, middle-click and "copy link address").
const MAX_MAILTO = 1800;
function currentDraft() {
  const subject = $("#req-subject").value;
  const body = $("#req-body").value.replace(/\r?\n/g, "\r\n"); // mail clients expect CRLF
  return { to: cat.settings.requestEmail, subject, body };
}
function refreshDraft() {
  const d = currentDraft();
  const href = window.MUMail.mailtoHref(d.to, d.subject, d.body);
  $("#req-send").href = href;
  $("#req-hint").textContent = href.length > MAX_MAILTO
    ? "This message is long: some email apps may cut it off. Shorten it, or use Copy text and paste it into a new email."
    : "";
}
// One popup, two views: "assets" (list + preview) and "request" (editable email). showView swaps them and the heading follows.
let draftFor = null; // which campaign the request draft belongs to
function showView(name) {
  const req = name === "request";
  $("#view-assets").hidden = req;
  $("#view-request").hidden = !req;
  $("#viewer-title").textContent = req ? "Request this asset" : viewing.name;
  $("#viewer-sub").textContent = req ? viewing.name : assetCountText(viewing);
}
function showRequest(a) {
  if (draftFor !== a.id) { // keep any edits when going back and forth; start fresh for a different campaign
    const req = buildRequest(a, cat.settings);
    $("#req-to").textContent = req.to;
    $("#req-subject").value = req.subject;
    $("#req-body").value = req.body.replace(/\r\n/g, "\n");
    draftFor = a.id;
  }
  refreshDraft();
  showView("request");
  $("#req-body").focus();
}
$("#req-copy").addEventListener("click", async () => {
  const d = currentDraft();
  try { await navigator.clipboard.writeText(`To: ${d.to}\nSubject: ${d.subject}\n\n${$("#req-body").value}`); toast("Copied. Paste it into a new email.", "success"); }
  catch { toast("Copy blocked by the browser. Select the text and copy it manually."); }
});
$("#req-back").addEventListener("click", () => { showView("assets"); const b = $("#viewer-list").querySelector('[aria-current="true"]'); if (b) b.focus(); });$("#req-subject").addEventListener("input", refreshDraft);
$("#req-body").addEventListener("input", refreshDraft);
$("#req-send").addEventListener("click", refreshDraft);
// kind "success" = green. The stack is a manual popover so it sits in the top layer, above the open modal popup.
function toast(msg, kind) {
  const box = $("#toasts"), t = h("div", { class: "mu-toast" + (kind === "success" ? " mu-toast--success" : ""), role: "status" }, msg);
  box.append(t);
  try { if (box.showPopover && !box.matches(":popover-open")) box.showPopover(); } catch (e) { /* no popover support: falls back to the normal fixed position */ }
  setTimeout(() => { t.remove(); try { if (!box.children.length && box.hidePopover && box.matches(":popover-open")) box.hidePopover(); } catch (e) {} }, 3500);
}

// ---------- asset viewer popup ----------------------------------------------
// Left: one button per PDF / email. Right: a preview frame (the first PDF, or the first email, is shown by default).
// Footer: "Request this" swaps this popup for the request popup; "Open asset" opens the current asset in a new tab.
let viewing = null;
const assetCountText = (a) => { const n = viewerItems(a).length; return `${n} ${n === 1 ? "asset" : "assets"}`; };
function viewerItems(a) {
  const out = [];
  for (const kind of ["pdf", "email"]) {
    const list = kind === "pdf" ? a.pdfs : a.emails;
    list.forEach((l, i) => out.push({ kind, url: l.url, text: `${typeLabel(kind)}${list.length > 1 ? " " + (i + 1) : ""}${l.label ? ": " + l.label : ""}` }));
  }
  return out;
}
let loadingTimer;
function setLoading(on) {
  clearTimeout(loadingTimer);
  $("#viewer-loading").hidden = !on;
  if (on) loadingTimer = setTimeout(() => setLoading(false), 20000); // never leave it spinning if a page never reports back
}
$("#viewer-frame").addEventListener("load", () => { if ($("#viewer-frame").getAttribute("src") !== "about:blank") setLoading(false); });
function openViewer(a) {
  viewing = a; draftFor = null;
  const items = viewerItems(a), frame = $("#viewer-frame"), list = $("#viewer-list");
  const select = (i) => {
    const it = items[i];
    [...list.children].forEach((b, n) => b.setAttribute("aria-current", String(n === i)));
    // Emails are third-party pages: sandbox them. PDFs need the browser's built-in viewer, which a sandbox would block.
    if (it.kind === "email") frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
    else frame.removeAttribute("sandbox");
    setLoading(true); // spinner until the preview has loaded, so a slow page does not look like a lag
    frame.src = it.url;
    $("#viewer-open").href = it.url;
  };
  list.replaceChildren(...items.map((it, n) => h("button", { class: "viewer__item", type: "button", title: it.text, onclick: () => select(n) }, h("span", { html: it.kind === "pdf" ? ICONS.pdfSm : ICONS.emailSm }), h("span", { class: "viewer__text" }, it.text))));
  select(0);
  showView("assets");
  lockScroll(true);
  setUrlId(a.id);
  $("#viewer-dialog").showModal();
  const first = list.querySelector('[aria-current="true"]'); if (first) first.focus(); // not the close button
}
// Closing (button, backdrop click, or Esc) stops the preview and forgets the draft.
// While the popup is open the page behind it must not scroll. Hiding the page scrollbar would shift the layout sideways, so
// the scrollbar's width is added back as padding while locked.
function lockScroll(on) {
  const root = document.documentElement;
  if (on && !root.classList.contains("modal-open")) root.style.setProperty("--scrollbar-w", (window.innerWidth - root.clientWidth) + "px");
  root.classList.toggle("modal-open", on);
}
function resetViewer() { setLoading(false); $("#viewer-frame").src = "about:blank"; draftFor = null; lockScroll(false); setUrlId(null); }
function closeViewer() { $("#viewer-dialog").close(); resetViewer(); }
$("#viewer-close").addEventListener("click", closeViewer);
// The Close button is the ONLY way to close the popup, so nothing typed in the request form is lost by accident:
// clicking outside does nothing, and Esc is blocked (both the key itself and the dialog's "cancel" event).
$("#viewer-dialog").addEventListener("cancel", (e) => e.preventDefault());
$("#viewer-dialog").addEventListener("keydown", (e) => { if (e.key === "Escape") e.preventDefault(); });
$("#viewer-dialog").addEventListener("close", resetViewer); // stop loading / playing when closed
$("#viewer-request").addEventListener("click", () => { if (viewing) showRequest(viewing); });

// On phones, the country toggle and the region pills are grouped inside the collapsible Filters panel (cleaner layout).
// On larger screens they go back to their own row above the results.
(function () {
  const row = $(".switch-row"), panel = $("#filters-panel"), layout = $(".layout");
  const mq = window.matchMedia("(max-width: 899px)");
  const place = () => { if (mq.matches) { if (row.parentElement !== panel) panel.prepend(row); } else if (row.parentElement === panel) layout.before(row); };
  place();
  if (mq.addEventListener) mq.addEventListener("change", place); else if (mq.addListener) mq.addListener(place);
})();// ---------- wiring --------------------------------------------------------
$("#filters-toggle").addEventListener("click", (e) => {
  const aside = e.currentTarget.closest("aside"), open = aside.classList.toggle("filters-open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
let debounce;
$("#q").addEventListener("input", (e) => { clearTimeout(debounce); debounce = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 120); });
$("#sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
$("#year").textContent = new Date().getFullYear();
(window.MUGate && window.MUGate.ready ? window.MUGate.ready : Promise.resolve()).then(boot); // waits for sign-in when the gate is on
// Only the red announcement bar is pinned to the top of the window; tell the CSS how tall it is (0 when hidden, and it changes if it wraps)
// so the sidebar can stick just below them.
(function () {
  const bars = $("#announcement");
  const sync = () => document.documentElement.style.setProperty("--topbar-h", bars.offsetHeight + "px");
  sync();
  if (window.ResizeObserver) new ResizeObserver(sync).observe(bars);
  window.addEventListener("resize", sync);
})();
})();
