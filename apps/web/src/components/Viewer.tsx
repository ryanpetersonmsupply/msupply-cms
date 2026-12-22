import { forwardRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import HTMLFlipBook from "react-pageflip";
import type { ApiPageManifest } from "@msupply/shared";
import { useMediaQuery } from "../hooks";
import { useText } from "../text";
import { CloseIcon } from "./CloseIcon";

// react-pageflip's typings demand every prop; the library itself has defaults, so it is used through a loose type.
const Flip = HTMLFlipBook as unknown as ComponentType<Record<string, unknown> & { children?: ReactNode }>;

const FlipPage = forwardRef<HTMLDivElement, { src: string; page: number; render: boolean }>(function FlipPage({ src, page, render }, ref) {
  // Only pages near the reader get an <img>, so a 1,000-page catalog never loads all at once.
  return (
    <div className="flip-page" ref={ref}>
      {render ? <img src={src} alt={`Page ${page}`} draggable={false} /> : <div className="flip-page__blank" aria-hidden="true" />}
      <span className="flip-page__num">{page}</span>
    </div>
  );
});

interface FlipApi { flip: (n: number) => void; flipNext: () => void; flipPrev: () => void; getCurrentPageIndex: () => number }

interface Props {
  manifest: ApiPageManifest;
  startPage: number; // 1-based
  onPage: (page: number) => void; // reports the current page (1-based) so the URL and events can follow
}

const NEAR = 4; // render images this many pages either side of the current one

export function Viewer({ manifest, startPage, onPage }: Props) {
  const { t } = useText();
  const mobile = useMediaQuery("(max-width: 760px)");
  const total = manifest.pages.length;
  const first = manifest.pages[0];
  const ratio = first ? first.height / first.width : 1.294;
  const book = useRef<{ pageFlip: () => FlipApi } | null>(null);
  const [index, setIndex] = useState(Math.min(Math.max(startPage - 1, 0), Math.max(total - 1, 0)));
  const [jump, setJump] = useState(String(index + 1));
  const [zoom, setZoom] = useState(false);

  const flipTo = useCallback((n: number) => {
    const i = Math.min(Math.max(n - 1, 0), total - 1);
    book.current?.pageFlip().flip(i);
    setIndex(i);
  }, [total]);

  useEffect(() => { setJump(String(index + 1)); onPage(index + 1); }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") book.current?.pageFlip().flipNext();
      if (e.key === "ArrowLeft") book.current?.pageFlip().flipPrev();
      if (e.key === "Escape") setZoom(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pages = useMemo(() => manifest.pages.map((p, i) => (
    <FlipPage key={p.page} src={p.src} page={p.page} render={Math.abs(i - index) <= NEAR} />
  )), [manifest, index]);

  // The page thumbnails sit in a column beside the book (under it on a phone), so the book gets every pixel of height the
  // window has left below its top edge, minus the one row of page controls. react-pageflip only reads its size once, so
  // a resize remounts it (keyed by the height).
  const stage = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ h: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const top = Math.max(stage.current?.getBoundingClientRect().top ?? 0, 0);
      const under = (controls.current?.offsetHeight ?? 48) + (mobile ? (thumbs.current?.offsetHeight ?? 0) : 0) + 28; // gaps and stage padding
      setFit({ h: Math.max(260, Math.floor(window.innerHeight - top - under)), top });
    };
    measure();
    let timer = 0;
    const onResize = () => { window.clearTimeout(timer); timer = window.setTimeout(measure, 200); };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); window.clearTimeout(timer); };
  }, [mobile]);

  // keep the current page's thumbnail in view (only the thumbnail list scrolls, never the page)
  useEffect(() => {
    const list = thumbs.current;
    const el = list?.children[index] as HTMLElement | undefined;
    if (!list || !el) return;
    if (mobile) list.scrollTo({ left: el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
    else list.scrollTo({ top: el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2, behavior: "smooth" });
  }, [index, mobile]);

  const fitH = fit?.h ?? null;
  const height = fitH ?? 600;
  const width = Math.round(height / ratio);

  return (
    <div className="viewer-wrap">
      <div className="viewer-thumbs" ref={thumbs} role="list" aria-label={t("viewer.pages")} style={!mobile && fit ? { maxHeight: `calc(100vh - ${fit.top}px - 1rem)` } : undefined}>
        {manifest.pages.map((p, i) => (
          <button key={p.page} role="listitem" type="button" className={"viewer-thumb" + (i === index || (!mobile && i === index + 1 && index > 0) ? " is-current" : "")} onClick={() => flipTo(p.page)} aria-label={t("viewer.page", { page: p.page })}>
            <img src={p.thumb} alt="" loading="lazy" width={64} height={Math.round(64 * ratio)} />
            <span>{p.page}</span>
          </button>
        ))}
      </div>

      <div className="viewer-main">
      <div className="viewer-stage" ref={stage}>
        {fitH !== null && <Flip
          key={fitH}
          ref={book}
          width={width} height={height} size="stretch"
          minWidth={Math.min(200, width)} maxWidth={width} minHeight={Math.min(260, height)} maxHeight={height}
          showCover={true} usePortrait={mobile} mobileScrollSupport={true}
          drawShadow={true} maxShadowOpacity={0.4} flippingTime={600}
          startPage={index} startZIndex={0} autoSize={true}
          clickEventForward={true} useMouseEvents={true} swipeDistance={30} showPageCorners={!mobile} disableFlipByClick={false}
          className="flip-book" style={{}}
          onFlip={(e: { data: number }) => setIndex(e.data)}
        >
          {pages}
        </Flip>}
      </div>

      <div className="viewer-controls" ref={controls} role="group" aria-label={t("viewer.controls")}>
        <button type="button" className="round-btn" onClick={() => book.current?.pageFlip().flipPrev()} aria-label={t("viewer.previous")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <form className="viewer-jump" onSubmit={(e) => { e.preventDefault(); const n = parseInt(jump, 10); if (n) flipTo(n); }}>
          <label className="sr-only" htmlFor="jump">{t("viewer.goTo")}</label>
          <input id="jump" className="mu-input" inputMode="numeric" value={jump} onChange={(e) => setJump(e.target.value.replace(/[^0-9]/g, ""))} />
          <span className="text-dim">{t("viewer.of", { total })}</span>
        </form>
        <button type="button" className="round-btn" onClick={() => book.current?.pageFlip().flipNext()} aria-label={t("viewer.next")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
        <button type="button" className="round-btn" onClick={() => setZoom(true)} aria-label={t("viewer.zoom")} title={t("viewer.zoom")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3M11 8v6M8 11h6" /></svg>
        </button>
      </div>
      </div>

      {zoom && manifest.pages[index] && (
        <div className="viewer-zoom" role="dialog" aria-modal="true" aria-label={t("viewer.zoomed", { page: index + 1 })} onClick={() => setZoom(false)}>
          <button type="button" className="round-btn viewer-zoom__close" onClick={() => setZoom(false)} aria-label={t("viewer.closeZoom")}><CloseIcon /></button>
          <img src={manifest.pages[index].large} alt={t("viewer.page", { page: index + 1 })} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
