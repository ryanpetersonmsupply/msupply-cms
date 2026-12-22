import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

export interface AsyncState<T> { data: T | null; error: Error | null; loading: boolean }

/** Runs `fn` whenever `deps` change; ignores results from superseded calls. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: true });
  const run = useRef(0);
  useEffect(() => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => { if (id === run.current) setState({ data, error: null, loading: false }); },
      (error: Error) => { if (id === run.current) setState({ data: null, error, loading: false }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Filters live in the URL so a filtered view can be shared:  ?country=US&q=&vendor=a,b&type=&region=&tag=&status=active,archived&page= */
export interface Filters {
  q: string;
  /** the high-level country selector: "US", "CA", or "" for every country. Regions sit under it. */
  country: string;
  /** content type: "pdf" and/or "email" (?content=pdf,email); empty means both */
  content: string[];
  vendor: string[];
  department: string[];
  tag: string[];
  /** region slugs (?region=ontario,quebec) */
  region: string[];
  brand: string[];
  status: string[];
  page: number;
}

const csv = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

export function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo<Filters>(() => ({
    q: params.get("q") ?? "",
    country: (params.get("country") ?? "").toUpperCase(),
    content: csv(params.get("content")).map((c) => c.toLowerCase()),
    vendor: csv(params.get("vendor")),
    department: csv(params.get("department")),
    tag: csv(params.get("tag")),
    region: csv(params.get("region")),
    brand: csv(params.get("brand")), // only used on a vertical or vendor page, where files of several brands are listed
    status: csv(params.get("status")), // none means all: active, upcoming and archived
    page: Math.max(1, Number(params.get("page")) || 1),
  }), [params]);

  const update = useCallback((patch: Partial<Filters>, opts?: { keepPage?: boolean }) => {
    const next = { ...filters, ...patch };
    if (!opts?.keepPage && !("page" in patch)) next.page = 1;
    const p = new URLSearchParams();
    if (next.q) p.set("q", next.q);
    if (next.country) p.set("country", next.country);
    if (next.content.length) p.set("content", next.content.join(","));
    if (next.vendor.length) p.set("vendor", next.vendor.join(","));
    if (next.department.length) p.set("department", next.department.join(","));
    if (next.region.length) p.set("region", next.region.join(","));
    if (next.tag.length) p.set("tag", next.tag.join(","));
    if (next.brand.length) p.set("brand", next.brand.join(","));
    if (next.status.length) p.set("status", next.status.join(","));
    if (next.page > 1) p.set("page", String(next.page));
    setParams(p, { replace: false });
  }, [filters, setParams]);

  const clear = useCallback(() => setParams(new URLSearchParams()), [setParams]);
  return { filters, update, clear };
}

export function useMediaQuery(query: string): boolean {
  const [m, setM] = useState(() => (typeof window !== "undefined" ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    on();
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}

export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
