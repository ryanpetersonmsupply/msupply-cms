import { Link } from "react-router-dom";
import type { ApiAssetCard } from "@msupply/shared";
import { useText, type Text } from "../text";

const fmt = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");

/** When a file runs, in words. */
export function runText(t: Text["t"], a: Pick<ApiAssetCard, "startDate" | "endDate" | "kind">): string {
  const start = fmt(a.startDate), end = fmt(a.endDate);
  if (start && end) return t("dates.range", { start, end });
  if (start) return a.kind === "link" ? t("dates.sent", { start }) : t("dates.from", { start });
  if (end) return t("dates.until", { end });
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
  const { t, tn } = useText();
  // a file can hold several things: its PDF and each of its emails
  const view = tn("card.view", (asset.kind === "pdf" ? 1 : 0) + asset.links.length || 1);
  const labels = [...asset.regions.map((r) => r.name), ...asset.tags];
  const live = asset.liveStatus === "live";
  const to = `${basePath}/assets/${asset.slug}`;
  const href = asset.kind === "link" && asset.links.length === 1 ? asset.links[0].url : null;
  const open = (page?: number) => onOpen?.(asset, page);
  return (
    <article className={"mu-card" + (live ? "" : " is-dim")}>
      <div className={"mu-card__media" + (onOpen ? " is-clickable" : "")} onClick={onOpen ? () => open() : undefined}>
        {asset.cover?.url ? <img src={asset.cover.url} alt="" loading="lazy" /> : asset.typeIcon?.url ? <img className="type-icon" src={asset.typeIcon.url} alt="" loading="lazy" /> : <span>{asset.kind === "link" ? <MailIcon /> : <PdfIcon />}</span>}
        <span className={"card-status " + (live ? "is-active" : asset.liveStatus === "scheduled" ? "is-scheduled" : "is-archived")}>
          {live ? t("status.active") : asset.liveStatus === "scheduled" ? t("status.scheduled") : t("status.archived")}
        </span>
      </div>
      <div className="mu-card__body">
        <div className="cluster">
          {/* content type: a PDF, or an email (stored as kind "link") */}
          <span className="mu-badge mu-badge--primary">{asset.kind === "pdf" ? t("kind.pdf") : asset.links.length > 1 ? t("kind.emails", { count: asset.links.length }) : t("kind.email")}</span>
          {asset.links.length > 0 && asset.kind === "pdf" && <span className="mu-badge mu-badge--primary">{asset.links.length > 1 ? t("kind.emails", { count: asset.links.length }) : t("kind.email")}</span>}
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
                    {h.kind === "sku" ? t("card.hitSku", { page: h.page }) : t("card.hitText", { page: h.page })}
                  </button>
                : <Link key={`${h.kind}-${h.page}`} className="hit" to={`${to}?page=${h.page}`}>
                    {h.kind === "sku" ? t("card.hitSku", { page: h.page }) : t("card.hitText", { page: h.page })}
                  </Link>
            ))}
          </p>
        )}
        {runText(t, asset) && <p className="label-sm text-dim">{runText(t, asset)}</p>}
        {labels.length > 0 && <p className="label-sm text-dim">{labels.join(" · ")}</p>}
      </div>
      <div className="mu-card__footer">
        {onOpen
          ? <button type="button" className="mu-btn card-view" onClick={() => open()}>{view}</button>
          : href
            ? <a className="mu-btn card-view" href={href} target="_blank" rel="noopener noreferrer">{t("card.openEmail")}</a>
            : <Link className="mu-btn card-view" to={to}>{view}</Link>}
      </div>
    </article>
  );
}
