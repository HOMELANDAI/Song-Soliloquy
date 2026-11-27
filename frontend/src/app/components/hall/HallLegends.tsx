import { Link, useParams } from "react-router";
import { CHAMBERS } from "../../lib/hall/chambers";
import { artistSlug } from "../../lib/hall/registry";
import type { HallRecord } from "../../lib/hall/types";
import { useHall } from "../../lib/hall/useHall";
import { EMPTY_COLLECTION, ExhibitPlaque, formatDate, HallEmpty } from "./HallPieces";

interface Legend {
  slug: string;
  artist: string;
  exhibits: HallRecord[];
  highest: number;
  first: string | null;
  latest: string | null;
}

function legendsFrom(inducted: HallRecord[]): Legend[] {
  const map = new Map<string, HallRecord[]>();
  for (const r of inducted) {
    const k = artistSlug(r.artist);
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.entries()]
    .map(([slug, exhibits]) => {
      const dates = exhibits.map((e) => e.induction_date).filter((d): d is string => !!d).sort();
      return { slug, artist: exhibits[0].artist, exhibits, highest: Math.max(...exhibits.map((e) => e.approved_score ?? 0)), first: dates[0] ?? null, latest: dates[dates.length - 1] ?? null };
    })
    .sort((a, b) => a.artist.localeCompare(b.artist));
}

const NOTE = "An artist appears here because writing of theirs earned induction. This is not an assessment of a whole career or a ranking of rappers, and popularity, sales and celebrity play no part.";

/** Lyrical Legends — directory and individual profiles. */
export function HallLegends() {
  const { artist } = useParams();
  const { inducted } = useHall();
  const legends = legendsFrom(inducted);
  const profile = artist ? legends.find((l) => l.slug === artist) : undefined;

  if (artist) {
    if (!profile) {
      return (
        <div className="hall-wrap hall-section">
          <HallEmpty text="No inducted writing is recorded for this artist.">
            <Link className="hall-link" to="/the-hall/legends">All Lyrical Legends</Link>
          </HallEmpty>
        </div>
      );
    }
    const songs = [...new Set(profile.exhibits.map((e) => e.song))];
    return (
      <div className="hall-wrap">
        <nav className="hall-chamber-nav" style={{ borderTop: 0 }}><Link className="hall-link" to="/the-hall/legends">← All Lyrical Legends</Link></nav>
        <section style={{ display: "grid", gridTemplateColumns: "minmax(0, 220px) 1fr", gap: 36, alignItems: "center" }} className="hall-legend-head">
          <div aria-hidden style={{ aspectRatio: "3 / 4", border: "1px solid var(--h-line)", display: "grid", placeItems: "center", background: "radial-gradient(ellipse at 50% 20%, #c5a66e22, #080c12 70%)", borderRadius: "110px 110px 0 0", fontFamily: "var(--h-inscription)", fontSize: 64, color: "var(--h-champagne)" }}>
            {profile.artist.replace(/[^A-Za-z0-9]/g, "").slice(0, 1)}
          </div>
          <div>
            <div className="hall-inscription">Lyrical Legend</div>
            <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 60px)", margin: "10px 0 16px" }}>{profile.artist}</h1>
            <div className="hall-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              <div className="hall-stat"><div className="v">{profile.exhibits.length}</div><div className="k">Inducted bars</div></div>
              <div className="hall-stat"><div className="v">{profile.highest}</div><div className="k">Highest verified score</div></div>
              <div className="hall-stat"><div className="v" style={{ fontSize: 18 }}>{formatDate(profile.first)}</div><div className="k">First induction</div></div>
              <div className="hall-stat"><div className="v" style={{ fontSize: 18 }}>{formatDate(profile.latest)}</div><div className="k">Most recent induction</div></div>
            </div>
            <p className="hall-muted" style={{ fontSize: 13, lineHeight: 1.7, marginTop: 14 }}>{NOTE}</p>
          </div>
        </section>
        <section className="hall-section" aria-label="Chamber distribution" style={{ paddingBottom: 20 }}>
          <div className="hall-inscription" style={{ marginBottom: 14 }}>Chamber distribution</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
            {CHAMBERS.filter((c) => c.permanent).map((c) => {
              const n = profile.exhibits.filter((e) => e.chamber === c.score).length;
              return (
                <Link key={c.score} to={`/the-hall/chambers/${c.slug}`} className="hall-panel" style={{ textDecoration: "none", opacity: n ? 1 : 0.5 }}>
                  <div style={{ fontFamily: "var(--h-inscription)", fontSize: 26, color: "var(--h-champagne)" }}>{n}</div>
                  <div className="hall-muted" style={{ fontSize: 11 }}>{c.score} · {c.name}</div>
                </Link>
              );
            })}
          </div>
          <div className="hall-inscription" style={{ margin: "28px 0 10px" }}>Inducted songs</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
            {songs.map((s) => {
              const ex = profile.exhibits.find((e) => e.song === s)!;
              return <li key={s}><Link to={`/song/${ex.canonical_song_slug}`} className="hall-link" style={{ fontSize: 12 }}>{s} — analysis</Link></li>;
            })}
          </ul>
        </section>
        <section className="hall-section" style={{ paddingTop: 10 }} aria-label="Exhibitions">
          <div className="hall-plaques">{profile.exhibits.map((r) => <ExhibitPlaque key={r.exhibit_id} record={r} />)}</div>
        </section>
      </div>
    );
  }

  return (
    <div className="hall-wrap">
      <section className="hall-section" style={{ paddingBottom: 30 }}>
        <div className="hall-inscription">Honored lyricists</div>
        <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 62px)", margin: "12px 0 14px" }}>Lyrical Legends</h1>
        <p className="hall-muted" style={{ maxWidth: 700, lineHeight: 1.75, margin: 0 }}>{NOTE}</p>
      </section>
      {legends.length === 0 ? (
        <HallEmpty text={EMPTY_COLLECTION} />
      ) : (
        <div className="hall-plaques">
          {legends.map((l) => (
            <Link key={l.slug} to={`/the-hall/legends/${l.slug}`} className="hall-plaque">
              <span className="hall-inscription" style={{ fontSize: 9 }}>Lyrical Legend</span>
              <span className="lyric" style={{ fontFamily: "var(--h-inscription)", fontSize: 26 }}>{l.artist}</span>
              <span className="meta"><span>{l.exhibits.length} inducted bar{l.exhibits.length === 1 ? "" : "s"} · first {formatDate(l.first)}</span></span>
              <span className="foot"><span className="code">HIGHEST</span><span className="score">{l.highest}</span></span>
            </Link>
          ))}
        </div>
      )}
      <div style={{ height: 50 }} />
    </div>
  );
}
