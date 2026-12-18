import { Link } from "react-router-dom";
import { ThemeProvider } from "@msupply/ui";
import { AssetPage } from "./AssetPage";
import { Footer } from "../components/Footer";

/** A file opened from a vertical or vendor page: no brand chrome, the library logo and a way back. */
export function ScopeAssetPage() {
  return (
    <ThemeProvider theme={{ preset: "msupply", siteTitle: "msupply.cms", noindex: true }}>
      <header className="mu-header">
        <div className="mu-header__brand">
          <Link to="/" aria-label="msupply.cms home">
            <img className="mu-header__logo" src="/msupply-logo-white.png" alt="msupply.cms" width={153} height={32} draggable={false} />
          </Link>
        </div>
      </header>
      <main className="container page"><AssetPage /></main>
      <Footer />
    </ThemeProvider>
  );
}
