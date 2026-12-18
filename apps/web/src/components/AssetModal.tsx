import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { Viewer } from "./Viewer";

const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const AskIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" />
  </svg>
);

/**
 * One file, opened from a card without leaving the list. The pages are shown small, one at a time, on the left; every
 * option (download, links, share, who to ask) sits on the right. "Full screen" hands the same pages to the flip-through
 * viewer over the whole window. The file's own page (/brand/x/assets/y) is still there for shared links.
 */
export function AssetModal({ brandSlug, slug, basePath, startPage, onPage, onAsk, onClose }: {
  /** null on a vertical or vendor page */
  brandSlug: string | null;
  slug: string;
  /** where the file's own page lives, for the "Open full page" link */
  basePath: string;
  startPage: number;
  /** keeps ?p= in step so a link to a page can be shared */
  onPage: (page: number) => void;
  /** opens the contact dialog instead of this one */
  onAsk?: () => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState(Math.max(1, startPage));
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const nav = useNavigate();
  const here = useLocation();

  const asset = useAsync(() => api.getAsset(brandSlug, slug), [brandSlug, slug]);
  const detail = asset.data && !("unavailable" in asset.data) ? asset.data : null;
  const pages = useAsync(() => (detail?.kind === "pdf" ? api.getPages(brandSlug, slug) : Promise.resolve(null)), [detail?.slug, brandSlug]);
  const manifest = pages.data ?? null;
  const total = manifest?.pages.length ?? 0;
  const current = manifest?.pages[Math.min(page, total) - 1] ?? null;

  useEffect(() => { if (detail) api.countView(brandSlug, slug); }, [detail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onPage(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (full) setFull(false); else onClose(); }
      if (!full && total) {
        if (e.key === "ArrowRight") setPage((p) => Math.min(total, p + 1));
        if (e.key === "ArrowLeft") setPage((p) => Math.max(1, p - 1));
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [full, total, onClose]);

  /**
   * "Open": a link file goes to its own address (Mailchimp, a vendor site); a PDF goes to the full page viewer, and the
   * list it came from, filters and all, is handed along so that page can come straight back to it.
   */
  const openOwn = () => {
    const first = detail?.links[0]?.url;
    if (detail?.kind === "link" && first) { window.open(first, "_blank", "noopener,noreferrer"); return; }
    nav(`${basePath}/assets/${slug}${page > 1 ? `?page=${page}` : ""}`, { state: { from: here.pathname + here.search } });
  };

  const copyLink = async () => {
    const url = `${window.location.origin}${basePath}/assets/${slug}${page > 1 ? `?page=${page}` : ""}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copy this link:", url); }
  };

  // the flip-through viewer, over the whole window
  if (full && manifest) {
    return (
      <div className="flipbook-full" role="dialog" aria-modal="true" aria-label={`${detail?.displayName ?? "File"}, full screen`}>
        <div className="flipbook-full__bar">
          <p className="heading-sm">{detail?.displayName}</p>
          <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => setFull(false)}>Close full screen</button>
        </div>
        <Viewer manifest={manifest} startPage={page} onPage={setPage} />
      </div>
    );
  }

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__panel asset-modal" role="dialog" aria-modal="true" aria-label={detail?.displayName ?? "File"}>
        <button type="button" className="modal__close" aria-label="Close" onClick={onClose}>&times;</button>

        {asset.loading && <div className="mu-skeleton" style={{ height: "20rem" }} />}
        {!asset.loading && !detail && <div className="mu-alert mu-alert--warning">This file is not available.</div>}

        {detail && (
          <div className="asset-modal__grid">
            <div className="asset-modal__preview">
              {detail.kind === "pdf" ? (
                pages.loading ? <div className="mu-skeleton" style={{ height: "22rem" }} />
                : current ? (
                  <>
                    <button type="button" className="asset-modal__page" onClick={() => setFull(true)} aria-label="Open full screen">
                      <img src={current.src} alt={`Page ${current.page}`} loading="lazy" />
                    </button>
                    <div className="asset-modal__pager">
                      <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">&larr;</button>
                      <span className="label-sm text-dim">Page {Math.min(page, total)} of {total}</span>
                      <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" disabled={page >= total} onClick={() => setPage((p) => Math.min(total, p + 1))} aria-label="Next page">&rarr;</button>
                    </div>
                  </>
                ) : (
                  <div className="mu-alert mu-alert--warning">The pages for this file are still being prepared. Use the download button.</div>
                )
              ) : detail.links[0] ? (
                // an email or a web page: show the thing itself. Some senders refuse to be framed, so Open is always there.
                <>
                  <iframe className="asset-modal__frame" src={detail.links[0].url} title={detail.displayName} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups" />
                  <p className="label-sm text-dim">If nothing appears, the sender does not allow this preview. Use Open.</p>
                </>
              ) : (
                detail.cover?.url && <img className="asset-modal__cover" src={detail.cover.url} alt="" />
              )}
            </div>

            <aside className="asset-modal__side">
              <h2 className="heading-lg">{detail.displayName}</h2>
              <div className="cluster">
                <span className="mu-badge mu-badge--primary">{detail.kind === "pdf" ? "PDF" : "Link"}</span>
                {detail.type && <span className="mu-badge">{detail.type}</span>}
                {detail.vendors.map((v) => <span className="mu-badge mu-badge--outline" key={v.slug}>{v.name}</span>)}
                {detail.brands.map((b) => <span className="mu-badge" key={b.slug}>{b.name}</span>)}
                {detail.liveStatus !== "live" && <span className="mu-badge mu-badge--warning">Archived</span>}
              </div>
              {detail.description && <p className="paragraph-sm text-dim">{detail.description}</p>}
              {(detail.startDate || detail.endDate) && (
                <p className="label-sm text-dim">
                  {fmt(detail.startDate)}{detail.endDate ? ` to ${fmt(detail.endDate)}` : ""}
                </p>
              )}
              {detail.tags.length > 0 && <p className="label-sm text-dim">{detail.tags.join(" · ")}</p>}

              <div className="asset-modal__actions">
                <button type="button" className="mu-btn" onClick={openOwn}>Open</button>
                {detail.kind === "pdf" && total > 0 && (
                  <button type="button" className="mu-btn mu-btn--outline" onClick={() => setFull(true)}>Full screen flipbook</button>
                )}
                {detail.kind === "pdf" && <a className="mu-btn mu-btn--outline" href={api.downloadUrl(brandSlug, slug)}>Download PDF</a>}
                {detail.links.slice(detail.kind === "link" ? 1 : 0).map((l) => (
                  <a key={l.url} className="mu-btn mu-btn--outline" href={l.url} target="_blank" rel="noopener noreferrer">{l.label || "Open link"}</a>
                ))}
                <div className="asset-modal__icons">
                  <button type="button" className="icon-btn" onClick={copyLink} aria-label="Copy link" title={copied ? "Link copied" : "Copy link"}>
                    <CopyIcon />
                  </button>
                  {onAsk && (
                    <button type="button" className="icon-btn" onClick={onAsk} aria-label="Ask about this file" title="Ask about this file">
                      <AskIcon />
                    </button>
                  )}
                  {copied && <span className="label-sm text-dim">Copied</span>}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
