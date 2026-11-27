import { Link } from "react-router";
import { usePoeticPictionGalleryData } from "../../lib/poetic-piction/presentation/usePoeticPictionGalleryData";
import { HallEmpty } from "./HallPieces";

/** The Hall's Poetic Piction wing: the playable visual exhibitions, opened in the Poetic Piction theater. */
export function HallPiction() {
  const { entries } = usePoeticPictionGalleryData();
  const playable = entries.filter((e) => e.status === "published");
  return (
    <div className="hall-wrap">
      <section className="hall-section" style={{ paddingBottom: 30 }}>
        <div className="hall-inscription">Interactive visual exhibitions</div>
        <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 62px)", margin: "12px 0 14px" }}>Poetic Piction</h1>
        <p className="hall-muted" style={{ maxWidth: 700, lineHeight: 1.75, margin: 0 }}>
          Song Soliloquy exists to understand the writing; Poetic Piction visualizes it. Each artwork opens in the Poetic Piction theater beside its exact, source-locked lyrics.
        </p>
      </section>
      {playable.length === 0 ? (
        <HallEmpty text="No visual exhibitions are playable yet." />
      ) : (
        <div className="hall-plaques">
          {playable.map((e) => (
            <Link key={e.id} to="/poetic-piction" className="hall-plaque" style={{ padding: 0, overflow: "hidden" }}>
              <img src={e.art.src} alt={e.art.alt} style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", display: "block" }} />
              <span style={{ padding: "0 24px 22px", display: "grid", gap: 6 }}>
                <span className="hall-inscription" style={{ fontSize: 9 }}>{e.format} · {e.mode === "mapped" ? "Mapped exhibition" : "Source lyrics"}</span>
                <span style={{ fontFamily: "var(--h-inscription)", fontSize: 22 }}>{e.metadata.song}</span>
                <span className="hall-muted" style={{ fontSize: 13 }}>{e.metadata.artist} · {e.lines.length} lines</span>
              </span>
            </Link>
          ))}
        </div>
      )}
      <p style={{ marginTop: 28 }}><Link to="/poetic-piction" className="hall-btn hall-btn-ghost">Open the Poetic Piction gallery</Link></p>
    </div>
  );
}
