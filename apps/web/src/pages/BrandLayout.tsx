import { Outlet, useParams } from "react-router-dom";
import { useMemo } from "react";
import type { ApiBrand } from "@msupply/shared";
import { ThemeProvider } from "@msupply/ui";
import { api } from "../api/client";
import { useAsync } from "../hooks";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { NotFound } from "./NotFound";

export interface BrandContext { brand: ApiBrand }

/** Loads the brand named in the URL, applies its theme, and renders the page chrome around the child route. */
export function BrandLayout() {
  const { brand: slug = "" } = useParams();
  const b = useAsync(() => api.getBrand(slug), [slug]);
  const all = useAsync(() => api.listBrands(), []);

  const theme = useMemo(() => b.data ? ({
    preset: b.data.themePreset, tokens: b.data.themeTokens, siteTitle: b.data.siteTitle || b.data.displayName,
    faviconUrl: b.data.favicon?.url ?? null, noindex: b.data.noindex,
  }) : null, [b.data]);

  if (b.loading && !b.data) return <div className="page container"><div className="mu-skeleton" style={{ height: "10rem" }} /></div>;
  if (!b.data) return <NotFound />;

  return (
    <ThemeProvider theme={theme}>
      <Header brand={b.data} brands={all.data ?? [b.data]} />
      <main className="container page">
        <Outlet context={{ brand: b.data } satisfies BrandContext} />
      </main>
      <Footer brand={b.data} />
    </ThemeProvider>
  );
}
