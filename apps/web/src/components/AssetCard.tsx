import { Link } from "react-router-dom";
import type { ApiAssetCard } from "@msupply/shared";

const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");

function runText(a: ApiAssetCard): string {
  const s = fmt(a.startDate), e = fmt(a.endDate);
  if (s && e) return `${s} to ${e}`;
  if (s && a.kind === "link" && !e) return `Sent ${s}`;
  if (s) return `From ${s}`;
  if (e) return `Until ${e}`;
  return "";
}

const PdfIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="44" height="44" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" />
  </svg>
);
const MailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" width="44" height="44" aria-hidden="true">
    <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" />
  </svg>
);

export function AssetCard({ asset, basePath, showBrands = false, onOpen }: {
  asset: ApiAssetCard;
  basePath: string;
  showBrands?: boolean;
  /** opens the file in the dialog over the list (on a phone a PDF opens on its own instead) */
  onOpen?: (asset: ApiAssetCard, page?: number) => void;
}) {
  const live = asset.liveStatus === "live";
  const to = `${basePath}/assets/${asset.slug}`;
  const href = asset.kind === "link" && asset.links.length === 1 ? asset.links[0].url : null;
  const open = (page?: number) => onOpen?.(asset, page);
  return (
    <article className={"mu-card" + (live ? "" : " is-dim")}>
      <div className={"mu-card__media" + (onOpen ? " is-clickable" : "")} onClick={onOpen ? () => open() : undefined}>
        {asset.cover?.url ? <img src={asset.cover.url} alt="" loading="lazy" /> : <span>{asset.kind === "link" ? <MailIcon /> : <PdfIcon />}</span>}
        <span className={"card-status " + (live ? "is-active" : asset.liveStatus === "scheduled" ? "is-scheduled" : "is-archived")}>
          {live ? "Active" : asset.liveStatus === "scheduled" ? "Scheduled" : "Archived"}
        </span>
      </div>
      <div className="mu-card__body">
        <div className="cluster">
          {/* content type: a PDF, or an email (stored as kind "link") */}
          <span className="mu-badge mu-badge--primary">{asset.kind === "pdf" ? "PDF" : asset.links.length > 1 ? `${asset.links.length} emails` : "Email"}</span>
          {asset.links.length > 0 && asset.kind === "pdf" && <span className="mu-badge mu-badge--primary">{asset.links.length > 1 ? `${asset.links.length} emails` : "Email"}</span>}
          {asset.type && <span className="mu-badge">{asset.type}</span>}
          {asset.vendors.map((v) => <span className="mu-badge mu-badge--outline" key={v.slug}>{v.name}</span>)}
          {showBrands && asset.brands.map((b) => <span className="mu-badge" key={b.slug}>{b.name}</span>)}
        </div>
        <h3 className="heading-sm">
          {onOpen ? <button type="button" className="card-title-btn" onClick={() => open()}>{asset.displayName}</button> : asset.displayName}
        </h3>
        {asset.description && <p className="paragraph-sm text-dim clamp-3">{asset.description}</p>}
        {asset.hits && asset.hits.length > 0 && (
          <p className="paragraph-sm snippet">
            {asset.hits.slice(0, 3).map((h) => (
              onOpen
                ? <button key={`${h.kind}-${h.page}`} type="button" className="hit hit--btn" onClick={() => open(h.page)}>
                    {h.kind === "sku" ? "Part number" : "Text"} on page {h.page}
                  </button>
                : <Link key={`${h.kind}-${h.page}`} className="hit" to={`${to}?page=${h.page}`}>
                    {h.kind === "sku" ? "Part number" : "Text"} on page {h.page}
                  </Link>
            ))}
          </p>
        )}
        {runText(asset) && <p className="label-sm text-dim">{runText(asset)}</p>}
        {asset.tags.length > 0 && <p className="label-sm text-dim">{asset.tags.join(" · ")}</p>}
      </div>
      <div className="mu-card__footer">
        {onOpen
          ? <button type="button" className="mu-btn card-view" onClick={() => open()}>View</button>
          : href
            ? <a className="mu-btn card-view" href={href} target="_blank" rel="noopener noreferrer">Open email</a>
            : <Link className="mu-btn card-view" to={to}>View</Link>}
      </div>
    </article>
  );
}
