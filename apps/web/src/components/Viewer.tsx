import { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import HTMLFlipBook from "react-pageflip";
import type { ApiPageManifest } from "@msupply/shared";
import { useMediaQuery } from "../hooks";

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

  const width = 520, height = Math.round(width * ratio);

  return (
    <div className="viewer-wrap">
      <div className="viewer-stage">
        <Flip
          ref={book}
          width={width} height={height} size="stretch"
          minWidth={240} maxWidth={760} minHeight={320} maxHeight={1100}
          showCover={true} usePortrait={mobile} mobileScrollSupport={true}
          drawShadow={true} maxShadowOpacity={0.4} flippingTime={600}
          startPage={index} startZIndex={0} autoSize={true}
          clickEventForward={true} useMouseEvents={true} swipeDistance={30} showPageCorners={!mobile} disableFlipByClick={false}
          className="flip-book" style={{}}
          onFlip={(e: { data: number }) => setIndex(e.data)}
        >
          {pages}
        </Flip>
      </div>

      <div className="viewer-controls" role="group" aria-label="Page controls">
        <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => book.current?.pageFlip().flipPrev()} aria-label="Previous page">&larr;</button>
        <form className="viewer-jump" onSubmit={(e) => { e.preventDefault(); const n = parseInt(jump, 10); if (n) flipTo(n); }}>
          <label className="sr-only" htmlFor="jump">Go to page</label>
          <input id="jump" className="mu-input" inputMode="numeric" value={jump} onChange={(e) => setJump(e.target.value.replace(/[^0-9]/g, ""))} />
          <span className="text-dim">of {total}</span>
        </form>
        <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => book.current?.pageFlip().flipNext()} aria-label="Next page">&rarr;</button>
        <button type="button" className="mu-btn mu-btn--outline mu-btn--sm" onClick={() => setZoom(true)}>Zoom</button>
      </div>

      <div className="viewer-thumbs" role="list" aria-label="Pages">
        {manifest.pages.map((p, i) => (
          <button key={p.page} role="listitem" type="button" className={"viewer-thumb" + (Math.abs(i - index) < 1 ? " is-current" : "")} onClick={() => flipTo(p.page)} aria-label={`Page ${p.page}`}>
            <img src={p.thumb} alt="" loading="lazy" width={64} height={Math.round(64 * ratio)} />
            <span>{p.page}</span>
          </button>
        ))}
      </div>

      {zoom && manifest.pages[index] && (
        <div className="viewer-zoom" role="dialog" aria-modal="true" aria-label={`Page ${index + 1} zoomed`} onClick={() => setZoom(false)}>
          <button type="button" className="mu-btn mu-btn--dark viewer-zoom__close" onClick={() => setZoom(false)}>Close</button>
          <img src={manifest.pages[index].large} alt={`Page ${index + 1}`} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
