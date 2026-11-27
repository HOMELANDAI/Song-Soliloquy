/**
 * OBS Browser Source overlay pages — transparent background, 1920×1080-safe.
 * These are separate from the /overlay/* routes (which use the live overlay state).
 * These are static previews / always-on channel overlays.
 */
import { useEffect, useState } from "react";
import { getLiveOverlayState } from "../../lib/live/liveOverlayState";
import { resolveSongAnalysis } from "../../lib/songResolver";

const OBS_STYLE: React.CSSProperties = {
  position: "fixed", inset: 0, width: "100vw", height: "100vh",
  background: "transparent", fontFamily: "'Playfair Display', Georgia, serif",
  WebkitFontSmoothing: "antialiased",
};

// ── Now Playing ────────────────────────────────────────────────────────────────

export function ObsNowPlaying() {
  const [song, setSong] = useState<ReturnType<typeof resolveSongAnalysis>>(undefined);
  useEffect(() => {
    const poll = () => {
      const { activeSongId } = getLiveOverlayState();
      if (activeSongId) setSong(resolveSongAnalysis(activeSongId));
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, []);

  if (!song) return <div style={OBS_STYLE} />;
  return (
    <div style={OBS_STYLE}>
      <div style={{
        position: "absolute", bottom: 60, left: 60,
        background: "rgba(5,5,5,0.85)", border: "1px solid rgba(201,164,76,0.35)",
        borderLeft: "4px solid #c9a44c", borderRadius: "0 8px 8px 0",
        padding: "14px 22px", backdropFilter: "blur(12px)", maxWidth: 520,
      }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, color: "#c9a44c", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 6 }}>
          Now Analyzing
        </div>
        <div style={{ fontSize: 28, fontWeight: 400, color: "#f2eee7", lineHeight: 1.1 }}>
          {song.metadata?.song}
        </div>
        <div style={{ fontFamily: "monospace", fontSize: 13, color: "#9a9a9a", marginTop: 4 }}>
          {song.metadata?.artist}
        </div>
      </div>
    </div>
  );
}

// ── Lyrics Ticker ─────────────────────────────────────────────────────────────

export function ObsLyricsTicker() {
  const [lineIdx, setLineIdx] = useState(0);
  const [song, setSong] = useState<ReturnType<typeof resolveSongAnalysis>>(undefined);

  useEffect(() => {
    const poll = () => {
      const { activeSongId, activeItemIndex } = getLiveOverlayState();
      if (activeSongId) {
        const s = resolveSongAnalysis(activeSongId);
        setSong(s);
        if (activeItemIndex !== null) setLineIdx(activeItemIndex);
      }
    };
    poll();
    const id = setInterval(poll, 1500);
    return () => clearInterval(id);
  }, []);

  const allLines = song?.lyrics?.flatMap((sec) => sec.lines) ?? [];
  const line = allLines[lineIdx]?.text ?? "";

  return (
    <div style={OBS_STYLE}>
      {line && (
        <div style={{
          position: "absolute", bottom: 40, left: "50%", transform: "translateX(-50%)",
          background: "rgba(5,5,5,0.9)", border: "1px solid rgba(201,164,76,0.3)",
          borderRadius: 8, padding: "12px 28px", backdropFilter: "blur(10px)",
          textAlign: "center", maxWidth: 900,
        }}>
          <div style={{ fontSize: 22, color: "#f2eee7", fontStyle: "italic" }}>"{line}"</div>
        </div>
      )}
    </div>
  );
}

// ── Hottest Bar ───────────────────────────────────────────────────────────────

export function ObsHottestBar() {
  const [song, setSong] = useState<ReturnType<typeof resolveSongAnalysis>>(undefined);
  useEffect(() => {
    const poll = () => {
      const { activeSongId } = getLiveOverlayState();
      if (activeSongId) setSong(resolveSongAnalysis(activeSongId));
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, []);

  const hb = song?.hottest_bar;
  if (!hb?.bar) return <div style={OBS_STYLE} />;
  return (
    <div style={OBS_STYLE}>
      <div style={{
        position: "absolute", bottom: 80, left: 60,
        background: "rgba(5,5,5,0.92)", border: "1px solid rgba(201,164,76,0.5)",
        borderLeft: "4px solid #c9a44c", borderRadius: "0 12px 12px 0",
        padding: "20px 28px", backdropFilter: "blur(16px)", maxWidth: 780,
        boxShadow: "0 0 40px rgba(201,164,76,0.25)",
      }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, color: "#c9a44c", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 10 }}>
          🔥 Hottest Bar · Score {hb.score}
        </div>
        <div style={{ fontSize: 24, color: "#f2eee7", fontStyle: "italic", lineHeight: 1.3, marginBottom: 10 }}>
          "{hb.bar}"
        </div>
        {hb.why_it_wins && (
          <div style={{ fontFamily: "system-ui", fontSize: 13, color: "#d8c7a1", lineHeight: 1.6 }}>
            {hb.why_it_wins.slice(0, 120)}{hb.why_it_wins.length > 120 ? "…" : ""}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Bar Ticker ────────────────────────────────────────────────────────────────

export function ObsBarTicker() {
  const [barIdx, setBarIdx] = useState(0);
  const [song, setSong] = useState<ReturnType<typeof resolveSongAnalysis>>(undefined);
  useEffect(() => {
    const poll = () => {
      const { activeSongId, activeItemIndex } = getLiveOverlayState();
      if (activeSongId) {
        setSong(resolveSongAnalysis(activeSongId));
        if (activeItemIndex !== null) setBarIdx(activeItemIndex);
      }
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, []);

  const bar = song?.bar_analysis?.[barIdx];
  if (!bar) return <div style={OBS_STYLE} />;
  return (
    <div style={OBS_STYLE}>
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        background: "rgba(5,5,5,0.88)", borderTop: "2px solid rgba(201,164,76,0.4)",
        padding: "14px 40px", backdropFilter: "blur(10px)",
      }}>
        <div style={{ fontSize: 18, color: "#f2eee7", fontStyle: "italic", marginBottom: 4 }}>
          "{bar.bar}"
        </div>
        {bar.breakdown && (
          <div style={{ fontFamily: "system-ui", fontSize: 12, color: "#9a9a9a" }}>
            {bar.breakdown.slice(0, 100)}{bar.breakdown.length > 100 ? "…" : ""}
          </div>
        )}
      </div>
    </div>
  );
}
