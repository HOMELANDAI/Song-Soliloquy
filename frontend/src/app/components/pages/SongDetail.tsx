import { useState, useEffect, type ComponentType } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router";
import { resolveSongAnalysis, getResolverDebugInfo } from "../../lib/songResolver";
import { getSongDetailHref } from "../../lib/songLinks";
import { clearUploadedSongCache } from "../../lib/uploadedSongStore";
import type { StoredSong } from "../../lib/songTypes";

// ── Loading skeleton ──────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-8">
      <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)_300px]">
        <div className="hidden w-52 space-y-2 lg:block">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-7 animate-pulse rounded-md bg-white/[0.03]" />
          ))}
        </div>
        <div className="space-y-6">
          <div className="h-56 animate-pulse rounded-2xl border border-gold/10 bg-card/40" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-white/5 bg-white/[0.02]" />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Resolver debug panel ──────────────────────────────────────────────────────

function ResolverDebug({ slug }: { slug: string }) {
  const info = getResolverDebugInfo(slug);
  const clearCache = () => {
    clearUploadedSongCache();
    window.location.href = "/upload";
  };
  const S = {
    wrap: { marginTop: 32, background: "#050d1a", border: "1px solid rgba(100,130,200,0.25)", borderRadius: 12, padding: "20px 24px", fontFamily: "monospace", fontSize: 11, color: "#6a80aa", lineHeight: 1.8 },
    label: { color: "#7a90be" },
    head:  { color: "#d4927a", fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase" as const, marginBottom: 14 },
    ok:    { color: "#5db87a" },
    warn:  { color: "#d47a7a" },
    card:  { background: "rgba(100,130,200,0.06)", borderRadius: 6, padding: "8px 12px", marginTop: 8, wordBreak: "break-all" as const },
  };
  return (
    <div style={S.wrap}>
      <div style={S.head}>Resolver Debug</div>
      <button
        onClick={clearCache}
        style={{
          marginBottom: 14, padding: "6px 14px",
          border: "1px solid #7a1f1f", borderRadius: 6,
          background: "rgba(122,31,31,0.2)", color: "#e59a9a",
          fontFamily: "monospace", fontSize: 10, letterSpacing: "0.1em",
          textTransform: "uppercase" as const, cursor: "pointer",
        }}
      >
        Clear Uploaded Preview Cache
      </button>
      <div><span style={S.label}>requestedLocator: </span>{info.requestedLocator}</div>
      <div><span style={S.label}>normalizedTarget: </span>{info.normalizedTarget}</div>
      <div><span style={S.label}>uploadedCount: </span>
        <span style={info.uploadedCount > 0 ? S.ok : S.warn}>{info.uploadedCount}</span>
      </div>
      <div><span style={S.label}>totalCount: </span>{info.totalCount}</div>
      <details open style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer", color: "#8a9fc4", marginBottom: 6 }}>
          knownSongs ({info.knownSongs.length})
        </summary>
        {info.knownSongs.map((s) => (
          <div key={s.id} style={S.card}>
            <div><span style={S.label}>id: </span>{s.id}</div>
            <div><span style={S.label}>title: </span>{s.title} — {s.artist}</div>
            <div><span style={S.label}>canonicalSlug: </span>{s.canonicalSlug}</div>
            <div><span style={S.label}>importSlug: </span>{s.importSlug}</div>
            <div><span style={S.label}>locators: </span>[{s.locators.join(", ")}]</div>
          </div>
        ))}
      </details>
    </div>
  );
}

// ── Song Not Found ────────────────────────────────────────────────────────────

function SongNotFound({ slug }: { slug: string }) {
  return (
    <div style={{ minHeight: "70vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 600, width: "100%", background: "#0c1428", border: "1px solid rgba(180,195,230,0.18)", borderRadius: 16, padding: "48px 40px", boxShadow: "0 0 60px rgba(6,12,26,0.8)", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: "0.22em", textTransform: "uppercase" as const, color: "#d4927a", marginBottom: 20, opacity: 0.85 }}>
          Song Soliloquy · Not Found
        </div>
        <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden style={{ marginBottom: 20 }}>
          <circle cx="22" cy="22" r="20" stroke="#b87060" strokeWidth="1.4" opacity="0.5" />
          <path d="M15 15l14 14M29 15L15 29" stroke="#d4927a" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <h1 style={{ fontFamily: "'Georgia', serif", fontSize: 24, fontWeight: 400, color: "#dde2ef", marginBottom: 12, lineHeight: 1.3 }}>
          Song Not Found
        </h1>
        <p style={{ fontSize: 13, color: "#7a86a8", lineHeight: 1.65, marginBottom: 8 }}>
          No analysis matched <code style={{ color: "#b0b8cc", fontSize: 11 }}>{slug}</code>.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" as const, marginTop: 28 }}>
          <Link to="/library" style={{ padding: "10px 22px", border: "1px solid rgba(180,195,230,0.22)", borderRadius: 8, color: "rgba(200,210,235,0.55)", fontFamily: "monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase" as const, textDecoration: "none", background: "rgba(180,195,230,0.06)" }}>
            Return to Library
          </Link>
          <Link to="/upload" style={{ padding: "10px 22px", border: "1px solid #d4927a", borderRadius: 8, color: "#d4927a", fontFamily: "monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase" as const, textDecoration: "none", background: "rgba(212,146,122,0.14)" }}>
            Upload Breakdown
          </Link>
        </div>
        {/* Always-visible debug panel */}
        <ResolverDebug slug={slug} />
      </div>
    </div>
  );
}

// ── Route component ───────────────────────────────────────────────────────────

type ContentCtor = ComponentType<{ song: StoredSong }>;

export function SongDetail() {
  const { id: rawSlug = "" } = useParams();
  const navigate = useNavigate();

  const [Content, setContent] = useState<ContentCtor | null>(null);
  const [contentError, setContentError] = useState(false);
  // null = still resolving, StoredSong = found, false = definitively not found
  const [resolved, setResolved] = useState<StoredSong | false | null>(null);
  const { hash } = useLocation();

  // Deep links like /song/:id#hottest — scroll once the content has rendered.
  useEffect(() => {
    if (!hash || !Content || !resolved) return;
    const t = window.setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => window.clearTimeout(t);
  }, [hash, Content, resolved]);

  // Load SongDetailContent module (once per mount)
  useEffect(() => {
    let cancelled = false;
    import("../song/SongDetailContent")
      .then((m) => { if (!cancelled) setContent(() => m.SongDetailContent as ContentCtor); })
      .catch(() => { if (!cancelled) setContentError(true); });
    return () => { cancelled = true; };
  }, []);

  // Resolve slug on every navigation using the unified resolver
  useEffect(() => {
    if (!rawSlug) { setResolved(false); return; }

    const song = resolveSongAnalysis(rawSlug);
    if (song) {
      setResolved(song);
      // Redirect alias/fuzzy URLs to the canonical href
      const canonical = getSongDetailHref(song);
      if (canonical !== `/song/${rawSlug}`) {
        navigate(canonical + window.location.hash, { replace: true });
      }
    } else {
      setResolved(false);
    }
  }, [rawSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!rawSlug)            return <SongNotFound slug="(no slug)" />;
  if (contentError)        return <SongNotFound slug={rawSlug} />;
  if (resolved === null || !Content) return <DetailSkeleton />;
  if (resolved === false)  return <SongNotFound slug={rawSlug} />;
  // key=canonicalSlug forces a full remount when navigating between songs,
  // preventing stale lyrics/bars from one song appearing on another.
  return <Content key={resolved.canonicalSlug || resolved.id} song={resolved} />;
}

export default SongDetail;
