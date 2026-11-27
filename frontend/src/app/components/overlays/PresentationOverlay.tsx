import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { OverlayPayload, PayloadAnnotation } from "../../lib/live/presentation/types";

/* Broadcast renderer for OverlayPayloads. Transparent, no controls, no navigation. */

const C = {
  glass: "rgba(8, 12, 20, 0.86)", edge: "rgba(212, 170, 110, 0.38)", gold: "#E2BC7A", rose: "#D4927A",
  text: "#F4EEE3", soft: "rgba(232, 226, 214, 0.78)", mono: "'IBM Plex Mono', ui-monospace, monospace",
  serif: "'Playfair Display', Georgia, serif", sans: "'Inter', system-ui, sans-serif",
};

export const CANVAS_PRESETS = [
  { id: "landscape", label: "1920 × 1080", w: 1920, h: 1080 },
  { id: "portrait", label: "1080 × 1920", w: 1080, h: 1920 },
  { id: "feed", label: "1080 × 1350", w: 1080, h: 1350 },
];

/** Force a transparent page so OBS composites only the overlay. */
export function useTransparentPage() {
  useEffect(() => {
    const els = [document.documentElement, document.body, document.getElementById("root")].filter(Boolean) as HTMLElement[];
    const prev = els.map((e) => e.style.background);
    els.forEach((e) => e.style.setProperty("background", "transparent", "important"));
    document.body.style.overflow = "hidden";
    return () => els.forEach((e, i) => (e.style.background = prev[i]));
  }, []);
}

/** Fixed design canvas scaled to the Browser Source viewport. */
export function OverlayCanvas({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const scale = Math.min(vp.w / w, vp.h / h);
  return (
    <div style={{ position: "fixed", inset: 0, background: "transparent", overflow: "hidden", pointerEvents: "none" }}>
      <div
        data-overlay-canvas={`${w}x${h}`}
        style={{ position: "absolute", left: (vp.w - w * scale) / 2, top: (vp.h - h * scale) / 2, width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left", fontFamily: C.sans, WebkitFontSmoothing: "antialiased" }}
      >
        {children}
      </div>
    </div>
  );
}

function Line({ text, marks, size }: { text: string; marks: PayloadAnnotation[]; size: number }) {
  const sorted = [...marks].sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let cur = 0;
  sorted.forEach((m, i) => {
    if (m.start > cur) parts.push(text.slice(cur, m.start));
    parts.push(
      <span key={i} style={{ color: m.color, boxShadow: `inset 0 -0.14em 0 ${m.color}88`, borderRadius: 3, padding: "0 2px" }}>
        {text.slice(m.start, m.end)}
      </span>,
    );
    cur = m.end;
  });
  parts.push(text.slice(cur));
  return <div style={{ fontFamily: C.serif, fontSize: size, lineHeight: 1.28, color: C.text }}>{parts}</div>;
}

const eyebrowStyle: CSSProperties = { fontFamily: C.mono, fontSize: 18, letterSpacing: "0.24em", textTransform: "uppercase", color: C.gold };

export function PresentationOverlay({ payload, w, h }: { payload: OverlayPayload | null; w: number; h: number }) {
  if (!payload) return null;
  const portrait = h > w;
  const pad = Math.round(Math.min(w, h) * 0.055);
  const card: CSSProperties = { background: C.glass, border: `1px solid ${C.edge}`, borderRadius: 18, boxShadow: "0 30px 80px rgba(0,0,0,0.55)", backdropFilter: "blur(10px)" };
  const credit = payload.credit && (payload.credit.artist || payload.credit.song) ? (
    <div style={{ fontFamily: C.mono, fontSize: 20, color: C.soft, letterSpacing: "0.06em", marginTop: 18 }}>
      {payload.credit.artist}
      {payload.credit.artist && payload.credit.song ? " — " : ""}
      {payload.credit.song ? `“${payload.credit.song}”` : ""}
    </div>
  ) : null;

  if (payload.kind === "starting-soon" || payload.kind === "break" || payload.kind === "ending") {
    return (
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
        <div style={{ ...card, padding: `${pad}px ${pad * 1.4}px`, textAlign: "center", maxWidth: w * 0.8 }}>
          {payload.eyebrow && <div style={eyebrowStyle}>{payload.eyebrow}</div>}
          <div style={{ fontFamily: C.serif, fontSize: portrait ? 84 : 96, color: C.text, marginTop: 14 }}>{payload.title}</div>
          {credit}
        </div>
      </div>
    );
  }

  if (payload.kind === "lower-third") {
    return (
      <div style={{ position: "absolute", left: pad, bottom: pad, ...card, padding: "22px 34px", borderLeft: `6px solid ${C.rose}` }}>
        {payload.eyebrow && <div style={{ ...eyebrowStyle, fontSize: 15 }}>{payload.eyebrow}</div>}
        <div style={{ fontFamily: C.serif, fontSize: 46, color: C.text }}>{payload.title}</div>
        {payload.credit?.artist && <div style={{ fontFamily: C.mono, fontSize: 20, color: C.soft }}>{payload.credit.artist}</div>}
      </div>
    );
  }

  const lines = payload.lines ?? [];
  const lyricSize = lines.length > 4 ? 40 : lines.length > 2 ? 48 : 58;
  return (
    <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, ...(portrait ? { top: h * 0.45 } : {}) }}>
      <div style={{ ...card, padding: `${Math.round(pad * 0.7)}px ${Math.round(pad * 0.85)}px` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 24 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            {payload.eyebrow && <div style={eyebrowStyle}>{payload.eyebrow}</div>}
            {payload.title && <div style={{ fontFamily: C.serif, fontSize: lines.length ? 34 : 52, color: C.text, marginTop: 12, lineHeight: 1.2 }}>{payload.title}</div>}
            {lines.length > 0 && (
              <div style={{ marginTop: 18, borderLeft: `4px solid ${C.rose}`, paddingLeft: 26, display: "grid", gap: 6 }}>
                {lines.map((l, i) => <Line key={i} text={l} size={lyricSize} marks={(payload.annotations ?? []).filter((a) => a.line === i)} />)}
              </div>
            )}
          </div>
          {typeof payload.score === "number" && (
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontFamily: C.serif, fontSize: 92, lineHeight: 1, color: payload.score >= 99 ? "#ff4a4a" : C.gold }}>{payload.score}</div>
              <div style={{ ...eyebrowStyle, fontSize: 13, color: C.soft }}>{payload.scoreLabel ?? "Score"}</div>
            </div>
          )}
        </div>
        {(payload.meanings?.length ?? 0) > 0 && (
          <div style={{ marginTop: 20, display: "grid", gap: 8 }}>
            {payload.meanings!.map((m, i) => (
              <div key={i} style={{ fontSize: 24, color: C.text, lineHeight: 1.45 }}>
                <span style={{ fontFamily: C.mono, fontSize: 15, color: "#B89CF4", marginRight: 12 }}>LAYER {m.layer}</span>
                {m.text}
              </div>
            ))}
          </div>
        )}
        {(payload.connectors?.length ?? 0) > 0 && (
          <div style={{ marginTop: 18, display: "grid", gap: 6 }}>
            {payload.connectors!.map((c, i) => (
              <div key={i} style={{ fontSize: 22, color: C.soft }}>
                <span style={{ fontFamily: C.mono, color: "#D8E0E5" }}>L{c.from + 1} ↔ L{c.to + 1}</span> · {c.label}
              </div>
            ))}
          </div>
        )}
        {(payload.body?.length ?? 0) > 0 && (
          <div style={{ marginTop: 18, display: "grid", gap: 8 }}>
            {payload.body!.slice(0, 3).map((b, i) => (
              <div key={i} style={{ fontSize: lines.length ? 24 : 30, color: C.soft, lineHeight: 1.5 }}>{b}</div>
            ))}
          </div>
        )}
        {(payload.images?.length ?? 0) > 0 && (
          <div style={{ marginTop: 18, display: "flex", gap: 16 }}>
            {payload.images!.slice(0, 3).map((im, i) => <img key={i} src={im.src} alt={im.alt} style={{ height: 220, borderRadius: 10, border: `1px solid ${C.edge}` }} />)}
          </div>
        )}
        {credit}
      </div>
    </div>
  );
}
