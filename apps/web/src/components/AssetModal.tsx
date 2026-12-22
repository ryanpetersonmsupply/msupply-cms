import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { runText } from "./AssetCard";
import { Viewer } from "./Viewer";
import { CloseIcon } from "./CloseIcon";
import { statusGroup } from "@msupply/shared";
import { STATUS_TEXT, useText } from "../text";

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
 * pages small and one at a time, or an email loaded live. The pane is always tall enough for a letter page (8.5 x 11), so
 * the dialog keeps its size whatever it shows. When a file holds more than one thing (a PDF and its emails,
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
  const { t } = useText();
  const [page, setPage] = useState(Math.max(1, startPage));
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sel, setSel] = useState(0);

  const asset = useAsync(() => api.getAsset(brandSlug, slug), [brandSlug, slug]);
  const detail = asset.data && !("unavailable" in asset.data) ? asset.data : null;
  const status = statusGroup(detail?.liveStatus ?? "live");
  const labels = detail ? [...detail.regions.map((r) => r.name), ...detail.tags] : [];
  const pages = useAsync(() => (detail?.kind === "pdf" ? api.getPages(brandSlug, slug) : Promise.resolve(null)), [detail?.slug, brandSlug]);
  const manifest = pages.data ?? null;
  const total = manifest?.pages.length ?? 0;
  const current = manifest?.pages[Math.min(page, total) - 1] ?? null;

  const items = useMemo<Item[]>(() => {
    if (!detail) return [];
    const emails = detail.links.map((l, i): Item => ({
      key: `e${i}`, kind: "email", url: l.url,
      label: l.label || (detail.links.length > 1 ? t("kind.emailNumber", { number: i + 1 }) : t("kind.email")),
    }));
    return detail.kind === "pdf" ? [{ key: "pdf", kind: "pdf" }, ...emails] : emails;
  }, [detail, t]);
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
    catch { window.prompt(t("file.copyPrompt"), url); }
  };

  // the flipbook, over the whole window; Close (or Escape) comes back to the dialog exactly as it was
  if (full && manifest) {
    return (
      <div className="flipbook-full" role="dialog" aria-modal="true" aria-label={t("file.flipbook", { name: detail?.displayName ?? t("common.file") })}>
        <div className="flipbook-full__bar">
          <p className="heading-sm">{detail?.displayName}</p>
          <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => setFull(false)}>{t("file.closeFlipbook")}</button>
        </div>
        <Viewer manifest={manifest} startPage={page} onPage={setPage} />
      </div>
    );
  }

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__panel asset-modal" role="dialog" aria-modal="true" aria-label={detail?.displayName ?? t("common.file")}>
        <button type="button" className="modal__close" aria-label={t("common.close")} onClick={onClose}><CloseIcon /></button>

        {asset.loading && <div className="mu-skeleton" style={{ height: "20rem", margin: "2rem" }} />}
        {!asset.loading && !detail && <div className="mu-alert mu-alert--warning" style={{ margin: "2rem" }}>{t("file.notAvailable")}</div>}

        {detail && (
          <div className="asset-modal__grid">
            <div className="asset-modal__preview">
              {items.length > 1 && (
                <div className="mu-tabs asset-modal__toggle" role="tablist" aria-label={t("file.contents")}>
                  {items.map((it, i) => (
                    <button key={it.key} type="button" role="tab" aria-selected={i === sel} className={"mu-tab" + (i === sel ? " is-active" : "")} onClick={() => setSel(i)}>
                      {it.kind === "pdf" ? t("kind.pdf") : it.label}
                    </button>
                  ))}
                </div>
              )}

              {item?.kind === "pdf" ? (
                pages.loading ? <div className="mu-skeleton asset-modal__stage" />
                : current ? (
                  <>
                    <div className="asset-modal__stage">
                      <img className="asset-modal__page" src={current.src} alt={t("viewer.page", { page: current.page })} />
                    </div>
                    <div className="asset-modal__pager">
                      <button type="button" className="round-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label={t("viewer.previous")}><PrevIcon /></button>
                      <span className="label-sm text-dim">{t("list.pageOf", { page: Math.min(page, total), total })}</span>
                      <button type="button" className="round-btn" disabled={page >= total} onClick={() => setPage((p) => Math.min(total, p + 1))} aria-label={t("viewer.next")}><NextIcon /></button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="asset-modal__stage">{detail.defaultIcon?.url && <img className="type-icon" src={detail.defaultIcon.url} alt="" />}</div>
                    <div className="mu-alert mu-alert--warning">{t("file.preparing")}</div>
                  </>
                )
              ) : item?.kind === "email" ? (
                // the email itself. Some senders refuse to be framed, so "Open in new tab" is always there.
                <>
                  <iframe key={item.url} className="asset-modal__frame" src={item.url} title={`${detail.displayName}: ${item.label}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups" />
                  <p className="label-sm text-dim">{t("file.noPreview")}</p>
                </>
              ) : (
                <div className="asset-modal__stage">
                  {detail.cover?.url ? <img className="asset-modal__page" src={detail.cover.url} alt="" /> : detail.defaultIcon?.url && <img className="type-icon" src={detail.defaultIcon.url} alt="" />}
                </div>
              )}
            </div>

            <aside className="asset-modal__side">
              <h2 className="heading-lg">{detail.displayName}</h2>
              {/* when it runs and where it applies, straight under the title */}
              {(detail.startDate || detail.endDate || labels.length > 0) && (
                <div className="asset-modal__meta">
                  {(detail.startDate || detail.endDate) && (
                    <p className="label-sm text-dim">{runText(t, detail)}</p>
                  )}
                  {labels.length > 0 && <p className="label-sm text-dim">{labels.join(" · ")}</p>}
                </div>
              )}
              <div className="cluster">
                <span className="mu-badge mu-badge--primary">{detail.kind === "pdf" ? t("kind.pdf") : t("kind.email")}</span>
                {detail.kind === "pdf" && detail.links.length > 0 && <span className="mu-badge mu-badge--primary">{detail.links.length > 1 ? t("kind.emails", { count: detail.links.length }) : t("kind.email")}</span>}
                {detail.departments.map((d) => <span className="mu-badge" key={d}>{d}</span>)}
                {detail.vendors.map((v) => <span className="mu-badge mu-badge--outline" key={v.slug}>{v.name}</span>)}
                {detail.brands.map((b) => <span className="mu-badge" key={b.slug}>{b.name}</span>)}
                {status !== "active" && <span className="mu-badge mu-badge--warning">{t(STATUS_TEXT[status])}</span>}
              </div>
              {detail.description && <p className="paragraph-sm text-dim">{detail.description}</p>}

              <div className="asset-modal__actions">
                {item?.kind === "email" && (
                  <a className="mu-btn" href={item.url} target="_blank" rel="noopener noreferrer">{t("file.openTab")}</a>
                )}
                {item?.kind === "pdf" && (
                  <>
                    <button type="button" className="mu-btn" disabled={!total} onClick={() => setFull(true)}>{t("file.openFlipbook")}</button>
                    <a className="mu-btn mu-btn--outline" href={api.downloadUrl(brandSlug, slug)}>{t("file.download")}</a>
                  </>
                )}
              </div>

              <div className="asset-modal__icons">
                <button type="button" className="icon-btn" onClick={copyLink} aria-label={t("file.copyLink")} title={copied ? t("file.linkCopied") : t("file.copyLink")}>
                  <CopyIcon />
                </button>
                {copied && <span className="label-sm text-dim" role="status">{t("file.copied")}</span>}
                {onAsk && (
                  <button type="button" className="icon-btn" onClick={onAsk} aria-label={t("file.ask")} title={t("file.ask")}>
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
