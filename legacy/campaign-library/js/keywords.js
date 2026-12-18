// keywords.js: pulls a short, searchable list of keywords out of a block of text (a PDF's text or an email's text).
// Used by admin/index-builder.html when it imports PDFs and emails. Classic script, no dependencies.
//   MUKeywords.extract(text, { max: 40, maxPhrases: 10 })  ->  ["install", "refrigerant", "ice maker", ...]
// Method: split into words, drop common filler words and email boilerplate, then rank by how often a word appears, giving a
// bonus to words in the opening of the text (usually the title / headline). Two-word phrases that repeat are added too.
(function () {
  var STOP = new Set((
    "a about above across after again against all almost along also although always am among an and another any anyone anything are around as at away " +
    "back be became because become been before behind being below beside between beyond both but by can cannot could did do does doing done down during " +
    "each either else enough even ever every few for from further get gets getting give go goes going got had has have having he her here hers herself him himself his how however " +
    "i if in inside instead into is it its itself just keep know let like made make many may maybe me might more most much must my myself need new no nor not now " +
    "of off often on once one only onto or other others our ours ourselves out over own per please really same see she should since so some something still such " +
    "take than that the their theirs them themselves then there these they this those though through thus to too toward under until up upon us use used using very via want was we well were what whatever when where whether which while who whom whose why will with within without would yet you your yours yourself yourselves " +
    // email / web boilerplate
    "click here view browser unsubscribe subscription preferences update forward friend mailchimp privacy policy copyright reserved rights email emails online version " +
    "www http https com html jpg png gif pdf campaign url copy twitter tweets tweet subscribe past issues rss translate facebook instagram linkedin share " +
    "january february march april june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec amp " +
    // French filler (the Quebec emails)
    "au aux avec ce ces cet cette dans de des du elle en est sont ont être et il ils je la le les leur leurs lui ma mais me mes moi mon ne nos notre nous on ou par pas plus pour qu que qui sa se ses son sur ta te tes toi ton tu tout tous un une vos votre vous aussi comme"
  ).split(/\s+/));

  var WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

  function words(text) {
    return (String(text || "").toLowerCase().match(WORD) || []).map(function (w) { return w.replace(/['’]s$/, ""); });
  }
  function keep(w) {
    if (w.length < 3 || STOP.has(w)) return false;
    if (/^\d+$/.test(w)) return w.length >= 5 || (w.length === 4 && !/^(19|20)\d\d$/.test(w)); // product / part numbers yes; years and small numbers no
    return true;
  }

  function extract(text, opts) {
    opts = opts || {};
    var max = opts.max || 40, maxPhrases = opts.maxPhrases == null ? 10 : opts.maxPhrases;
    var all = words(text), n = all.length;
    if (!n) return [];
    var head = Math.max(25, Math.round(n * 0.08)); // the opening of the text counts double
    var freq = {}, first = {}, i, w;
    for (i = 0; i < n; i++) {
      w = all[i];
      if (!keep(w)) continue;
      freq[w] = (freq[w] || 0) + (i < head ? 2 : 1);
      if (first[w] == null) first[w] = i;
    }
    var uni = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a] || first[a] - first[b]; }).slice(0, max);

    var pf = {}, pfirst = {};
    for (i = 0; i < n - 1; i++) {
      var a = all[i], b = all[i + 1];
      if (!keep(a) || !keep(b)) continue;
      var p = a + " " + b;
      pf[p] = (pf[p] || 0) + 1;
      if (pfirst[p] == null) pfirst[p] = i;
    }
    var phrases = Object.keys(pf).filter(function (p) { return pf[p] >= 2; })
      .sort(function (x, y) { return pf[y] - pf[x] || pfirst[x] - pfirst[y]; }).slice(0, maxPhrases);

    return uni.concat(phrases);
  }

  // The readable text of a saved web page / email (HTML): scripts, styles and hidden preview text are dropped, the rest is joined.
  function htmlToText(html) {
    var doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    Array.prototype.forEach.call(doc.querySelectorAll("script, style, noscript, head, template, [hidden], [style*='display:none'], [style*='display: none'], .mcnPreviewText"), function (n) { n.remove(); });
    // text of neighbouring blocks must not run together ("needs" + "The holidays" -> "needsThe holidays")
    Array.prototype.forEach.call(doc.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6, li, td, th, tr, table, section, article, br, a, span"), function (n) { n.insertAdjacentText("afterend", " "); });
    var title = (new DOMParser().parseFromString(String(html || ""), "text/html").title || "").trim();
    var body = (doc.body ? doc.body.textContent : "").replace(/\s+/g, " ").trim();
    // Mailchimp archive pages wrap the email in a header (language list, share links) and a footer (unsubscribe, address): keep only the email itself.
    var start = body.search(/View this email in your web browser\.?/i);
    if (start >= 0) body = body.slice(start).replace(/^View this email in your web browser\.?\s*/i, "");
    var end = body.search(/(This email was sent to|unsubscribe from this list|update subscription preferences|Copyright ©|\(C\) \d{4})/i);
    if (end > 10) body = body.slice(0, end).trim();
    return (title && body.indexOf(title) !== 0 ? title + " " : "") + body;
  }

  window.MUKeywords = { extract: extract, words: words, htmlToText: htmlToText };
})();
