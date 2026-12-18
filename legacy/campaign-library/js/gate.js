// gate.js: an optional "smoke screen" sign-in (Microsoft 365 / Entra ID) in front of the page.
// It is a deterrent for people who stumble onto the site, NOT security: everything is still a public file on the web
// (PDFs, images, data/assets.js), and a determined visitor can read or bypass a browser-side check.
//
// Turned on from data/assets.js ("access": { "enabled": true, "clientId": "...", "tenantId": "..." }). Off or incomplete = no gate.
// Sign-in uses Microsoft's MSAL.js (loaded from a CDN only when the gate is on) with the redirect flow, limited to your own tenant.
// The visitor counts as signed in only when MSAL holds an account from YOUR tenant; a localStorage flag mirrors that.
// Classic script, loaded in the page <head> so the page can be hidden before it is drawn.
(function () {
  var FLAG = "marcone-asset-library:signed-in";
  var RETURN_KEY = "marcone-asset-library:return";
  var MSAL_URL = "https://cdn.jsdelivr.net/npm/@azure/msal-browser@3.10.0/lib/msal-browser.min.js";
  var GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // Pure decision (also used by the self-test): is the gate on for this catalog on this kind of page?
  function isEnabled(cat, protocol) {
    var a = cat && cat.access;
    return !!(a && a.enabled === true && typeof a.clientId === "string" && GUID.test(a.clientId) &&
      typeof a.tenantId === "string" && GUID.test(a.tenantId) && /^https?:$/.test(protocol || ""));
  }

  var api = { isEnabled: isEnabled, enabled: false, ready: Promise.resolve() };
  window.MUGate = api;
  var cat = window.MARCONE_CATALOG;
  if (!isEnabled(cat, window.location.protocol)) return; // not configured (or opened from disk): no gate, the page loads as normal

  api.enabled = true;
  var cfg = cat.access, root = document.documentElement;
  root.classList.add("gated"); // CSS hides the whole page except #gate until sign-in is confirmed
  var pca = null;

  api.ready = new Promise(function (resolve) {
    function show(el, on) { if (el) el.hidden = !on; }
    function allow() {
      try { localStorage.setItem(FLAG, "true"); } catch (e) {}
      try {
        var back = sessionStorage.getItem(RETURN_KEY);
        if (back != null) { sessionStorage.removeItem(RETURN_KEY); window.history.replaceState(null, "", window.location.pathname + back); }
      } catch (e) {}
      root.classList.remove("gated");
      var g = document.getElementById("gate"); if (g) g.remove();
      var so = document.getElementById("signout"); if (so) { so.hidden = false; so.onclick = signOut; }
      resolve();
    }
    function signOut() {
      try { localStorage.removeItem(FLAG); } catch (e) {}
      try { if (pca) pca.clearCache(); } catch (e) {}
      window.location.reload();
    }
    function ownAccounts() {
      return pca.getAllAccounts().filter(function (a) { return a.tenantId && a.tenantId.toLowerCase() === cfg.tenantId.toLowerCase(); });
    }
    function redirectUri() { return window.location.origin + window.location.pathname.replace(/index\.html$/i, ""); }

    function showGate(message) {
      var g = document.getElementById("gate"), btn = document.getElementById("gate-signin"), msg = document.getElementById("gate-msg");
      if (!g) return;
      g.hidden = false;
      if (message) { msg.textContent = message; msg.hidden = false; }
      btn.disabled = false;
      btn.onclick = function () {
        btn.disabled = true; msg.hidden = true;
        try { sessionStorage.setItem(RETURN_KEY, window.location.search + window.location.hash); } catch (e) {}
        pca.loginRedirect({ scopes: ["openid", "profile"] }).catch(function (e) {
          btn.disabled = false; msg.textContent = "Sign-in could not start. Please try again."; msg.hidden = false;
        });
      };
    }

    function start() {
      var btn = document.getElementById("gate-signin");
      if (btn) btn.disabled = true; // until Microsoft's sign-in library is ready
      var s = document.createElement("script");
      s.src = MSAL_URL; s.crossOrigin = "anonymous";
      s.onerror = function () { showGate("Sign-in is unavailable right now. Check your connection and refresh."); };
      s.onload = function () {
        try {
          pca = new window.msal.PublicClientApplication({
            auth: { clientId: cfg.clientId, authority: "https://login.microsoftonline.com/" + cfg.tenantId, redirectUri: redirectUri(), navigateToLoginRequestUrl: false },
            cache: { cacheLocation: "localStorage" }
          });
          pca.initialize().then(function () { return pca.handleRedirectPromise(); }).then(function () {
            if (ownAccounts().length) allow(); else showGate();
          }).catch(function () { showGate("Sign-in did not complete. Please try again."); });
        } catch (e) { showGate("Sign-in is unavailable right now."); }
      };
      document.head.appendChild(s);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  });
})();
