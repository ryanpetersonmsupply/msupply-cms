import { Link } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { AssetPage } from "./AssetPage";
import { Footer } from "../components/Footer";
import { useText } from "../text";

/** A file opened from a vertical or vendor page: no brand chrome, the library logo and a way back. */
export function ScopeAssetPage() {
  const { t } = useText();
  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: t("site.name"), noindex: true }}>
      <header className="mu-header">
        <div className="mu-header__brand">
          <Link to="/" aria-label={t("site.home", { site: t("site.name") })}>
            <img className="mu-header__logo" src="/msupply-logo-white.png" alt={t("site.name")} width={153} height={32} draggable={false} />
          </Link>
        </div>
      </header>
      <main className="container page"><AssetPage /></main>
      <Footer />
    </ThemeProvider>
  );
}
