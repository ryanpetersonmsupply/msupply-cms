import { useEffect, useMemo, useState } from "react";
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
const PrevIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>;
const NextIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>;

/** One thing a file holds: its PDF, or one of its emails (stored as links). */
type Item = { key: string; kind: "pdf" } | { key: string; kind: "email"; url: string; label: string };

/**
 * One file, opened from a card without leaving the list. The left pane (shaded) shows the content itself: the PDF's
 * pages small and one at a time, or an email loaded live. When a file holds more than one thing (a PDF and its emails,
 * or an English and a French email) a toggle above the preview lists them all. The right pane holds the copy and the
 * actions: an email opens in a new tab, a PDF opens the flipbook over the whole window. Copy link and Ask sit at the
 * bottom as two round icons.
 */
export function AssetModal({ brandSlug, slug, basePath, startPage, onPage, onAsk, onClose }: {
  /** null on a vertical or vendor page */
  brandSlug: string | null;
  slug: string;
  /** where the file's own page lives, for the share link */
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
  const [sel, setSel] = useState(0);

  const asset = useAsync(() => api.getAsset(brandSlug, slug), [brandSlug, slug]);
  const detail = asset.data && !("unavailable" in asset.data) ? asset.data : null;
  const pages = useAsync(() => (detail?.kind === "pdf" ? api.getPages(brandSlug, slug) : Promise.resolve(null)), [detail?.slug, brandSlug]);
  const manifest = pages.data ?? null;
  const total = manifest?.pages.length ?? 0;
  const current = manifest?.pages[Math.min(page, total) - 1] ?? null;

  const items = useMemo<Item[]>(() => {
    if (!detail) return [];
    const emails = detail.links.map((l, i): Item => ({
      key: `e${i}`, kind: "email", url: l.url,
      label: l.label || (detail.links.length > 1 ? `Email ${i + 1}` : "Email"),
    }));
    return detail.kind === "pdf" ? [{ key: "pdf", kind: "pdf" }, ...emails] : emails;
  }, [detail]);
  useEffect(() => setSel(0), [detail?.slug]);
  const item = items[Math.min(sel, Math.max(items.length - 1, 0))] ?? null;

  useEffect(() => { if (detail) api.countView(brandSlug, slug); }, [detail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onPage(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (full) setFull(false); else onClose(); }
      if (!full && total && item?.kind === "pdf") {
        if (e.key === "ArrowRight") setPage((p) => Math.min(total, p + 1));
        if (e.key === "ArrowLeft") setPage((p) => Math.max(1, p - 1));
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [full, total, item?.kind, onClose]);

  const copyLink = async () => {
    const url = `${window.location.origin}${basePath}/assets/${slug}${item?.kind === "pdf" && page > 1 ? `?page=${page}` : ""}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copy this link:", url); }
  };

  // the flipbook, over the whole window; Close (or Escape) comes back to the dialog exactly as it was
  if (full && manifest) {
    return (
      <div className="flipbook-full" role="dialog" aria-modal="true" aria-label={`${detail?.displayName ?? "File"}, flipbook`}>
        <div className="flipbook-full__bar">
          <p className="heading-sm">{detail?.displayName}</p>
          <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => setFull(false)}>Close flipbook</button>
        </div>
        <Viewer manifest={manifest} startPage={page} onPage={setPage} />
      </div>
    );
  }

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__panel asset-modal" role="dialog" aria-modal="true" aria-label={detail?.displayName ?? "File"}>
        <button type="button" className="modal__close" aria-label="Close" onClick={onClose}>&times;</button>

        {asset.loading && <div className="mu-skeleton" style={{ height: "20rem", margin: "2rem" }} />}
        {!asset.loading && !detail && <div className="mu-alert mu-alert--warning" style={{ margin: "2rem" }}>This file is not available.</div>}

        {detail && (
          <div className="asset-modal__grid">
            <div className="asset-modal__preview">
              {items.length > 1 && (
                <div className="mu-tabs asset-modal__toggle" role="tablist" aria-label="Content in this file">
                  {items.map((it, i) => (
                    <button key={it.key} type="button" role="tab" aria-selected={i === sel} className={"mu-tab" + (i === sel ? " is-active" : "")} onClick={() => setSel(i)}>
                      {it.kind === "pdf" ? "PDF" : it.label}
                    </button>
                  ))}
                </div>
              )}

              {item?.kind === "pdf" ? (
                pages.loading ? <div className="mu-skeleton" style={{ height: "22rem", width: "100%" }} />
                : current ? (
                  <>
                    <button type="button" className="asset-modal__page" onClick={() => setFull(true)} aria-label="Open flipbook">
                      <img src={current.src} alt={`Page ${current.page}`} loading="lazy" />
                    </button>
                    <div className="asset-modal__pager">
                      <button type="button" className="round-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page"><PrevIcon /></button>
                      <span className="label-sm text-dim">Page {Math.min(page, total)} of {total}</span>
                      <button type="button" className="round-btn" disabled={page >= total} onClick={() => setPage((p) => Math.min(total, p + 1))} aria-label="Next page"><NextIcon /></button>
                    </div>
                  </>
                ) : (
                  <div className="mu-alert mu-alert--warning">The pages for this file are still being prepared. Use Download PDF.</div>
                )
              ) : item?.kind === "email" ? (
                // the email itself. Some senders refuse to be framed, so "Open in new tab" is always there.
                <>
                  <iframe key={item.url} className="asset-modal__frame" src={item.url} title={`${detail.displayName}: ${item.label}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups" />
                  <p className="label-sm text-dim">If nothing appears, the sender does not allow this preview. Use Open in new tab.</p>
                </>
              ) : (
                detail.cover?.url && <img className="asset-modal__cover" src={detail.cover.url} alt="" />
              )}
            </div>

            <aside className="asset-modal__side">
              <h2 className="heading-lg">{detail.displayName}</h2>
              {/* when it runs and where it applies, straight under the title */}
              {(detail.startDate || detail.endDate || detail.tags.length > 0) && (
                <div className="asset-modal__meta">
                  {(detail.startDate || detail.endDate) && (
                    <p className="label-sm text-dim">{fmt(detail.startDate)}{detail.endDate ? ` to ${fmt(detail.endDate)}` : ""}</p>
                  )}
                  {detail.tags.length > 0 && <p className="label-sm text-dim">{detail.tags.join(" · ")}</p>}
                </div>
              )}
              <div className="cluster">
                <span className="mu-badge mu-badge--primary">{detail.kind === "pdf" ? "PDF" : "Email"}</span>
                {detail.kind === "pdf" && detail.links.length > 0 && <span className="mu-badge mu-badge--primary">{detail.links.length > 1 ? `${detail.links.length} emails` : "Email"}</span>}
                {detail.type && <span className="mu-badge">{detail.type}</span>}
                {detail.vendors.map((v) => <span className="mu-badge mu-badge--outline" key={v.slug}>{v.name}</span>)}
                {detail.brands.map((b) => <span className="mu-badge" key={b.slug}>{b.name}</span>)}
                {detail.liveStatus !== "live" && <span className="mu-badge mu-badge--warning">Archived</span>}
              </div>
              {detail.description && <p className="paragraph-sm text-dim">{detail.description}</p>}

              <div className="asset-modal__actions">
                {item?.kind === "email" && (
                  <a className="mu-btn" href={item.url} target="_blank" rel="noopener noreferrer">Open in new tab</a>
                )}
                {item?.kind === "pdf" && (
                  <>
                    <button type="button" className="mu-btn" disabled={!total} onClick={() => setFull(true)}>Open flipbook</button>
                    <a className="mu-btn mu-btn--outline" href={api.downloadUrl(brandSlug, slug)}>Download PDF</a>
                  </>
                )}
              </div>

              <div className="asset-modal__icons">
                <button type="button" className="icon-btn" onClick={copyLink} aria-label="Copy link" title={copied ? "Link copied" : "Copy link"}>
                  <CopyIcon />
                </button>
                {copied && <span className="label-sm text-dim" role="status">Copied</span>}
                {onAsk && (
                  <button type="button" className="icon-btn" onClick={onAsk} aria-label="Ask about this file" title="Ask about this file">
                    <AskIcon />
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
