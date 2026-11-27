import { Link } from "react-router";
import { CHAMBERS, INDUCTION_MINIMUM, RUBRIC_VERSION } from "../../lib/hall/chambers";
import { exhibitCode } from "../../lib/hall/registry";
import { useHall } from "../../lib/hall/useHall";
import { EMPTY_COLLECTION, ExhibitPlaque, formatDate, HallEmpty } from "./HallPieces";

/** The Lyricism Legacy — chronology derived only from recorded inductions. */
export function HallLegacy() {
  const { inducted } = useHall();
  const ordered = [...inducted].sort((a, b) => (a.induction_date ?? "").localeCompare(b.induction_date ?? "") || (a.exhibit_number ?? 0) - (b.exhibit_number ?? 0));
  // The Founding Collection: the first officially approved induction class (earliest induction date).
  const foundingDate = ordered[0]?.induction_date ?? null;
  const founding = ordered.filter((r) => r.induction_date === foundingDate);
  const years = [...new Set(ordered.map((r) => (r.induction_date ?? "").slice(0, 4)).filter(Boolean))].sort().reverse();
  const firsts = CHAMBERS.filter((c) => c.permanent).map((c) => ({ c, r: ordered.find((r) => r.chamber === c.score) }));
  const decisions = ordered
    .flatMap((r) => r.review_history.filter((e) => e.action === "status" && e.to === "inducted").map((e) => ({ r, e })))
    .sort((a, b) => b.e.at.localeCompare(a.e.at));

  return (
    <div className="hall-wrap">
      <section className="hall-section" style={{ paddingBottom: 30 }}>
        <div className="hall-inscription">Induction history · preservation</div>
        <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 62px)", margin: "12px 0 14px" }}>The Lyricism Legacy</h1>
        <p className="hall-muted" style={{ maxWidth: 700, lineHeight: 1.75, margin: 0 }}>The institution's record, built only from curator-approved inductions. Nothing here is backdated or invented.</p>
      </section>

      {ordered.length === 0 ? (
        <HallEmpty text={EMPTY_COLLECTION} />
      ) : (
        <>
          <section className="hall-section" style={{ paddingTop: 10 }} aria-labelledby="founding">
            <div className="hall-section-head"><div><div className="hall-inscription">Inducted {formatDate(foundingDate)}</div><h2 id="founding">The Founding Collection</h2></div></div>
            <div className="hall-plaques">{founding.map((r) => <ExhibitPlaque key={r.exhibit_id} record={r} />)}</div>
          </section>

          <section className="hall-section" aria-labelledby="classes">
            <div className="hall-section-head"><div><div className="hall-inscription">By year</div><h2 id="classes">Induction classes</h2></div></div>
            {years.map((y) => {
              const cls = ordered.filter((r) => r.induction_date?.startsWith(y));
              return (
                <details key={y} className="hall-panel" style={{ marginBottom: 12 }} open={y === years[0]}>
                  <summary style={{ cursor: "pointer", fontFamily: "var(--h-inscription)", letterSpacing: ".14em" }}>Class of {y} · {cls.length} exhibit{cls.length === 1 ? "" : "s"}</summary>
                  <ul style={{ margin: "14px 0 0", paddingLeft: 18, display: "grid", gap: 6 }}>
                    {cls.map((r) => <li key={r.exhibit_id}><Link className="hall-link" style={{ fontSize: 11 }} to={`/the-hall/exhibits/${r.exhibit_id}`}>{exhibitCode(r)}</Link> <span className="hall-muted" style={{ fontSize: 13 }}>{r.artist} — {r.song} · {r.approved_score}</span></li>)}
                  </ul>
                </details>
              );
            })}
          </section>

          <section className="hall-section" aria-labelledby="chron">
            <div className="hall-section-head"><div><div className="hall-inscription">Chronology</div><h2 id="chron">Induction chronology</h2></div></div>
            <ol className="hall-timeline">
              {[...ordered].reverse().map((r) => (
                <li key={r.exhibit_id}>
                  <span className="hall-inscription" style={{ fontSize: 10 }}>{formatDate(r.induction_date)}</span>
                  <div style={{ marginTop: 4 }}><Link className="hall-link" style={{ fontSize: 11 }} to={`/the-hall/exhibits/${r.exhibit_id}`}>{exhibitCode(r)}</Link> <span>{r.artist} — “{r.song}” · {r.approved_score}</span></div>
                </li>
              ))}
            </ol>
          </section>

          <section className="hall-section" aria-labelledby="firsts">
            <div className="hall-section-head"><div><div className="hall-inscription">Milestones</div><h2 id="firsts">First verified entries into each chamber</h2></div></div>
            <div className="hall-plaques" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {firsts.map(({ c, r }) => (
                <div key={c.score} className="hall-panel">
                  <div className="hall-inscription" style={{ fontSize: 10 }}>{c.score} · {c.name}</div>
                  {r ? <p style={{ marginTop: 8 }}><Link className="hall-link" style={{ fontSize: 11 }} to={`/the-hall/exhibits/${r.exhibit_id}`}>{exhibitCode(r)}</Link><br />{r.artist} · {formatDate(r.induction_date)}</p> : <p className="hall-muted" style={{ marginTop: 8, fontSize: 13 }}>Not yet entered.</p>}
                </div>
              ))}
            </div>
          </section>

          <section className="hall-section" aria-labelledby="decisions">
            <div className="hall-section-head"><div><div className="hall-inscription">Curatorial decisions</div><h2 id="decisions">Decision history</h2></div></div>
            <ol className="hall-timeline">
              {decisions.map(({ r, e }) => (
                <li key={e.id}><span className="hall-inscription" style={{ fontSize: 10 }}>{formatDate(e.at)}</span><div style={{ marginTop: 4 }}>Induction approved for {exhibitCode(r)} ({r.artist} — “{r.song}”).</div></li>
              ))}
            </ol>
          </section>
        </>
      )}

      <section className="hall-section" aria-labelledby="standards">
        <div className="hall-section-head"><div><div className="hall-inscription">Admission standards</div><h2 id="standards">Changes to the standard</h2></div></div>
        <div className="hall-panel">
          <p><strong style={{ color: "var(--h-champagne)", fontWeight: 500 }}>{RUBRIC_VERSION} (current)</strong> · the proposed 100-point rubric, with permanent induction from {INDUCTION_MINIMUM} and Threshold recognition at 96. No changes have been recorded.</p>
          <Link className="hall-link" to="/the-hall/echelon" style={{ display: "inline-block", marginTop: 12 }}>View admission standards</Link>
        </div>
      </section>
    </div>
  );
}
