// mailto.js: builds the "request this campaign" email. Classic script (works from file://).
(function () {
const CRLF = "\r\n";

function clip(s, n) { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
function absoluteUrl(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return u; } }
function mailtoHref(to, subject, body) {
  // encodeURIComponent keeps %0D%0A line breaks and escapes &, ?, # and non-ASCII safely.
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** The request email: a short fixed template with only the campaign name filled in. */
function buildRequest(asset, settings) {
  const name = clip(asset.name, 120); // keeps the link well under client limits even for oddly long names
  const subject = `${settings.requestSubjectPrefix || "Asset request"}: ${name}`;
  const body = [
    "Hi Ryan,",
    "",
    "I would like to request a copy of this marketing campaign for my own use:",
    "",
    `Campaign: ${name}`,
    "",
    "Needed by: ",
    "Notes: ",
    "",
    "Thanks!",
  ].join(CRLF);
  return { to: settings.requestEmail, subject, body, href: mailtoHref(settings.requestEmail, subject, body) };
}

window.MUMail = { buildRequest, mailtoHref, absoluteUrl };
})();
