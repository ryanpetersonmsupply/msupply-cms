// data.js: turns data/assets.js into render-ready campaigns, decides each campaign's status, validates the file.
// Classic script (works from file://). Shared by the app, the admin page and the self-test.
//
// A campaign has: name, description?, startDate?, endDate?, isActive, categories[], pdfs[], emails[].
// pdfs / emails are lists of links: { "label": "optional text", "url": "https://..." } (a bare "https://..." string also works).
(function () {
  var TYPES = {
    pdf:   { label: "PDF",   action: "View PDF" },
    email: { label: "Email", action: "View email" }
  };

  function slugify(s) {
    return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "campaign";
  }

  // Accepts "2026-09-01" (date only) or "2026-09-01T08:00:00" (local time) or a full ISO string with offset.
  // A date-only endDate means "through the end of that day".
  function parseDate(v, endOfDay) {
    if (!v) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3], endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0) : new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }

  // Lowercase file name at the end of a URL; used to match a PDF to its extracted text.
  function fileKey(u) {
    try { return decodeURIComponent(String(u || "").split("#")[0].split("?")[0].split("/").pop()).toLowerCase(); }
    catch (e) { return String(u || "").toLowerCase(); }
  }

  function toLinks(v) {
    if (v == null || v === "") return [];
    if (!Array.isArray(v)) v = [v];
    return v.map(function (x) {
      return typeof x === "string" ? { label: "", url: x } : { label: (x && x.label) || "", url: (x && x.url) || "" };
    });
  }

  function strList(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string" && x; }) : []; }

  // { "US": ["Southwest", ...], "Canada": [...] } from the catalog, or {} if missing.
  function locations(cat) { return cat && cat.locations && typeof cat.locations === "object" && !Array.isArray(cat.locations) ? cat.locations : {}; }

  // Regions to offer given the chosen countries (a Set). None chosen = every region.
  function regionsFor(loc, selectedCountries) {
    var out = [];
    Object.keys(loc).forEach(function (c) { if (!selectedCountries || !selectedCountries.size || selectedCountries.has(c)) (loc[c] || []).forEach(function (r) { if (out.indexOf(r) < 0) out.push(r); }); });
    return out;
  }

  // A campaign with no countries applies to every country; one with no regions applies to every region of its countries.
  function appliesToCountry(a, c) { return !a.countries.length || a.countries.indexOf(c) >= 0; }
  function appliesToRegion(a, r, loc) {
    if (a.regions.length) return a.regions.indexOf(r) >= 0;
    if (!a.countries.length) return true;
    return Object.keys(loc).some(function (c) { return (loc[c] || []).indexOf(r) >= 0 && a.countries.indexOf(c) >= 0; });
  }

  // Human text for a campaign's location, e.g. "US: Midwest, Northeast · Canada (all regions)".
  function locationText(a, loc) {
    if (!a.countries.length) return a.regions.length ? a.regions.join(", ") : "All countries";
    return a.countries.map(function (c) {
      var rs = (loc[c] || []).filter(function (r) { return a.regions.indexOf(r) >= 0; });
      return rs.length ? c + ": " + rs.join(", ") : c + " (all regions)";
    }).join(" · ");
  }

  // Adds: id (slug of name, unique), pdfs[], emails[], types[] ("pdf"/"email" present), _start, _end.
  // isActive defaults to true. startDate omitted = treated as already started (the date it was published).
  // Older single-link entries ({assetType, url}) are still understood.
  function normalize(cat) {
    var seen = {};
    return ((cat && cat.assets) || []).map(function (a) {
      var base = slugify(typeof a.id === "string" && a.id.trim() ? a.id : a.name), id = base, n = 2;
      while (seen[id]) id = base + "-" + n++;
      seen[id] = 1;
      var pdfs = toLinks(a.pdfs), emails = toLinks(a.emails);
      if (a.url && (a.assetType === "pdf" || a.assetType === "email")) (a.assetType === "pdf" ? pdfs : emails).push({ label: "", url: a.url });
      return Object.assign({}, a, {
        id: id, pdfs: pdfs, emails: emails,
        countries: strList(a.countries), regions: strList(a.regions),
        types: [pdfs.length ? "pdf" : null, emails.length ? "email" : null].filter(Boolean),
        isActive: a.isActive !== false,
        categories: Array.isArray(a.categories) ? a.categories.filter(Boolean) : [],
        _start: parseDate(a.startDate, false),
        _end: parseDate(a.endDate, true)
      });
    });
  }

  // "live" (shown by default) | "scheduled" (start in the future) | "expired" (end passed) | "archived" (isActive false)
  function status(a, now) {
    now = now || new Date();
    if (a.isActive === false) return "archived"; // isActive false = archived
    if (a._start && a._start > now) return "scheduled";
    if (a._end && a._end < now) return "expired";
    // A one-off email (email only, a send date but no end date) is archived once that send date has passed.
    // Give it an endDate to keep it active for a window.
    if (a._start && !a._end && a.types && a.types.length === 1 && a.types[0] === "email") return "expired";
    return "live";
  }

  function allCategories(assets) {
    var map = {};
    assets.forEach(function (a) { a.categories.forEach(function (c) { map[c] = 1; }); });
    return Object.keys(map).sort(function (x, y) { return x.toLowerCase().localeCompare(y.toLowerCase()); });
  }

  // Searchable text per campaign = the extracted text of all its PDFs. `files` is { "file.pdf": {text} } from search-index.js.
  // Key for an email link in the search index: the address, lowercase, without #fragment or a trailing slash.
  function emailKey(u) { return String(u || "").trim().toLowerCase().replace(/#.*$/, "").replace(/\/+$/, ""); }

  // Per campaign: { text, keywords } built from the extracted text of its PDFs (files, keyed by file name) and of its emails
  // (emails, keyed by emailKey). Keywords are the importer's extracted keyword lists, merged without duplicates.
  function assembleText(assets, files, emails) {
    var out = {};
    files = files || {}; emails = emails || {};
    assets.forEach(function (a) {
      var seen = {}, parts = [], kws = [], kseen = {};
      function take(rec) {
        if (rec.text) parts.push(rec.text);
        (rec.keywords || []).forEach(function (k) { if (!kseen[k]) { kseen[k] = 1; kws.push(k); } });
      }
      a.pdfs.forEach(function (p) { var k = fileKey(p.url); if (!seen["f" + k] && files[k] && (files[k].text || files[k].keywords)) { seen["f" + k] = 1; take(files[k]); } });
      a.emails.forEach(function (e) { var k = emailKey(e.url); if (!seen["e" + k] && emails[k] && (emails[k].text || emails[k].keywords)) { seen["e" + k] = 1; take(emails[k]); } });
      if (parts.length || kws.length) out[a.id] = { text: parts.join(" "), keywords: kws };
    });
    return out;
  }

  // ---- Announcement bar: dates are EASTERN TIME (America/New_York), whatever time zone the viewer is in ----
  function etOffsetMinutes(utcMs) { // offset of New York from UTC at that instant, in minutes (EST = -300, EDT = -240)
    var f = etOffsetMinutes._f || (etOffsetMinutes._f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
    var p = {}; f.formatToParts(new Date(utcMs)).forEach(function (x) { if (x.type !== "literal") p[x.type] = +x.value; });
    var wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second);
    return Math.round((wallAsUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
  }
  // "2026-11-27" or "2026-11-27T08:30:00" read as New York wall-clock time -> a real moment (Date). A date with no time is
  // 00:00:00, or 23:59:59 when endOfDay is true. Strings that already carry a Z / offset are taken as written.
  function parseEastern(v, endOfDay) {
    if (!v) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(v).trim());
    if (!m) { var d0 = new Date(v); return isNaN(d0.getTime()) ? null : d0; }
    var hasTime = m[4] != null;
    var h = hasTime ? +m[4] : (endOfDay ? 23 : 0), mi = hasTime ? +m[5] : (endOfDay ? 59 : 0), s = hasTime ? +(m[6] || 0) : (endOfDay ? 59 : 0);
    var wall = Date.UTC(+m[1], +m[2] - 1, +m[3], h, mi, s);
    var guess = wall - etOffsetMinutes(wall) * 60000;     // first estimate
    return new Date(wall - etOffsetMinutes(guess) * 60000); // re-check the offset at the estimate (daylight-saving edges)
  }
  // Show the bar only when: isActive is true, there is a message, and now is inside [startDate, endDate] (Eastern time).
  function announcementVisible(an, now) {
    if (!an || typeof an !== "object" || an.isActive !== true) return false;
    if (typeof an.message !== "string" || !an.message.trim()) return false;
    now = now || new Date();
    var start = parseEastern(an.startDate, false), end = parseEastern(an.endDate, true);
    if (start && now < start) return false;
    if (end && now > end) return false;
    return true;
  }
  // The optional "Click here" link: a non-empty http(s) address, otherwise null (no button).
  function announcementLink(an) {
    var l = an && typeof an.link === "string" ? an.link.trim() : "";
    return /^https?:\/\//i.test(l) ? l : null;
  }
  function validate(cat) {
    var problems = [], warns = [];
    if (!cat || !Array.isArray(cat.assets)) return { problems: ['data/assets.js must contain an "assets" list. Check for a missing comma, quote or bracket.'], warns: warns };
    var names = {}, catKeys = {}, ids = {};
    if (cat.access != null) { // optional Microsoft 365 sign-in screen
      var ac = cat.access, guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof ac !== "object" || Array.isArray(ac)) problems.push('"access" must be an object like { "enabled": false, "clientId": "", "tenantId": "" }.');
      else {
        if (ac.enabled != null && typeof ac.enabled !== "boolean") problems.push('access enabled must be true or false (no quotes).');
        if (ac.enabled === true) {
          if (typeof ac.clientId !== "string" || !guid.test(ac.clientId)) problems.push('access is enabled but "clientId" is not a valid Application (client) ID (a 36-character id like 12345678-1234-1234-1234-123456789abc).');
          if (typeof ac.tenantId !== "string" || !guid.test(ac.tenantId)) problems.push('access is enabled but "tenantId" is not a valid Directory (tenant) ID (a 36-character id).');
        }
      }
    }
    cat.assets.forEach(function (a, i) {
      var n = 'Campaign #' + (i + 1) + ' ("' + (a.name || "?") + '")';
      if (!a.name) problems.push(n + ' is missing "name".');
      // Every campaign needs an id (its web-address slug, used in share links ?id=...): lowercase letters, numbers and single dashes, unique.
      if (typeof a.id !== "string" || !a.id.trim()) problems.push(n + ' is missing "id". Add one: the name in lowercase with dashes between words, e.g. "' + (slugify(a.name) || "my-campaign") + '".');
      else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id)) problems.push(n + ' id "' + a.id + '" is not a valid slug. Use lowercase letters, numbers and single dashes only, e.g. "' + (slugify(a.id) || "my-campaign") + '".');
      else if (ids[a.id]) problems.push(n + ' id "' + a.id + '" is already used by another campaign. Every id must be unique.');
      if (typeof a.id === "string") ids[a.id] = 1;
      if (a.pdfs != null && !Array.isArray(a.pdfs)) problems.push(n + ' pdfs must be a list like [{ "url": "..." }].');
      if (a.emails != null && !Array.isArray(a.emails)) problems.push(n + ' emails must be a list like [{ "url": "..." }].');
      if (a.assetType && !TYPES[a.assetType]) problems.push(n + ' has assetType "' + a.assetType + '". That field is older; use pdfs and emails lists instead.');
      var links = toLinks(a.pdfs).concat(toLinks(a.emails)); if (a.url) links.push({ url: a.url });
      if (!links.length) problems.push(n + " has no PDFs or emails. Add at least one.");
      links.forEach(function (l, j) { if (!l.url) problems.push(n + " has a link with no url."); else if (!/^(https?:\/\/|files\/|assets\/|\.\/|\.\.\/)/i.test(l.url)) warns.push(n + ' link "' + l.url + '" does not look like an https:// address or a files/ path.'); });
      if (a.isActive != null && typeof a.isActive !== "boolean") problems.push(n + ' isActive must be true or false (no quotes).');
      if (a.categories != null && !Array.isArray(a.categories)) problems.push(n + ' categories must be a list like ["Flyer"].');
      if (a.image != null && a.image !== "" && typeof a.image !== "string") problems.push(n + ' image must be text: a web address or a path like "assets/my-campaign/banner.png".');
      else if (a.image && !/^(https?:\/\/|assets\/|\.\/|\.\.\/)/i.test(String(a.image).trim())) warns.push(n + ' image "' + a.image + '" does not look like an https:// address or an assets/ path.');
      if (a.startDate && !parseDate(a.startDate)) problems.push(n + ' startDate "' + a.startDate + '" is not a valid date. Use 2026-09-01 or 2026-09-01T08:00:00.');
      if (a.endDate && !parseDate(a.endDate)) problems.push(n + ' endDate "' + a.endDate + '" is not a valid date.');
      if (parseDate(a.startDate) && parseDate(a.endDate, true) && parseDate(a.endDate, true) < parseDate(a.startDate)) problems.push(n + " ends before it starts.");
      if (a.name) { var k = a.name.toLowerCase(); if (names[k]) warns.push(n + " has the same name as another campaign."); names[k] = 1; }
      var loc = locations(cat);
      if (Object.keys(loc).length) {
        var allRegions = regionsFor(loc, null);
        strList(a.countries).forEach(function (c) { if (!loc[c]) problems.push(n + ' has unknown country "' + c + '". Add it to "locations" or fix the spelling (' + Object.keys(loc).join(", ") + ").") ; });
        strList(a.regions).forEach(function (r) {
          if (allRegions.indexOf(r) < 0) { problems.push(n + ' has unknown region "' + r + '". Add it under its country in "locations" or fix the spelling.'); return; }
          var owners = Object.keys(loc).filter(function (c) { return (loc[c] || []).indexOf(r) >= 0; });
          if (strList(a.countries).length && !owners.some(function (c) { return strList(a.countries).indexOf(c) >= 0; })) warns.push(n + ' lists region "' + r + '" but not its country (' + owners.join(" / ") + ").");
        });
      }
      if (!a.startDate) warns.push(n + " has no startDate, so it is treated as started already.");
      if (!(a.categories || []).length) warns.push(n + " has no categories, so category filters will not find it.");
      (a.categories || []).forEach(function (c) { var l = c.toLowerCase(); if (catKeys[l] && catKeys[l] !== c) warns.push('Categories "' + catKeys[l] + '" and "' + c + '" differ only by capitalisation.'); catKeys[l] = catKeys[l] || c; });
    });

    // ---- announcement bar (top-level "announcement" object) ----
    var an = cat.announcement;
    if (an != null) {
      if (typeof an !== "object" || Array.isArray(an)) problems.push('"announcement" must be an object like { "isActive": true, "message": "...", "startDate": "...", "endDate": "..." }.');
      else {
        if (an.isActive != null && typeof an.isActive !== "boolean") problems.push('announcement isActive must be true or false (no quotes).');
        if (typeof an.message !== "string" || !an.message.trim()) problems.push('announcement needs a "message".');
        if (an.startDate && !parseEastern(an.startDate)) problems.push('announcement startDate "' + an.startDate + '" is not a valid date. Use 2026-11-23 or 2026-11-23T08:00:00 (Eastern time).');
        if (an.endDate && !parseEastern(an.endDate)) problems.push('announcement endDate "' + an.endDate + '" is not a valid date.');
        if (parseEastern(an.startDate) && parseEastern(an.endDate, true) && parseEastern(an.endDate, true) < parseEastern(an.startDate)) problems.push("announcement ends before it starts.");
        if (an.isActive === true && (!an.startDate || !an.endDate)) warns.push("announcement has no startDate or endDate, so it shows whenever isActive is true.");
        if (an.link != null && typeof an.link !== "string") problems.push('announcement link must be text (a web address) or empty.');
        else if (an.link && !/^https?:\/\//i.test(String(an.link).trim())) warns.push('announcement link "' + an.link + '" does not start with https://, so no button will be shown.');
      }
    }
    return { problems: problems, warns: warns };
  }

  window.MUData = { parseEastern: parseEastern, announcementVisible: announcementVisible, announcementLink: announcementLink, TYPES: TYPES, slugify: slugify, parseDate: parseDate, fileKey: fileKey, emailKey: emailKey, locations: locations, regionsFor: regionsFor, locationText: locationText, appliesToCountry: appliesToCountry, appliesToRegion: appliesToRegion, normalize: normalize, status: status, allCategories: allCategories, assembleText: assembleText, validate: validate };
})();
