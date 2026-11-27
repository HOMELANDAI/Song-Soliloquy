// Midnight Matte / Rose Chrome palette — used across all Live Studio components.
// Kept as plain constants so no Tailwind classes are needed (avoids JIT misses
// for rarely-used components that load lazily).

export const LC = {
  bg:        "#060c1a",
  card:      "#0c1428",
  cardHi:    "#111d36",
  border:    "rgba(180, 200, 235, 0.16)",
  borderHi:  "rgba(180, 200, 235, 0.35)",
  chrome:    "rgba(200, 215, 245, 0.55)",
  rose:      "#d4927a",
  roseDim:   "#a36a56",
  roseGlow:  "rgba(212, 146, 122, 0.18)",
  live:      "#e05050",
  liveDim:   "#7a1f1f",
  liveGlow:  "rgba(224, 80, 80, 0.22)",
  rec:       "#e06050",
  text:      "#dde2ef",
  muted:     "#7a86a8",
  dim:       "#3a4460",
  green:     "#5db87a",
  mono:      "monospace",
  serif:     "'Georgia', serif",
} as const;

export const card = (extra?: string): React.CSSProperties => ({
  background: LC.card,
  border: `1px solid ${LC.border}`,
  borderRadius: 12,
  padding: "20px 24px",
  ...(extra ? {} : {}),
});

export const label = (): React.CSSProperties => ({
  fontFamily: LC.mono, fontSize: 10, letterSpacing: "0.18em",
  textTransform: "uppercase", color: LC.rose, marginBottom: 6, display: "block",
});

export const btn = (variant: "rose" | "chrome" | "danger" | "ghost" = "chrome"): React.CSSProperties => {
  const map = {
    rose:   { border: `1px solid ${LC.rose}`,   background: LC.roseGlow, color: LC.rose },
    chrome: { border: `1px solid ${LC.border}`, background: "rgba(180,200,235,0.05)", color: LC.chrome },
    danger: { border: `1px solid ${LC.live}`,   background: LC.liveGlow, color: LC.live },
    ghost:  { border: "1px solid transparent",  background: "transparent", color: LC.muted },
  };
  return { ...map[variant], padding: "8px 18px", borderRadius: 7, fontFamily: LC.mono, fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer", transition: "opacity 0.15s" };
};
