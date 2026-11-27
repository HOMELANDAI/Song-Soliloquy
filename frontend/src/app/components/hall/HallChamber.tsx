import { Link, Navigate, useParams } from "react-router";
import { CHAMBERS, chamberBySlugOrScore } from "../../lib/hall/chambers";
import { useHall } from "../../lib/hall/useHall";
import { EMPTY_CHAMBER, ExhibitPlaque, HallEmpty } from "./HallPieces";

/** A single score chamber with entrance/exit navigation. */
export function HallChamber() {
  const { chamber: key = "" } = useParams();
  const chamber = chamberBySlugOrScore(key);
  const { inducted, recognized } = useHall();
  if (!chamber) return <Navigate to="/the-hall" replace />;

  const exhibits = (chamber.permanent ? inducted : recognized)
    .filter((r) => r.chamber === chamber.score)
    .sort((a, b) => (a.exhibit_number ?? 0) - (b.exhibit_number ?? 0));
  const i = CHAMBERS.indexOf(chamber);
  const prev = CHAMBERS[i - 1];
  const next = CHAMBERS[i + 1];

  return (
    <>
      <section className="hall-chamber-hero" data-score={chamber.score} aria-labelledby="chamber-title">
        <div className="hall-inscription">{chamber.permanent ? "Permanent collection" : "Recognition · not permanent induction"}</div>
        <div className="num" aria-hidden>{chamber.score}</div>
        <h1 id="chamber-title">{chamber.name}</h1>
        <div className="hall-inscription" style={{ color: "var(--h-rose)" }}>
          Score {chamber.score} · {chamber.recognition}
        </div>
        <p>{chamber.description}</p>
        <p style={{ color: "var(--h-champagne)", fontSize: 13, letterSpacing: ".18em", textTransform: "uppercase" }}>
          {exhibits.length} verified exhibit{exhibits.length === 1 ? "" : "s"}
        </p>
      </section>
      <div className="hall-wrap">
        <nav className="hall-chamber-nav" aria-label="Chamber navigation">
          {prev ? <Link className="hall-link" to={`/the-hall/chambers/${prev.slug}`}>← Exit to {prev.name} ({prev.score})</Link> : <Link className="hall-link" to="/the-hall">← Return to the Grand Hall</Link>}
          <Link className="hall-link" to="/the-hall" style={{ color: "var(--h-slate)" }}>Grand Hall</Link>
          {next ? <Link className="hall-link" to={`/the-hall/chambers/${next.slug}`}>Enter {next.name} ({next.score}) →</Link> : <Link className="hall-link" to="/the-hall/collection">The full collection →</Link>}
        </nav>
        <section className="hall-section" style={{ paddingTop: 30 }} aria-label={`${chamber.name} exhibits`}>
          {exhibits.length ? <div className="hall-plaques">{exhibits.map((r) => <ExhibitPlaque key={r.exhibit_id} record={r} />)}</div> : <HallEmpty text={EMPTY_CHAMBER} />}
        </section>
      </div>
    </>
  );
}
