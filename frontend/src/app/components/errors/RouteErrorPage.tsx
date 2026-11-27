import { useRouteError, useNavigate, isRouteErrorResponse } from "react-router";

// Midnight Matte / Rose Chrome error page.
// Intentionally uses inline styles so it renders even if Tailwind CSS hasn't
// loaded (e.g. the error occurred before the stylesheet was injected).

const C = {
  bg:     "#060c1a",
  card:   "#0c1428",
  border: "rgba(180, 195, 230, 0.22)",
  chrome: "rgba(200, 210, 235, 0.55)",
  rose:   "#d4927a",
  roseMid:"#b87060",
  text:   "#dde2ef",
  muted:  "#7a86a8",
  btnBg:  "rgba(180, 195, 230, 0.07)",
  btnHoverBg: "rgba(212, 146, 122, 0.15)",
} as const;

function ErrorIcon() {
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden>
      <circle cx="26" cy="26" r="24" stroke={C.roseMid} strokeWidth="1.5" opacity="0.6" />
      <path d="M26 15v14" stroke={C.rose} strokeWidth="2" strokeLinecap="round" />
      <circle cx="26" cy="35" r="1.8" fill={C.rose} />
    </svg>
  );
}

export function RouteErrorPage() {
  const error = useRouteError();
  const navigate = useNavigate();

  let title = "Unexpected Application Error";
  let detail = "Something went wrong loading this page.";
  let code: number | null = null;

  if (isRouteErrorResponse(error)) {
    code  = error.status;
    title = error.status === 404 ? "Page Not Found" : `Error ${error.status}`;
    detail = error.data?.message ?? error.statusText ?? detail;
  } else if (error instanceof Error) {
    // Redact internal stack traces from the headline but keep the message
    const msg = error.message ?? "";
    if (msg.toLowerCase().includes("failed to fetch") || msg.toLowerCase().includes("dynamically imported")) {
      title  = "Failed to Load Page";
      detail = "A module could not be loaded. Try refreshing — if the problem persists, return to the library.";
    } else {
      detail = msg || detail;
    }
  }

  const btn = (label: string, onClick: () => void, primary = false) => (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "10px 22px",
        border: `1px solid ${primary ? C.rose : C.border}`,
        borderRadius: 8,
        background: primary ? "rgba(212, 146, 122, 0.18)" : C.btnBg,
        color: primary ? C.rose : C.chrome,
        fontFamily: "monospace",
        fontSize: 12,
        letterSpacing: "0.12em",
        textTransform: "uppercase" as const,
        cursor: "pointer",
        transition: "background 0.2s",
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = C.btnHoverBg; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = primary ? "rgba(212, 146, 122, 0.18)" : C.btnBg; }}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: 540,
          width: "100%",
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          padding: "48px 40px",
          boxShadow: "0 0 60px rgba(6,12,26,0.9), inset 0 1px 0 rgba(200,210,235,0.08)",
        }}
      >
        {/* eyebrow */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 28 }}>
          <span style={{
            display: "inline-block", width: 20, height: 1,
            background: C.roseMid, opacity: 0.7,
          }} />
          <span style={{
            fontFamily: "monospace", fontSize: 10, letterSpacing: "0.22em",
            textTransform: "uppercase", color: C.rose, opacity: 0.85,
          }}>
            Song Soliloquy
          </span>
        </div>

        <ErrorIcon />

        <h1 style={{
          marginTop: 20, marginBottom: 10,
          fontFamily: "'Georgia', serif", fontSize: 26,
          fontWeight: 400, lineHeight: 1.2,
          color: C.text, letterSpacing: "-0.01em",
        }}>
          {title}
        </h1>

        {code && (
          <div style={{
            fontFamily: "monospace", fontSize: 11, color: C.rose,
            letterSpacing: "0.15em", marginBottom: 8, opacity: 0.75,
          }}>
            HTTP {code}
          </div>
        )}

        <p style={{
          fontSize: 14, lineHeight: 1.65,
          color: C.muted, marginBottom: 36, marginTop: 8,
        }}>
          {detail}
        </p>

        <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 10 }}>
          {btn("Refresh Page",      () => window.location.reload(), true)}
          {btn("Return to Library", () => navigate("/library"))}
          {btn("Go Home",           () => navigate("/"))}
        </div>
      </div>
    </div>
  );
}
