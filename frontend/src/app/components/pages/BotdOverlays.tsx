/**
 * OBS transparent-background overlays for Bar of the Day system.
 * /obs/vote         — live poll results (refreshes every 10 s)
 * /obs/bar-of-the-day — current promoted bar ticker
 */
import { useEffect, useState } from "react";
import { getOpenBallot, getLiveTally, getCurrentBotd } from "../../lib/botd/botdStore";
import type { Ballot, BarOfTheDay } from "../../lib/botd/botdTypes";

const OBS: React.CSSProperties = {
  position: "fixed", inset: 0, width: "100vw", height: "100vh",
  background: "transparent", fontFamily: "'Inter', system-ui, sans-serif",
  WebkitFontSmoothing: "antialiased",
};

// ── /obs/vote overlay ─────────────────────────────────────────────────────────

export function ObsVoteOverlay() {
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    const poll = () => {
      const b = getOpenBallot();
      setBallot(b ? getLiveTally(b.id) : null);
    };
    poll();
    const id = setInterval(poll, 10_000);
    return () => clearInterval(id);
  }, []);

  if (!ballot) return <div style={OBS} />;
  const total = ballot.candidates.reduce((s, c) => s + c.votes, 0);

  return (
    <div style={OBS}>
      <div style={{
        position: "absolute", bottom: 60, left: 60,
        background: "rgba(5,5,5,0.88)", border: "1px solid rgba(201,164,76,0.35)",
        borderLeft: "3px solid #c9a44c", borderRadius: "0 12px 12px 0",
        padding: "18px 24px", backdropFilter: "blur(12px)", minWidth: 480, maxWidth: 680,
      }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, color: "#c9a44c", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 12 }}>
          🗳 Bar of the Day Vote · {total} vote{total !== 1 ? "s" : ""}
        </div>
        {ballot.candidates.map((c) => {
          const pct = total > 0 ? Math.round((c.votes / total) * 100) : 0;
          return (
            <div key={c.id} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "monospace", fontSize: 10, color: "#9a9a9a", marginBottom: 3 }}>
                <span style={{ color: "#f2eee7", fontStyle: "italic" }}>"{c.quote.slice(0, 50)}{c.quote.length > 50 ? "…" : ""}"</span>
                <span style={{ color: "#c9a44c", marginLeft: 12 }}>{pct}%</span>
              </div>
              <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${pct}%`, background: "#c9a44c", borderRadius: 3, transition: "width 0.5s" }} />
              </div>
            </div>
          );
        })}
        <div style={{ marginTop: 12, fontFamily: "monospace", fontSize: 10, color: "#9a9a9a" }}>
          Vote at <span style={{ color: "#c9a44c" }}>{origin}/vote</span>
        </div>
      </div>
    </div>
  );
}

// ── /obs/bar-of-the-day overlay ───────────────────────────────────────────────

export function ObsBarOfTheDayOverlay() {
  const [botd, setBotd] = useState<BarOfTheDay | null>(null);
  useEffect(() => {
    const poll = () => setBotd(getCurrentBotd());
    poll();
    const id = setInterval(poll, 30_000);
    return () => clearInterval(id);
  }, []);

  if (!botd) return <div style={OBS} />;
  return (
    <div style={OBS}>
      {/* Scrolling ticker at bottom */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        background: "rgba(5,5,5,0.92)", borderTop: "2px solid rgba(201,164,76,0.4)",
        overflow: "hidden", height: 56, display: "flex", alignItems: "center",
      }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 0,
          animation: "obs-ticker 30s linear infinite", whiteSpace: "nowrap",
          paddingLeft: "100vw",
        }}>
          {[0,1].map((i) => (
            <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 24, paddingRight: "8vw" }}>
              <span style={{ fontFamily: "monospace", fontSize: 10, color: "#c9a44c", letterSpacing: "0.2em", textTransform: "uppercase" }}>BAR OF THE DAY</span>
              <span style={{ fontFamily: "Georgia, serif", fontSize: 18, color: "#f2eee7", fontStyle: "italic" }}>"{botd.quote.slice(0,80)}{botd.quote.length > 80 ? "…" : ""}"</span>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: "#9a9a9a" }}>{botd.artist} — {botd.songTitle}</span>
            </span>
          ))}
        </div>
        <style>{`@keyframes obs-ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
      </div>
    </div>
  );
}
