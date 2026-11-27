/**
 * /song/:slug/live
 * Per-song Live Studio companion — resolves the song through the SAME
 * resolveSongAnalysis() used by SongDetail so uploaded and demo songs both work.
 */
import { useParams, Link } from "react-router";
import { resolveSongAnalysis, getResolverDebugInfo } from "../../lib/songResolver";
import { LiveStudioPage } from "./LiveStudioPage";
import { LC } from "../live/LiveTheme";
import type { StoredSong } from "../../lib/songTypes";

// ── Song Not Found (with resolver debug) ─────────────────────────────────────

function SongNotFoundDebug({ slug }: { slug: string }) {
  const info = getResolverDebugInfo(slug);
  const S = {
    wrap: { marginTop: 24, background: "#050d1a", border: "1px solid rgba(100,130,200,0.25)", borderRadius: 12, padding: "20px 24px", fontFamily: "monospace", fontSize: 11, color: "#6a80aa", lineHeight: 1.8 },
    label: { color: "#7a90be" },
    head:  { color: "#d4927a", fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase" as const, marginBottom: 14 },
    card:  { background: "rgba(100,130,200,0.06)", borderRadius: 6, padding: "8px 12px", marginTop: 8, wordBreak: "break-all" as const },
  };
  return (
    <div style={{ padding: "40px 28px", maxWidth: 700 }}>
      <Link to="/live-studio" style={{ fontFamily: LC.mono, fontSize: 10, color: LC.rose, textDecoration: "none", letterSpacing: "0.15em", textTransform: "uppercase" as const }}>
        ← Live Studio
      </Link>
      <h1 style={{ fontFamily: LC.serif, fontSize: 24, color: LC.text, marginTop: 16, marginBottom: 8 }}>Song Not Found</h1>
      <p style={{ fontFamily: "system-ui", fontSize: 13, color: LC.muted, marginBottom: 0 }}>
        No analysis found for <code style={{ color: LC.chrome }}>{slug}</code>.
        Upload the song breakdown or check the slug.
      </p>
      {/* Resolver debug panel — same as SongDetail */}
      <div style={S.wrap}>
        <div style={S.head}>Resolver Debug</div>
        <div><span style={S.label}>requestedLocator: </span>{info.requestedLocator}</div>
        <div><span style={S.label}>uploadedCount: </span>{info.uploadedCount}</div>
        <div><span style={S.label}>totalCount: </span>{info.totalCount}</div>
        <details open style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", color: "#8a9fc4" }}>knownSongs ({info.knownSongs.length})</summary>
          {info.knownSongs.map((s) => (
            <div key={s.id} style={S.card}>
              <div><span style={S.label}>id: </span>{s.id}</div>
              <div><span style={S.label}>title: </span>{s.title} — {s.artist}</div>
              <div><span style={S.label}>locators: </span>[{s.locators.join(", ")}]</div>
            </div>
          ))}
        </details>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

/** /song/:id/live — the Live Studio control room with this song preselected. */
export function SongLivePage() {
  const { id: slug = "" } = useParams();
  const song = resolveSongAnalysis(slug) as StoredSong | undefined;
  if (!song) return <SongNotFoundDebug slug={slug} />;
  return <LiveStudioPage initialSong={song.canonicalSlug || song.id} />;
}
