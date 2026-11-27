import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { CHAMBERS } from "../../lib/hall/chambers";
import { exhibitCode, hallStats } from "../../lib/hall/registry";
import { useHall } from "../../lib/hall/useHall";
import { EMPTY_COLLECTION, ExhibitPlaque, formatDate, HallEmpty } from "./HallPieces";

function prefersReduced() {
  const m = document.documentElement.dataset.motion;
  return m === "reduced" || m === "static" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Grand Hall — the museum entrance. */
export function HallGrandHall() {
  const { records, inducted, recognized } = useHall();
  const stats = hallStats(records);
  const arches = useRef<HTMLDivElement>(null);

  // Slow architectural parallax (skipped for reduced motion).
  useEffect(() => {
    if (prefersReduced()) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => arches.current?.style.setProperty("--py", String(Math.min(window.scrollY, 900) * 0.18)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const countFor = (score: number) => (score === 96 ? recognized : inducted).filter((r) => r.chamber === score).length;
  const recent = [...inducted].sort((a, b) => (b.induction_date ?? "").localeCompare(a.induction_date ?? "")).slice(0, 3);

  return (
    <>
      <section className="hall-hero" aria-labelledby="hall-hero-title">
        <div className="hall-arches" ref={arches} aria-hidden>
          <div className="hall-spot" />
          <div className="hall-arch a3" />
          <div className="hall-arch a2" />
          <div className="hall-arch a1" />
          <div className="hall-floor" />
        </div>
        <div className="hall-hero-content hall-enter">
          <div className="presents">SONG SOLILOQUY PRESENTS</div>
          <h1 id="hall-hero-title">THE HALL OF BARS</h1>
          <div className="motto">LEGENDARY LYRICS. LYRICAL LEGENDS.</div>
          <p className="tagline">Where exceptional lyricism becomes immortal.</p>
          <div className="actions">
            <a href="#chambers" className="hall-btn hall-btn-primary" onClick={(e) => { e.preventDefault(); document.getElementById("chambers")?.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth" }); }}>
              Enter The Hall
            </a>
            <Link to="/the-hall/collection" className="hall-btn hall-btn-ghost">
              Explore the Collection
            </Link>
          </div>
          <div className="discover">
            <Link to="/the-hall/echelon" className="hall-link">
              Discover the Standard
            </Link>
          </div>
        </div>
      </section>

      <section className="hall-quote" aria-label="Inscription">
        <div className="hall-inscription" style={{ marginBottom: 18 }}>Engraved above the entrance</div>
        <blockquote>“Some bars are heard. Some bars are remembered. A rare few deserve to be enshrined.”</blockquote>
      </section>

      <div className="hall-wrap">
        <section aria-label="Museum statistics">
          <div className="hall-stats">
            <Stat k="Inducted bars" v={stats.inducted} />
            <Stat k="Honored lyricists" v={stats.lyricists} />
            <Stat k="Highest inducted score" v={stats.highest ?? "—"} />
            <Stat k="Most recent induction" v={stats.latest ? exhibitCode(stats.latest) : "—"} s={stats.latest ? `${stats.latest.artist} · ${formatDate(stats.latest.induction_date)}` : "None yet"} />
            <Stat k="97 · Distinction" v={stats.byScore[97]} />
            <Stat k="98 · Inner Sanctum" v={stats.byScore[98]} />
            <Stat k="99 · Pinnacle" v={stats.byScore[99]} />
            <Stat k="100 · Monument" v={stats.byScore[100]} />
          </div>
          <p className="hall-muted" style={{ fontSize: 12, marginTop: 10 }}>Counted live from curator-approved records. Candidates are not counted.</p>
        </section>

        <section id="chambers" className="hall-section" style={{ scrollMarginTop: 130 }} aria-labelledby="chambers-title">
          <div className="hall-section-head">
            <div>
              <div className="hall-inscription">The five chambers</div>
              <h2 id="chambers-title">An ascent through the standard</h2>
            </div>
            <p className="hall-muted" style={{ maxWidth: 440, fontSize: 14, lineHeight: 1.7, margin: 0 }}>
              Each chamber holds writing at one score. The Threshold recognizes 96; permanent induction begins at 97.
            </p>
          </div>
          <div className="hall-chambers">
            {CHAMBERS.map((c) => (
              <Link key={c.score} to={`/the-hall/chambers/${c.slug}`} className="hall-chamber-card" data-score={c.score}>
                <span className="score">{c.score}</span>
                <span className="txt">
                  <span className="name" style={{ display: "block" }}>{c.name}</span>
                  <span className="rec" style={{ display: "block" }}>{c.recognition}</span>
                  {!c.permanent && <span className="badge96" style={{ display: "block" }}>Recognition · not induction</span>}
                  <span className="count" style={{ display: "block" }}>
                    {countFor(c.score)} verified exhibit{countFor(c.score) === 1 ? "" : "s"}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="hall-section" aria-labelledby="recent-title">
          <div className="hall-section-head">
            <div>
              <div className="hall-inscription">Newly inducted</div>
              <h2 id="recent-title">Recent additions to the collection</h2>
            </div>
            <Link to="/the-hall/collection" className="hall-link">View the full collection</Link>
          </div>
          {recent.length ? (
            <div className="hall-plaques">{recent.map((r) => <ExhibitPlaque key={r.exhibit_id} record={r} />)}</div>
          ) : (
            <HallEmpty text={EMPTY_COLLECTION} />
          )}
        </section>
      </div>
    </>
  );
}

function Stat({ k, v, s }: { k: string; v: string | number; s?: string }) {
  return (
    <div className="hall-stat">
      <div className="v">{v}</div>
      <div className="k">{k}</div>
      {s ? <div className="s">{s}</div> : null}
    </div>
  );
}
