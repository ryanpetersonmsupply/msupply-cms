import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { themeCssVars, type ApiAssetCard, type ApiBrand, type BrandThemeTokens, type ThemePreset } from "@msupply/shared";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { useText } from "../text";
import { AssetCard } from "../components/AssetCard";
import { CloseIcon } from "../components/CloseIcon";
import { ContactModal } from "../components/ContactModal";
import { CountryBar } from "../components/CountryBar";
import { Footer } from "../components/Footer";

interface ThemeChoice { slug: string; name: string; preset: ThemePreset; tokens: BrandThemeTokens; logo?: string | null; logoOnDark?: string | null }

const ROOT_THEME: ThemeChoice = { slug: "msupply", name: "mSupply", preset: "msupply", tokens: {}, logo: "/msupply-logo.png", logoOnDark: "/msupply-logo-white.png" };
const toChoice = (b: ApiBrand): ThemeChoice => ({ slug: b.slug, name: b.displayName, preset: b.themePreset, tokens: b.theme, logo: b.logo?.url, logoOnDark: b.logoOnDark?.url });

const COLORS: Record<string, string[]> = {
  Text: ["--text-default", "--text-dim", "--text-primary", "--text-info", "--text-on-element", "--text-on-header"],
  Backgrounds: ["--bg-page", "--bg-surface-default", "--bg-surface-neutral", "--bg-surface-dim", "--bg-surface-primary", "--bg-header"],
  Elements: ["--bg-element-primary", "--bg-element-primary-darker", "--bg-element-dark", "--bg-element-error"],
  Borders: ["--border-default", "--border-dim", "--border-emphasis", "--border-focus", "--border-field"],
};
const TYPE = ["display", "heading-lg", "heading", "heading-sm", "paragraph-lg", "paragraph", "paragraph-sm", "label", "label-sm", "mono"];
const BUTTONS = ["", "secondary", "outline", "ghost", "dark", "danger"];
const BADGES = ["", "primary", "success", "warning", "error", "dark", "outline"];
const ALERTS = ["", "success", "warning", "error"];

const sample = (over: Partial<ApiAssetCard>): ApiAssetCard => ({
  slug: "sample", displayName: "Sample catalog", description: "A short description of the file, cut off after three lines.", kind: "pdf",
  vendors: [{ name: "Sample vendor", slug: "sample-vendor" }], brands: [], keywords: [], departments: ["Sales"], tags: ["Brochure"], countries: [], regions: [{ slug: "southwest", name: "Southwest", country: { code: "US", name: "United States" } }],
  startDate: "2026-01-05", endDate: "2026-12-31", liveStatus: "live", links: [], ...over,
});
// stands in for the icon an admin sets on a tag
const SAMPLE_ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>')}`;

const SAMPLES: ApiAssetCard[] = [
  sample({ hits: [{ page: 4, kind: "sku" }, { page: 9, kind: "text" }] }),
  sample({ slug: "sample-email", displayName: "Sample email", kind: "link", endDate: null, links: [{ url: "https://example.com", label: "Email" }] }),
  sample({ slug: "sample-no-cover", displayName: "No cover: the icon of its tag", cover: null, defaultIcon: { url: SAMPLE_ICON } }),
  sample({ slug: "sample-upcoming", displayName: "Upcoming file", liveStatus: "scheduled" }),
  sample({ slug: "sample-archived", displayName: "Archived file", liveStatus: "archived" }),
];

/**
 * /brand/standards : every UI element in one place, for review. The picker puts the whole page in the mSupply theme or a
 * brand's (?theme=plumbmaster). It is an internal reference, so its section names and samples are written here and not in
 * Site text; the components on it still use the real wording. "standards" is therefore not a usable brand slug.
 */
export function StandardsPage() {
  const { t } = useText();
  const [params, setParams] = useSearchParams();
  const brands = useAsync(() => api.listBrands(), []);
  const themes = useMemo(() => [ROOT_THEME, ...(brands.data ?? []).map(toChoice)], [brands.data]);
  const current = themes.find((x) => x.slug === params.get("theme")) ?? ROOT_THEME;
  const theme = useMemo(() => ({ preset: current.preset, tokens: current.tokens, siteTitle: `Standards | ${t("site.name")}`, noindex: true }), [current, t]);

  const [dialog, setDialog] = useState(false);
  const [tab, setTab] = useState(0);
  const [country, setCountry] = useState("");

  return (
    <ThemeProvider theme={theme}>
      <header className="mu-header">
        <div className="mu-header__brand">
          <Link className="back-link" to="/" aria-label={t("nav.allBrands")}><ArrowIcon /></Link>
          {current.logoOnDark ? <img className="header-brand__logo" src={current.logoOnDark} alt={current.name} /> : <span className="header-brand__name">{current.name}</span>}
        </div>
        <div className="mu-header__side mu-header__side--end">
          <label className="brand-switch">
            <span className="sr-only">Theme</span>
            <select className="mu-select" value={current.slug} onChange={(e) => setParams(e.target.value === ROOT_THEME.slug ? {} : { theme: e.target.value }, { replace: true })}>
              {themes.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
            </select>
          </label>
        </div>
      </header>

      <main className="container page">
        <div className="brand-hero">
          <h1 className="heading">Standards</h1>
          <p className="paragraph text-dim">Every UI element, shown in the {current.name} theme. Change the theme in the header or below.</p>
        </div>

        <Section title="Themes">
          {/* the base theme again, so the page's own overrides do not leak into the tiles */}
          <div className="std-themes" data-theme="marcone">
            {themes.map((x) => (
              // data-theme and the token overrides also work on an element, so each tile wears its own theme
              <button key={x.slug} type="button" className="std-theme" data-theme={x.preset} style={themeCssVars(x.tokens) as CSSProperties}
                aria-pressed={x.slug === current.slug} onClick={() => setParams(x.slug === ROOT_THEME.slug ? {} : { theme: x.slug }, { replace: true })}>
                <span className="std-theme__header">{x.logoOnDark ? <img src={x.logoOnDark} alt="" /> : x.name}</span>
                <span className="std-theme__body">
                  {x.logo && <img src={x.logo} alt="" />}
                  <span className="label">{x.name}</span>
                  <span className="cluster"><span className="mu-btn mu-btn--sm">Button</span><span className="text-primary label">Link</span></span>
                </span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Colors">
          {Object.entries(COLORS).map(([group, vars]) => (
            <div key={group} className="stack">
              <h3 className="label">{group}</h3>
              <div className="std-swatches">
                {vars.map((v) => <div key={v}><div className="std-swatch" style={{ background: `var(${v})` }} /><code className="label-sm mono">{v}</code></div>)}
              </div>
            </div>
          ))}
        </Section>

        <Section title="Type">
          {TYPE.map((c) => <div key={c} className="std-type"><code className="label-sm mono text-dim">.{c}</code><span className={c}>Parts, catalogs and flyers</span></div>)}
        </Section>

        <Section title="Buttons">
          <Row>{BUTTONS.map((b) => <button key={b} type="button" className={`mu-btn ${b && `mu-btn--${b}`}`}>{b || "primary"}</button>)}</Row>
          <Row>
            <button type="button" className="mu-btn mu-btn--sm">small</button>
            <button type="button" className="mu-btn">default</button>
            <button type="button" className="mu-btn mu-btn--lg">large</button>
            <button type="button" className="mu-btn" disabled>disabled</button>
          </Row>
          <Row>
            <button type="button" className="icon-btn" aria-label={t("common.close")}><CloseIcon /></button>
            <button type="button" className="round-btn" aria-label={t("viewer.previous")}><ChevronIcon left /></button>
            <button type="button" className="round-btn" aria-label={t("viewer.next")}><ChevronIcon /></button>
            <button type="button" className="round-btn" aria-label="Disabled" disabled><ChevronIcon /></button>
          </Row>
        </Section>

        <Section title="Badges and chips">
          <Row>{BADGES.map((b) => <span key={b} className={`mu-badge ${b && `mu-badge--${b}`}`}>{b || "default"}</span>)}</Row>
          <Row><span className="mu-chip">Chip <button type="button" aria-label="Remove"><CloseIcon /></button></span></Row>
        </Section>

        <Section title="Tabs, pills and country bar">
          <Row>
            <div className="mu-tabs" role="group" aria-label="Sample tabs">
              {["First", "Second", "Third"].map((x, i) => <button key={x} type="button" className="mu-tab" aria-pressed={tab === i} onClick={() => setTab(i)}>{x}</button>)}
            </div>
          </Row>
          <Row><button type="button" className="mu-pill" aria-pressed="true">Selected pill</button><button type="button" className="mu-pill" aria-pressed="false">Pill</button></Row>
          <CountryBar options={[{ value: "US", label: "United States", count: 3 }, { value: "CA", label: "Canada", count: 2 }]} value={country} onChange={setCountry} />
        </Section>

        <Section title="Form fields">
          <div className="std-form">
            <label className="mu-field"><span className="mu-label">Text</span><input className="mu-input" placeholder="Placeholder" /><span className="mu-hint">A hint under the field</span></label>
            <label className="mu-field"><span className="mu-label">With an error</span><input className="mu-input" aria-invalid="true" defaultValue="Not valid" /></label>
            <label className="mu-field"><span className="mu-label">Select</span><select className="mu-select"><option>First</option><option>Second</option></select></label>
            <label className="mu-field"><span className="mu-label">Text area</span><textarea className="mu-textarea" rows={3} /></label>
            <div className="mu-search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              <input className="mu-input" type="search" placeholder={t("list.searchPlaceholder")} aria-label={t("list.search")} />
            </div>
            <details className="mu-group" open>
              <summary>Filter group</summary>
              <div className="mu-group__items">
                <label className="mu-check"><input type="checkbox" defaultChecked />Checked<span className="mu-check__count">12</span></label>
                <label className="mu-check"><input type="checkbox" />Not checked<span className="mu-check__count">3</span></label>
              </div>
            </details>
          </div>
        </Section>

        <Section title="Alerts">
          {ALERTS.map((a) => <div key={a} className={`mu-alert ${a && `mu-alert--${a}`}`}>{a || "info"}: a short message about what happened.</div>)}
        </Section>

        <Section title="File cards">
          <div className="grid">{SAMPLES.map((a) => <AssetCard key={a.slug} asset={a} basePath="/brand/standards" onOpen={() => undefined} />)}</div>
        </Section>

        <Section title="Logo cards">
          <ul className="logo-cards" role="list">
            {themes.map((x) => (
              <li key={x.slug}>
                <div className="logo-card">
                  <span className="logo-card__logo">{x.logo ? <img src={x.logo} alt={x.name} /> : <span className="logo-card__name">{x.name}</span>}</span>
                  <span className="logo-card__note label-sm">Vertical</span>
                  <span className="logo-card__count label-sm text-dim">12 items</span>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Dialog, loading and empty">
          <Row><button type="button" className="mu-btn" onClick={() => setDialog(true)}>Open the contact dialog</button><span className="mu-toast">Toast</span><span className="mu-toast mu-toast--success">Success toast</span></Row>
          <div className="mu-skeleton" style={{ height: "4rem" }} />
          <div className="empty">
            <p className="heading-sm">{t("list.noMatch.title")}</p>
            <p className="text-dim">{t("list.noMatch.copy")}</p>
            <button type="button" className="mu-btn mu-btn--outline">{t("list.clearFilters")}</button>
          </div>
        </Section>
      </main>
      <Footer />
      {dialog && <ContactModal contact={null} about="Standards" onClose={() => setDialog(false)} />}
    </ThemeProvider>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="std-section"><h2 className="heading-sm">{title}</h2>{children}</section>
);
const Row = ({ children }: { children: ReactNode }) => <div className="cluster std-row">{children}</div>;
const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
);
const ChevronIcon = ({ left = false }: { left?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={left ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} /></svg>
);
