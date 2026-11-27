// Overlay visual constants — noir gold palette matching the main app.
export const OV = {
  bg:      "rgba(5, 5, 5, 0.92)",
  bgLight: "rgba(16, 16, 16, 0.88)",
  gold:    "#c9a44c",
  goldBr:  "#d6b35a",
  parchment: "#d8c7a1",
  offwhite:  "#f2eee7",
  smoke:   "#9a9a9a",
  blood:   "#7a1f1f",
  border:  "rgba(201, 164, 76, 0.35)",
  mono:    "'IBM Plex Mono', monospace",
  serif:   "'Playfair Display', 'Georgia', serif",
  sans:    "'Inter', system-ui, sans-serif",
} as const;

export const overlayCard: React.CSSProperties = {
  background: OV.bg,
  border: `1px solid ${OV.border}`,
  borderLeft: `3px solid ${OV.gold}`,
  borderRadius: "0 8px 8px 0",
  padding: "20px 28px",
  backdropFilter: "blur(16px)",
  maxWidth: 820,
};

export const overlayEyebrow: React.CSSProperties = {
  fontFamily: OV.mono, fontSize: 10, letterSpacing: "0.22em",
  textTransform: "uppercase" as const, color: OV.gold,
  marginBottom: 8,
};

export const overlayTitle: React.CSSProperties = {
  fontFamily: OV.serif, fontWeight: 400, color: OV.offwhite,
  lineHeight: 1.2,
};

export const overlayBody: React.CSSProperties = {
  fontFamily: OV.sans, fontSize: 14, color: OV.parchment, lineHeight: 1.7,
  marginTop: 8,
};
