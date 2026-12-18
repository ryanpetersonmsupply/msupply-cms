import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { Viewer } from "../components/Viewer";
import { ContactModal } from "../components/ContactModal";
import { Unavailable } from "./Unavailable";
import type { BrandContext } from "./BrandLayout";

/**
 * One file. Reached from a brand page (/brand/:brand/assets/:slug), a vertical page (/category/:category/assets/:slug)
 * or a vendor page (/vendor/:vendor/assets/:slug). A PDF opens in the flip-through viewer (?page=n); link files list
 * their links. "Ask about this file" opens the contact modal, which emails the contact for the brand's vertical
 * (or the vertical or vendor itself when the page was not reached through a brand).
 */
export function AssetPage() {
  const ctx = useOutletContext<BrandContext | null>();
  const brand = ctx?.brand ?? null;
  const { slug = "", category, vendor } = useParams();
  const [params, setParams] = useSearchParams();
  const startPage = Math.max(1, Number(params.get("page")) || 1);
  const [askOpen, setAskOpen] = useState(false);

  const brandSlug = brand?.slug ?? null;
  // opened from a card, the list hands over where it was (filters, page, the open file), so Back returns to that view
  const from = (useLocation().state as { from?: string } | null)?.from;
  const backTo = from ?? (brand ? `/brand/${brand.slug}` : category ? `/category/${category}` : vendor ? `/vendor/${vendor}` : "/");
  const backLabel = from ? "Back to the list" : brand ? brand.displayName : category ? "Back to the vertical" : vendor ? "Back to the vendor" : "All brands";

  // who to write to: the brand carries its vertical's contact; off a brand page we ask the vertical or vendor itself
  const scopeAside = useAsync(
    () => (brand ? Promise.resolve(null) : category ? api.getScope({ kind: "category", slug: category }) : vendor ? api.getScope({ kind: "vendor", slug: vendor }) : Promise.resolve(null)),
    [brandSlug, category, vendor],
  );
  const contact = brand?.contact ?? scopeAside.data?.contact ?? null;

  const asset = useAsync(() => api.getAsset(brandSlug, slug), [brandSlug, slug]);
  const detail = asset.data && !("unavailable" in asset.data) ? asset.data : null;
  const pages = useAsync(() => (detail?.kind === "pdf" ? api.getPages(brandSlug, slug) : Promise.resolve(null)), [detail?.slug, brandSlug]);

  useEffect(() => { if (detail) api.countView(brandSlug, slug); }, [detail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep ?page= in step with the viewer (replace, so Back leaves the catalog)
  const onPage = useCallback((p: number) => {
    const next = new URLSearchParams(window.location.search);
    if (p > 1) next.set("page", String(p)); else next.delete("page");
    if (next.toString() !== window.location.search.replace(/^\?/, "")) setParams(next, { replace: true, state: from ? { from } : undefined });
  }, [setParams, from]);

  const copyLink = async () => {
    const p = Number(new URLSearchParams(window.location.search).get("page")) || 1;
    const url = `${window.location.origin}${window.location.pathname}${p > 1 ? `?page=${p}` : ""}`;
    try { await navigator.clipboard.writeText(url); alert("Link copied."); } catch { window.prompt("Copy this link:", url); }
  };

  if (asset.loading) return <div className="mu-skeleton" style={{ height: "24rem" }} />;
  if (asset.data && "unavailable" in asset.data) return <Unavailable reason={asset.data.reason} />;
  if (!detail) return <Unavailable reason="not_found" />;

  return (
    <article className="asset-page">
      <p><Link to={backTo}>&larr; {backLabel}</Link></p>
      <h1 className="heading-lg">{detail.displayName}</h1>
      <div className="cluster">
        <span className="mu-badge mu-badge--primary">{detail.kind === "pdf" ? "PDF" : "Email"}</span>
        {detail.type && <span className="mu-badge">{detail.type}</span>}
        {detail.vendors.map((v) => <Link className="mu-badge mu-badge--outline" key={v.slug} to={`/vendor/${v.slug}`}>{v.name}</Link>)}
        {detail.brands.map((b) => <Link className="mu-badge" key={b.slug} to={`/brand/${b.slug}`}>{b.name}</Link>)}
        {detail.tags.map((t) => <span className="mu-badge" key={t}>{t}</span>)}
        {detail.liveStatus !== "live" && <span className="mu-badge mu-badge--warning">Archived</span>}
      </div>

      <div className="asset-actions cluster">
        {detail.kind === "pdf" && <a className="mu-btn" href={api.downloadUrl(brandSlug, slug)}>Download PDF</a>}
        <button type="button" className="mu-btn mu-btn--outline" onClick={copyLink}>Copy link</button>
        <button type="button" className="mu-btn mu-btn--outline" onClick={() => setAskOpen(true)}>Ask about this file</button>
      </div>
      {askOpen && (
        <ContactModal contact={contact} about={brand?.displayName ?? detail.displayName} assetName={detail.displayName} onClose={() => setAskOpen(false)} />
      )}

      {/* the flipbook comes straight after the title and actions so it gets as much of the window as possible */}
      {detail.kind === "pdf" && (
        pages.loading ? <div className="mu-skeleton" style={{ height: "30rem" }} />
        : pages.data && pages.data.pages.length > 0 ? <Viewer manifest={pages.data} startPage={startPage} onPage={onPage} />
        : <div className="mu-alert mu-alert--warning">The pages for this file are still being prepared. Check back in a moment, or use the download button.</div>
      )}

      {detail.description && <p className="paragraph text-dim">{detail.description}</p>}

      {detail.links.length > 0 && (
        <section className="asset-links">
          <h2 className="heading-sm">{detail.kind === "pdf" ? "Related emails" : detail.links.length > 1 ? "Emails" : "Email"}</h2>
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {detail.links.map((l) => (
              <li key={l.url}>
                <a className="mu-btn mu-btn--outline" href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label ? `Open ${l.label} in new tab` : "Open email in new tab"}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
