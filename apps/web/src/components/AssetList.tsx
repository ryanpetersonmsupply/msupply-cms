import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { type ApiAssetCard, type ApiContact, type ApiCountryRef } from "@msupply/shared";
import { api, type Scope } from "../api/client";
import { useAsync, useDebounced, useFilters, useMediaQuery } from "../hooks";
import { AssetCard } from "./AssetCard";
import { FilterPanel } from "./FilterPanel";
import { CountryBar } from "./CountryBar";
import { ContactModal } from "./ContactModal";
import { AssetModal } from "./AssetModal";
import { useText } from "../text";

/**
 * The search box, filters, cards and pager for one scope: a brand page, a vertical page (Appliance, Plumbing) or a
 * vendor page (GE Plumbing). `basePath` is where a card links to, so a file opened from a vertical or vendor page keeps
 * that page in its URL.
 */
export function AssetList({ scope, basePath, countries, contact, about, header, children }: {
  scope: Scope;
  basePath: string;
  /** the page's heading block; it sits in the results column, above the country bar and the search box */
  header?: ReactNode;
  /** countries this page covers */
  countries?: ApiCountryRef[];
  /** who the "Can't find what you need?" dialog writes to (the vertical's contact) */
  contact?: ApiContact | null;
  /** what the visitor is looking at; used in the email subject and when there are no files */
  about: string;
  /** extra block shown under the results */
  children?: ReactNode;
}) {
  const { t, tn } = useText();
  const { filters, update, clear } = useFilters();
  const [askOpen, setAskOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const mobile = useMediaQuery("(max-width: 760px)");

  // The open file lives in the URL (?asset=slug&p=3), so Back closes it and the view can be shared.
  const brandSlug = scope.kind === "brand" ? scope.slug : null;
  const openSlug = params.get("asset");
  const openPage = Math.max(1, Number(params.get("p")) || 1);

  /**
   * Every file opens in the dialog on a desktop, emails included, so it can be previewed first. On a phone there is no
   * room for a dialog: a PDF opens on its own and a single email opens its address.
   */
  const openAsset = (a: ApiAssetCard, page?: number) => {
    if (mobile && a.kind === "link" && a.links.length === 1) { window.open(a.links[0].url, "_blank", "noopener,noreferrer"); return; }
    if (mobile && a.kind === "pdf") { window.open(api.downloadUrl(brandSlug, a.slug), "_blank", "noopener,noreferrer"); return; }
    const next = new URLSearchParams(params);
    next.set("asset", a.slug);
    if (page && page > 1) next.set("p", String(page)); else next.delete("p");
    setParams(next);
  };
  const closeAsset = () => {
    const next = new URLSearchParams(params);
    next.delete("asset"); next.delete("p");
    setParams(next, { replace: true });
  };
  const setAssetPage = (page: number) => {
    const next = new URLSearchParams(window.location.search);
    if (page > 1) next.set("p", String(page)); else next.delete("p");
    if (next.toString() !== window.location.search.replace(/^\?/, "")) setParams(next, { replace: true });
  };

  const [text, setText] = useState(filters.q);
  const debounced = useDebounced(text, 250);
  useEffect(() => { setText(filters.q); }, [filters.q]);
  useEffect(() => { if (debounced !== filters.q) update({ q: debounced }); }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useAsync(
    () => api.listScope(scope, { ...filters, pageSize: 24 }),
    [scope.kind, scope.slug, filters.q, filters.country, filters.content.join(), filters.vendor.join(), filters.department.join(), filters.tag.join(), filters.region.join(), filters.brand.join(), filters.status.join(), filters.page],
  );

  // the bar offers only countries that have files here, and never one the brand does not operate in
  const declared = countries ?? [];
  const options = (list.data?.meta.facets?.countries ?? []).filter((f) => !declared.length || declared.some((c) => c.code === f.value));
  // switching country drops any region picked in the country you just left
  const pickCountry = (code: string) =>
    update({ country: code, region: filters.region.filter((r) => !code || list.data?.meta.facets?.regions.some((f) => f.value === r && f.country.code === code)) });

  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 24));
  const anyFilter = !!(filters.q || filters.country || filters.content.length || filters.vendor.length || filters.department.length || filters.tag.length || filters.region.length || filters.brand.length || filters.status.length);

  return (
    <div className="layout">
      <FilterPanel filters={filters} facets={list.data?.meta.facets} statusCounts={list.data?.meta.statusCounts} onChange={update} onClear={clear} onContact={() => setAskOpen(true)} />
      {askOpen && <ContactModal contact={contact} about={about} onClose={() => setAskOpen(false)} />}
      {openSlug && !askOpen && (
        <AssetModal
          brandSlug={brandSlug}
          slug={openSlug}
          basePath={basePath}
          startPage={openPage}
          onPage={setAssetPage}
          onAsk={() => { closeAsset(); setAskOpen(true); }}
          onClose={closeAsset}
        />
      )}

      <section aria-live="polite">
        {header}
        <CountryBar options={options} value={filters.country} onChange={pickCountry} />
        <div className="results-bar">
          <div className="mu-search searchbar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
            <input className="mu-input" type="search" placeholder={t("list.searchPlaceholder")} aria-label={t("list.search")} autoComplete="off"
              value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
        <div className="toolbar"><p className="label text-dim">{list.loading ? t("list.loading") : tn("list.files", total)}</p></div>

        {list.error && <div className="mu-alert mu-alert--error">{t("list.error")}</div>}

        <div className="grid">
          {rows.map((a) => <AssetCard key={a.slug} asset={a} basePath={basePath} showBrands={scope.kind !== "brand"} onOpen={openAsset} />)}
          {list.loading && !rows.length && [0, 1, 2].map((i) => <div key={i} className="mu-skeleton" style={{ height: "18rem" }} />)}
        </div>

        {!list.loading && !rows.length && !list.error && (
          <div className="empty">
            <p className="heading-sm">{anyFilter ? t("list.noMatch.title") : t("list.empty.title")}</p>
            <p className="text-dim">{anyFilter ? t("list.noMatch.copy") : t("list.empty.copy", { name: about })}</p>
            {anyFilter && <button type="button" className="mu-btn mu-btn--outline" onClick={() => { setText(""); clear(); }}>{t("list.clearFilters")}</button>}
          </div>
        )}

        {children}

        {pages > 1 && (
          <nav className="pager" aria-label={t("list.pages")}>
            <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}>{t("list.previous")}</button>
            <span className="text-dim">{t("list.pageOf", { page: filters.page, total: pages })}</span>
            <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" disabled={filters.page >= pages} onClick={() => update({ page: filters.page + 1 })}>{t("list.next")}</button>
          </nav>
        )}
      </section>
    </div>
  );
}
