import { useState } from "react";
import { Link } from "react-router";
import { CHAMBERS, INDUCTION_MINIMUM, RUBRIC, RUBRIC_VERSION, type ChamberScore } from "../../lib/hall/chambers";

/** The Lyrical Echelon — scoring rubric, ascent 96→100, and the induction process. */
export function HallEchelon() {
  const [step, setStep] = useState<ChamberScore>(97);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const chamber = CHAMBERS.find((c) => c.score === step)!;
  const total = RUBRIC.reduce((n, r) => n + r.max, 0);

  return (
    <div className="hall-wrap">
      <section className="hall-section" style={{ paddingBottom: 30 }}>
        <div className="hall-inscription">Scoring methodology · admission standards</div>
        <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 62px)", margin: "12px 0 14px" }}>The Lyrical Echelon</h1>
        <p className="hall-muted" style={{ maxWidth: 720, lineHeight: 1.75, margin: 0 }}>
          Scores are Song Soliloquy's editorial evaluation, not objective or universal measurements. A bar need not contain a double or triple entendre: philosophical depth, emotional precision, technical brilliance and exceptional storytelling can each distinguish writing.
        </p>
      </section>

      <section className="hall-section" aria-labelledby="ascent-title" style={{ paddingTop: 20 }}>
        <div className="hall-section-head"><div><div className="hall-inscription">The ascent</div><h2 id="ascent-title">From 96 to 100</h2></div></div>
        <div className="hall-ascent">
          <div className="hall-steps" role="group" aria-label="Select a score">
            {CHAMBERS.map((c) => (
              <button key={c.score} type="button" className="hall-step" aria-pressed={step === c.score} onClick={() => setStep(c.score)}>
                <span className="n">{c.score}</span>
                <span style={{ fontSize: 11 }}>{c.calibration.title}</span>
              </button>
            ))}
          </div>
          <div className="hall-panel" aria-live="polite" style={{ padding: "34px 32px" }}>
            <div className="hall-inscription">{chamber.permanent ? (step === INDUCTION_MINIMUM ? "Admission standard" : "Permanent collection") : "Recognition only"}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, margin: "12px 0" }}>
              <span style={{ fontFamily: "var(--h-inscription)", fontSize: 72, lineHeight: 1, color: "var(--h-champagne)" }}>{step}</span>
              <span style={{ fontFamily: "var(--h-inscription)", fontSize: 22, letterSpacing: ".08em" }}>{chamber.calibration.title}</span>
            </div>
            <p style={{ fontFamily: "var(--h-lyric)", fontSize: 24, lineHeight: 1.45, color: "var(--h-ivory)" }}>{chamber.calibration.body}</p>
            <p style={{ marginTop: 14 }}>
              Chamber: <Link className="hall-link" to={`/the-hall/chambers/${chamber.slug}`}>{chamber.name}</Link>
            </p>
            {step >= 99 && <p className="hall-muted" style={{ marginTop: 12, fontSize: 14 }}>Scores of 99 and 100 require an additional independent review and a documented comparative justification.</p>}
            {step === 96 && <p className="hall-muted" style={{ marginTop: 12, fontSize: 14 }}>96 is recognized in The Threshold but does not constitute permanent induction. The proposed minimum for induction is {INDUCTION_MINIMUM}.</p>}
          </div>
        </div>
      </section>

      <section className="hall-section" aria-labelledby="rubric-title">
        <div className="hall-section-head"><div><div className="hall-inscription">Proposed rubric · {RUBRIC_VERSION}</div><h2 id="rubric-title">One hundred points</h2></div></div>
        <table className="hall-rubric">
          <thead><tr><th>Evaluation criterion</th><th style={{ width: "34%" }}>Weight</th><th style={{ textAlign: "right" }}>Maximum</th></tr></thead>
          <tbody>
            {RUBRIC.map((r, i) => (
              <tr key={r.criterion} aria-expanded={openRow === i}>
                <td>
                  <button type="button" aria-expanded={openRow === i} onClick={() => setOpenRow(openRow === i ? null : i)}>
                    <span style={{ color: "var(--h-ivory)" }}>{r.criterion}</span>
                    {openRow === i && <span className="hall-muted" style={{ display: "block", fontSize: 13, marginTop: 6 }}>{r.detail}</span>}
                  </button>
                </td>
                <td><div className="hall-bar" aria-hidden><i style={{ width: `${(r.max / 20) * 100}%` }} /></div></td>
                <td style={{ textAlign: "right", fontFamily: "var(--h-inscription)", color: "var(--h-champagne)", fontSize: 18 }}>{r.max}</td>
              </tr>
            ))}
            <tr><td style={{ fontFamily: "var(--h-inscription)", letterSpacing: ".1em" }}>Total</td><td /><td style={{ textAlign: "right", fontFamily: "var(--h-inscription)", color: "var(--h-champagne)", fontSize: 22 }}>{total}</td></tr>
          </tbody>
        </table>
        <p className="hall-muted" style={{ fontSize: 12, marginTop: 10 }}>Select a criterion to read what it rewards.</p>
      </section>

      <section className="hall-section" aria-labelledby="process-title">
        <div className="hall-section-head"><div><div className="hall-inscription">Curatorial induction process</div><h2 id="process-title">A score creates a candidate, not an inductee</h2></div></div>
        <ol className="hall-timeline">
          {[
            "Import a completed Song Soliloquy analysis.",
            "Validate the source and score.",
            "Determine score eligibility.",
            "Enter the candidate into the curatorial review queue.",
            "Review lyric accuracy and analytical evidence.",
            "Review the justification for the score.",
            "Approve or withhold induction.",
            "Assign the exhibit to its chamber.",
            "Publish the permanent exhibition.",
            "Record the induction in The Lyricism Legacy.",
          ].map((t, i) => (
            <li key={i}><span className="hall-inscription" style={{ fontSize: 10 }}>Step {i + 1}</span><div style={{ marginTop: 4 }}>{t}</div></li>
          ))}
        </ol>
        <p className="hall-muted" style={{ marginTop: 26, fontSize: 14, lineHeight: 1.7, maxWidth: 720 }}>
          Audience voting never changes scores or induction status. Editorial approval and audience engagement are kept separate.
        </p>
      </section>
    </div>
  );
}
