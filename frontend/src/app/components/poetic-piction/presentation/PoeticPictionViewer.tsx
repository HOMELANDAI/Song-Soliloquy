import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Z } from "../../../lib/zIndex";
import { formatClock, usePoeticPictionPlayback } from "../../../lib/poetic-piction/presentation/usePoeticPictionPlayback";
import type { GalleryEntry } from "../../../lib/poetic-piction/presentation/types";
import { PoeticPictionArtFocus } from "./PoeticPictionArtFocus";
import { PoeticPictionLyricSpine } from "./PoeticPictionLyricSpine";
import { PoeticPictionTransport } from "./PoeticPictionTransport";
import "./PoeticPictionViewer.css";

const EXPAND_MS = 970;

export const READINESS_LABEL = {
  "ready-mapped": "MAPPED",
  "ready-source": "SOURCE LYRICS",
  "approval-needed": "APPROVAL NEEDED",
  "link-needed": "LINK NEEDED",
  ambiguous: "AMBIGUOUS",
  "source-missing": "SOURCE MISSING",
} as const;
const EXPAND_EASE = "cubic-bezier(.16,1,.3,1)";
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function prefersReducedMotion() {
  const setting = document.documentElement.dataset.motion;
  return setting === "reduced" || setting === "static" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Poetic Piction theater: the clicked tile expands into a split presentation —
 * artwork left, source-locked lyric spine right — driven by one cue clock.
 * `entry` stays mounted after close so the backdrop can fade out.
 */
export function PoeticPictionViewer({
  entry,
  open,
  getOrigin,
  onClose,
  onRequestLink,
}: {
  entry: GalleryEntry | null;
  open: boolean;
  getOrigin: () => DOMRect | null;
  onClose: () => void;
  /** Admin-only: shown on unavailable entries to open the Library link picker. */
  onRequestLink?: (artworkId: string) => void;
}) {
  const record = entry?.status === "published" ? entry : null;
  const sourceOnly = record?.mode === "source-only";
  const cues = record?.cues ?? [];
  const cueMs = record?.timing.cueMs ?? 2500;
  const pb = usePoeticPictionPlayback(cues.length, cueMs);
  const [opening, setOpening] = useState(false);

  const theaterRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const endRef = useRef<SVGCircleElement>(null);
  const skipScroll = useRef(true);
  const indexRef = useRef(0);
  indexRef.current = pb.index;
  // Latest transport for long-lived listeners (keyboard, QA hook) without rebinding each render.
  const pbRef = useRef(pb);
  pbRef.current = pb;

  const cue = cues[pb.index];
  const zone = cue && record && !sourceOnly ? record.zones[cue.zone] ?? null : null;
  const cueLine = cue && record ? record.lines[cue.lineIndex] : undefined;

  // Desktop connector: active lyric span → artwork focus point, routed through the gutter.
  const updateBridge = useCallback(() => {
    const theater = theaterRef.current;
    const art = artRef.current;
    const path = pathRef.current;
    const current = record?.cues[indexRef.current];
    if (!theater || !art || !path || !current || !open) return;
    const word = theater.querySelector<HTMLElement>("#ppx-active-word");
    const z = record.mode === "source-only" ? null : record.zones[current.zone];
    if (!word || (!z && record.mode !== "source-only")) return path.setAttribute("d", "");
    const st = theater.getBoundingClientRect();
    const wr = word.getBoundingClientRect();
    const ar = art.getBoundingClientRect();
    const x1 = wr.left - st.left;
    const y1 = wr.top + wr.height / 2 - st.top;
    // Mapped: the reviewed zone. Source-only: the artwork's edge at the phrase's height —
    // the stem links phrase and picture without claiming an unreviewed spot inside it.
    const x2 = z ? ar.left - st.left + (ar.width * z.x) / 100 : ar.right - st.left;
    const y2 = z ? ar.top - st.top + (ar.height * z.y) / 100 : Math.min(Math.max(y1, ar.top - st.top + 14), ar.bottom - st.top - 14);
    const gx = ar.right - st.left + 11;
    svgRef.current?.setAttribute("viewBox", `0 0 ${st.width} ${st.height}`);
    path.setAttribute("d", `M ${x1.toFixed(1)},${y1.toFixed(1)} L ${gx.toFixed(1)},${y1.toFixed(1)} L ${gx.toFixed(1)},${y2.toFixed(1)} L ${x2.toFixed(1)},${y2.toFixed(1)}`);
    dotRef.current?.setAttribute("cx", String(x1));
    dotRef.current?.setAttribute("cy", String(y1));
    endRef.current?.setAttribute("cx", String(x2));
    endRef.current?.setAttribute("cy", String(y2));
  }, [record, open]);

  // Scene B — expansion from the tile's own rect (position AND scale), then autoplay.
  useLayoutEffect(() => {
    if (!open || !entry) return;
    const theater = theaterRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    pb.reset();
    skipScroll.current = true;
    scrollRef.current?.scrollTo({ top: 0 });

    const finish = () => {
      setOpening(false);
      closeRef.current?.focus({ preventScroll: true });
    };
    const origin = getOrigin();
    if (!theater || !origin || prefersReducedMotion()) {
      // Reduced motion: open immediately and wait for an explicit Play.
      finish();
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }
    setOpening(true);
    const target = theater.getBoundingClientRect();
    const anim = theater.animate(
      [
        {
          transform: `translate(${origin.left - target.left}px, ${origin.top - target.top}px) scale(${origin.width / target.width}, ${origin.height / target.height})`,
          borderRadius: "22px",
          opacity: 0.56,
          filter: "blur(1.8px)",
        },
        { transform: "translate(0px, 0px) scale(1)", borderRadius: getComputedStyle(theater).borderRadius, opacity: 1, filter: "blur(0px)" },
      ],
      { duration: EXPAND_MS, easing: EXPAND_EASE, fill: "both" },
    );
    anim.onfinish = () => {
      finish();
      if (record) pb.play();
      window.setTimeout(updateBridge, 170);
    };
    return () => {
      anim.onfinish = null;
      anim.cancel();
      document.body.style.overflow = previousOverflow;
    };
  }, [open, entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scene D — on every cue: scroll the lyric panel (not the page) and redraw the connector.
  useEffect(() => {
    if (!open || !record) return;
    const scroll = scrollRef.current;
    const row = document.getElementById(`ppx-line-${record.cues[pb.index]?.lineIndex}`);
    if (skipScroll.current) skipScroll.current = false;
    else if (scroll && row) {
      scroll.scrollTo({ top: Math.max(0, row.offsetTop - scroll.offsetTop - row.clientHeight / 2), behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    const raf = requestAnimationFrame(updateBridge);
    const t = window.setTimeout(updateBridge, 240);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [pb.index, open, record, updateBridge]);

  // Connector follows scroll, resize, and layout/font changes.
  useEffect(() => {
    if (!open) return;
    const scroll = scrollRef.current;
    const onScroll = () => requestAnimationFrame(updateBridge);
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(updateBridge, 60);
    };
    scroll?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (theaterRef.current) ro?.observe(theaterRef.current);
    void document.fonts?.ready.then(onResize);
    return () => {
      scroll?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
      ro?.disconnect();
    };
  }, [open, updateBridge]);

  const close = useCallback(() => {
    pbRef.current.pause();
    onClose();
  }, [onClose]);

  // Keyboard: Escape closes, arrows step, Space toggles; focus stays inside the dialog.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const pb = pbRef.current;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Tab" && theaterRef.current) {
        const items = Array.from(theaterRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (!theaterRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      } else if (!record) {
        return;
      } else if (e.key === "ArrowRight" && tag !== "INPUT") {
        e.preventDefault();
        pb.seek(indexRef.current + 1);
      } else if (e.key === "ArrowLeft" && tag !== "INPUT") {
        e.preventDefault();
        pb.seek(indexRef.current - 1);
      } else if (e.code === "Space" && !["BUTTON", "INPUT", "SELECT", "TEXTAREA"].includes(tag)) {
        e.preventDefault();
        if (pb.playing) pb.pause();
        else pb.play();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, record, close]);

  // Pause when the tab is hidden; no ghost timers.
  useEffect(() => {
    if (!open) return;
    const onVisibility = () => document.hidden && pbRef.current.pause();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [open]);

  // Read-only state + explicit navigation for deterministic browser QA (as in the reference demo).
  useEffect(() => {
    if (!open || !record) return;
    const api = {
      get state() {
        const pb = pbRef.current;
        return {
          open: true, playing: pb.playing, index: pb.index, cues: record.cues.length, lines: record.lines.length,
          artworkId: record.id, mode: record.mode, songId: record.source.songId ?? null, linkMethod: record.source.linkMethod ?? null,
          phrase: record.cues[pb.index]?.phrase ?? null, atEnd: pb.atEnd,
        };
      },
      seek: (n: number) => pbRef.current.seek(n),
      next: () => pbRef.current.seek(indexRef.current + 1),
      close,
    };
    (window as unknown as { poeticPictionViewer?: typeof api }).poeticPictionViewer = api;
    return () => {
      delete (window as unknown as { poeticPictionViewer?: typeof api }).poeticPictionViewer;
    };
  }, [open, record, close]);

  if (!entry) return null;
  const { metadata, art } = entry;
  const lineCount = record?.lines.length ?? 0;
  const connection = cue?.pair
    ? `${cue.pair.name} · ${cue.pair.expl}`
    : sourceOnly
      ? "LIBRARY LYRICS / FULL-ARTWORK RESPONSE"
      : "LYRIC + IMAGE / LIVE LINKED FOCUS";

  return createPortal(
    <div className="ppx">
      <div className={`ppx-backdrop${open ? " open" : ""}`} style={{ zIndex: Z.modalBackdrop }} aria-hidden={!open} onClick={close} />
      <section
        ref={theaterRef}
        className={`ppx-theater${open ? " open" : ""}${opening ? " opening" : ""}`}
        style={{ zIndex: Z.modal }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ppx-screen-title"
        aria-hidden={!open}
      >
        <div className="ppx-stage-art">
          <div className="ppx-stage-art-head">
            <span className="ppx-tiny">PICTION / LIVE IMAGE FOCUS</span>
            <span className="ppx-source">ARTWORK + ANNOTATION LAYER</span>
          </div>
          <PoeticPictionArtFocus key={entry.id} art={art} zone={zone} cueKey={pb.index} artRef={artRef} sourceOnly={sourceOnly} />
          <div className="ppx-art-foot">
            <div>
              <div className="ppx-label-k">{sourceOnly ? "SOURCE LYRIC PLAYBACK" : record ? "ACTIVE PICTURE FOCUS" : `PREVIEW · ${READINESS_LABEL[entry.status === "preview" ? entry.readiness : "link-needed"]}`}</div>
              <h3>{sourceOnly ? cueLine?.section || metadata.song : cue ? cue.label : `${metadata.song}`}</h3>
            </div>
            <span className="ppx-focus-id">{sourceOnly ? "NO ART MAP YET" : cue ? `ZONE / ${cue.zone.toUpperCase()}` : entry.format.toUpperCase()}</span>
          </div>
          <div className="ppx-interpretation">
            {sourceOnly
              ? "Lyrics play from the approved Library source. Phrase-to-art focus appears once this artwork has a reviewed map."
              : cue
                ? cue.note
                : "Synchronized playback starts once this artwork is linked to approved Library lyrics."}
          </div>
          <div className="ppx-art-credit">INTERPRETATION, NOT SOURCE TEXT &nbsp; · &nbsp; FRAME-BASED PROTOTYPE</div>
        </div>

        <div className="ppx-stage-lyrics">
          <div className="ppx-stage-header">
            <div>
              <div className="ppx-kicker">
                {metadata.artist.toUpperCase()} &nbsp; / &nbsp; POETIC PICTION
              </div>
              <h2 id="ppx-screen-title">{metadata.song}</h2>
              <p>{entry.format} · Lyric Spine · {sourceOnly ? "Library source playback" : "Progressive image focus"}</p>
            </div>
            <button ref={closeRef} type="button" className="ppx-close" aria-label="Close presentation" onClick={close}>
              ×
            </button>
          </div>

          {record ? (
            <>
              <div className="ppx-thread">
                <span className="ppx-puck" />
                <strong>
                  {String(pb.index + 1).padStart(2, "0")} / {cues.length}
                </strong>
                <span>&nbsp; {sourceOnly ? "LYRIC CUE · SOURCE ORDER" : "MATCHED PHRASE → ARTWORK"}</span>
              </div>
              <PoeticPictionLyricSpine
                key={entry.id}
                finishLabel={sourceOnly ? "END OF SONG" : "END OF VERSE"}
                song={metadata.song}
                lines={record.lines}
                cues={cues}
                index={pb.index}
                finished={pb.atEnd}
                sectionLabel="Verse"
                scrollRef={scrollRef}
                onLine={(lineIndex) => {
                  const first = cues.findIndex((c) => c.lineIndex === lineIndex);
                  if (first >= 0) pb.seek(first);
                }}
              />
              <PoeticPictionTransport
                index={pb.index}
                count={cues.length}
                lineIndex={cue?.lineIndex ?? 0}
                lineCount={lineCount}
                phase={sourceOnly ? cueLine?.section ?? "" : zone?.scene ?? ""}
                clock={`${formatClock((pb.index * cueMs) / 1000)} / ${formatClock(Math.round((cues.length * cueMs) / 1000))}`}
                playing={pb.playing}
                atEnd={pb.atEnd}
                speed={pb.speed}
                connection={connection}
                onPrev={() => pb.seek(pb.index - 1)}
                onNext={() => pb.seek(pb.index + 1)}
                onToggle={() => (pb.playing ? pb.pause() : pb.play())}
                onReplay={pb.replay}
                onSeek={pb.seek}
                onSpeed={pb.setSpeed}
              />
            </>
          ) : (
            <div className="ppx-lyric-scroll" ref={scrollRef}>
              <div className="ppx-unavailable" role="note">
                <strong>{entry.status === "preview" ? READINESS_LABEL[entry.readiness] : "UNAVAILABLE"} · LYRIC PLAYBACK UNAVAILABLE</strong>
                {entry.status === "preview" ? entry.reason : null}
                {onRequestLink && (
                  <button type="button" className="ppx-link-action" onClick={() => onRequestLink(entry.id)}>
                    {entry.status === "preview" && entry.songId ? "Replace linked song" : "Link lyrics"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {record && (
          <svg ref={svgRef} className="ppx-bridge" preserveAspectRatio="none" aria-hidden>
            <path ref={pathRef} d="" />
            <circle ref={dotRef} r={3.5} cx={0} cy={0} />
            {sourceOnly && <circle ref={endRef} className="ppx-bridge-end" r={4.5} cx={0} cy={0} />}
          </svg>
        )}
      </section>
    </div>,
    document.body,
  );
}
