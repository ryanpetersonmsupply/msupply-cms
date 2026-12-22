import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { StatusGroup } from "@msupply/shared";
import { api } from "./api/client";
import { useAsync } from "./hooks";

type Vars = Record<string, string | number>;
export interface Text {
  /** t("list.pageOf", { page: 1, total: 3 }) */
  t: (key: string, vars?: Vars) => string;
  /** counted text: tn("list.files", 3) reads list.files.one or list.files.other and fills in {count} */
  tn: (key: string, count: number) => string;
  /** show the Brand UI button on the home page and open /ui (SHOW_UI_LINK=true on the cms, demo only) */
  uiLink: boolean;
}

/** Site text key of each status, for badges and the filter */
export const STATUS_TEXT: Record<StatusGroup, string> = { active: "status.active", upcoming: "status.scheduled", archived: "status.archived" };

const fill = (s: string, vars: Vars) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

const TextContext = createContext<Text | null>(null);

/**
 * All wording comes from the Site text collection in Strapi (seeded from seed/site-text.json), so nothing here or in the
 * components spells out copy. The texts are loaded once, before the first page is drawn. A key with no row shows the key.
 */
export function TextProvider({ children }: { children: ReactNode }) {
  const { data, error } = useAsync(() => api.getSiteText(), []);
  const text = useMemo<Text | null>(() => {
    if (!data) return null;
    const t: Text["t"] = (key, vars = {}) => fill(data.data[key] ?? key, vars);
    return { t, tn: (key, count) => t(`${key}.${count === 1 ? "one" : "other"}`, { count }), uiLink: !!data.meta?.uiLink };
  }, [data]);

  // the one message that cannot come from the backend: it shows when the backend cannot be reached
  if (error) return <div className="page container"><div className="mu-alert mu-alert--error">Could not load the library. Please try again.</div></div>;
  if (!text) return <div className="page container"><div className="mu-skeleton" style={{ height: "10rem" }} /></div>;
  return <TextContext.Provider value={text}>{children}</TextContext.Provider>;
}

export function useText(): Text {
  const text = useContext(TextContext);
  if (!text) throw new Error("useText needs a TextProvider");
  return text;
}
