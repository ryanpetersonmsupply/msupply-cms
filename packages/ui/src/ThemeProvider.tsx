import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { DEFAULT_THEME_PRESET, themeCssVars, validateThemeTokens, type BrandThemeTokens, type ThemePreset } from "@msupply/shared";

export interface ThemeConfig {
  preset: ThemePreset;
  tokens: BrandThemeTokens;
  siteTitle: string;
  faviconUrl: string | null;
  noindex: boolean;
}

export const DEFAULT_THEME: ThemeConfig = {
  preset: DEFAULT_THEME_PRESET,
  tokens: {},
  siteTitle: "msupply.cms",
  faviconUrl: "/favicon.ico",
  noindex: true,
};

const ThemeContext = createContext<ThemeConfig>(DEFAULT_THEME);
export const useTheme = () => useContext(ThemeContext);

/**
 * Applies a brand's theme to the page: data-theme preset, whitelisted token overrides as CSS variables, the browser tab
 * title and favicon, and the robots meta. Everything is restored on unmount (so switching brands is clean).
 */
export function ThemeProvider({ theme, children }: { theme?: Partial<ThemeConfig> | null; children: ReactNode }) {
  const cfg = useMemo<ThemeConfig>(() => {
    const t = theme ?? {};
    const { tokens } = validateThemeTokens(t.tokens ?? {});
    return { ...DEFAULT_THEME, ...t, tokens } as ThemeConfig;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const prevTheme = root.getAttribute("data-theme");
    root.setAttribute("data-theme", cfg.preset);

    const vars = themeCssVars(cfg.tokens);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

    const prevTitle = document.title;
    document.title = cfg.siteTitle;

    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const prevHref = icon?.getAttribute("href") ?? null;
    if (cfg.faviconUrl) {
      if (!icon) { icon = document.createElement("link"); icon.rel = "icon"; document.head.appendChild(icon); }
      icon.setAttribute("href", cfg.faviconUrl);
    }

    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdRobots = !robots;
    if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); }
    const prevRobots = robots.getAttribute("content");
    robots.setAttribute("content", cfg.noindex ? "noindex, nofollow" : "index, follow");

    return () => {
      for (const name of Object.keys(vars)) root.style.removeProperty(name);
      if (prevTheme) root.setAttribute("data-theme", prevTheme); else root.removeAttribute("data-theme");
      document.title = prevTitle;
      if (icon && prevHref) icon.setAttribute("href", prevHref);
      if (robots) { if (createdRobots) robots.remove(); else if (prevRobots != null) robots.setAttribute("content", prevRobots); }
    };
  }, [cfg]);

  return <ThemeContext.Provider value={cfg}>{children}</ThemeContext.Provider>;
}
