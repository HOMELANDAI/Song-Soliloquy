import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { chamberFor } from "../../lib/hall/chambers";
import {
  acceptSourceUpdate,
  addIndependentReview,
  allowedTransitions,
  decisionBlockers,
  exhibitCode,
  isSourceChanged,
  openRecord,
  setApprovedScore,
  setAssets,
  setInductionDate,
  setRationale,
  transition,
} from "../../lib/hall/registry";
import { artistOf, eligibilityChecks, exhibitIdFor, locateExcerpt, scoreOf, songTitleOf } from "../../lib/hall/source";
import { STATUS_LABEL, type HallRecord, type HallStatus } from "../../lib/hall/types";
import { useHall } from "../../lib/hall/useHall";
import { POETIC_PICTION_ARTWORKS, MIDSOMMAR } from "../../data/poetic-piction/gallery";
import { HallFooter } from "./HallLayout";
import { EMPTY_QUEUE, formatDate, HallEmpty } from "./HallPieces";
import "./hall.css";

const ACTION_LABEL: Record<HallStatus, string> = {
  "under-review": "Begin review",
  inducted: "Approve induction",
  recognized: "Recognize (The Threshold)",
  deferred: "Defer",
  rejected: "Reject",
  withdrawn: "Withdraw",
  eligible: "Mark eligible",
};
const ACTIVE: HallStatus[] = ["eligible", "under-review", "deferred"];

/** Curator's Ledger — restricted administration for The Hall of Bars. */
export function CuratorLedger() {
  const allowed = canAccessAdmin(getCurrentRole());
  const { qualifying, registry, records, songFor, save, curator } = useHall();
  const [tab, setTab] = useState<"queue" | "records" | "history">("queue");
  const [selected, setSelected] = useState<string | null>(null);

  const queue = useMemo(
    () => qualifying.filter((s) => {
      const r = registry[exhibitIdFor(s)];
      return !r || ACTIVE.includes(r.induction_status) || isSourceChanged(r, s);
    }),
    [qualifying, registry],
  );

  if (!allowed) {
    return (
      <div className="hall"><div className="hall-wrap hall-section"><HallEmpty text="The Curator's Ledger is restricted to curators and administrators." /></div></div>
    );
  }

  const selSong = selected ? qualifying.find((s) => exhibitIdFor(s) === selected) ?? records.map((r) => (r.exhibit_id === selected ? songFor(r) : undefined)).find(Boolean) : undefined;
  const selRecord = selected ? registry[selected] : undefined;
  const history = records.flatMap((r) => r.review_history.map((e) => ({ r, e }))).sort((a, b) => b.e.at.localeCompare(a.e.at));

  return (
    <div className="hall">
      <div className="hall-wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
        <div className="hall-section-head" style={{ marginBottom: 24 }}>
          <div>
            <div className="hall-inscription">The Hall of Bars · Administration</div>
            <h1 className="hall-title" style={{ fontSize: "clamp(30px, 4vw, 48px)", margin: "10px 0 0" }}>Curator's Ledger</h1>
          </div>
          <Link to="/the-hall" className="hall-link">Return to the Grand Hall</Link>
        </div>
        <div role="tablist" aria-label="Ledger sections" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
          {([["queue", `Review queue (${queue.length})`], ["records", `All records (${records.length})`], ["history", "Decision history"]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} type="button" className="hall-chip" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {tab === "history" ? (
          history.length ? (
            <ol className="hall-timeline">
              {history.map(({ r, e }) => (
                <li key={e.id}>
                  <span className="hall-inscription" style={{ fontSize: 10 }}>{new Date(e.at).toLocaleString()} · {e.by}</span>
                  <div style={{ marginTop: 4, fontSize: 14 }}>
                    <button type="button" className="hall-link" style={{ fontSize: 10, marginRight: 8 }} onClick={() => { setSelected(r.exhibit_id); setTab("records"); }}>{r.artist} — {r.song}</button>
                    {e.action}{e.from !== undefined || e.to ? `: ${e.from ?? ""} → ${e.to ?? ""}` : ""}
                    {e.note ? <span className="hall-muted"> · {e.note}</span> : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : <HallEmpty text="No curatorial decisions have been recorded." />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 340px) minmax(0, 1fr)", gap: 24 }} className="hall-ledger-grid">
            <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
              {tab === "queue" && !queue.length && <HallEmpty text={EMPTY_QUEUE} />}
              {(tab === "queue" ? queue.map((s) => ({ id: exhibitIdFor(s), artist: artistOf(s), song: songTitleOf(s), score: scoreOf(s), r: registry[exhibitIdFor(s)], s })) : records.map((r) => ({ id: r.exhibit_id, artist: r.artist, song: r.song, score: r.approved_score, r, s: songFor(r) }))).map((row) => (
                <button key={row.id} type="button" onClick={() => setSelected(row.id)} className="hall-panel" aria-pressed={selected === row.id} style={{ textAlign: "left", cursor: "pointer", borderColor: selected === row.id ? "var(--h-gold)" : undefined, padding: "14px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <strong style={{ fontWeight: 500 }}>{row.song}</strong>
                    <span style={{ fontFamily: "var(--h-inscription)", color: "var(--h-champagne)" }}>{row.score}</span>
                  </div>
                  <div className="hall-muted" style={{ fontSize: 12 }}>{row.artist}</div>
                  <div style={{ fontSize: 11, marginTop: 6, color: row.r ? "var(--h-gold)" : "var(--h-slate)" }}>
                    {row.r ? STATUS_LABEL[row.r.induction_status] : (row.score ?? 0) >= 97 ? "Eligible · file not opened" : "Score 96 · file not opened"}
                    {row.r && row.s && isSourceChanged(row.r, row.s) ? " · source changed" : ""}
                  </div>
                </button>
              ))}
            </div>
            <div>
              {!selected ? (
                <HallEmpty text="Select a song to inspect its analysis and record a decision." />
              ) : (
                <LedgerDetail key={selected} song={selSong} record={selRecord} all={registry} curator={curator} save={(r, msg) => { save(r); if (msg) toast.success(msg); }} />
              )}
            </div>
          </div>
        )}
      </div>
      <HallFooter />
    </div>
  );
}

function LedgerDetail({ song, record, all, curator, save }: { song: any; record?: HallRecord; all: Record<string, HallRecord>; curator: string; save: (r: HallRecord, msg?: string) => void }) {
  const checks = song ? eligibilityChecks(song) : [];
  const bar: string = song?.hottest_bar?.bar ?? record?.lyric_excerpt ?? "";
  const located = song ? locateExcerpt(song, bar) : { verified: false, lines: [], lineIndices: [] };
  const [rationale, setRationaleText] = useState(record?.curator_rationale ?? "");
  const [score, setScore] = useState(String(record?.approved_score ?? scoreOf(song) ?? ""));
  const [scoreNote, setScoreNote] = useState("");
  const [date, setDate] = useState(record?.induction_date ?? new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [review, setReview] = useState({ reviewer: "", recommendation: "approve" as "approve" | "withhold", comparativeJustification: "" });
  const changed = !!record && isSourceChanged(record, song);
  const assets = [MIDSOMMAR.id, ...POETIC_PICTION_ARTWORKS.map((a) => a.id)];

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="hall-panel">
        <div className="hall-inscription" style={{ fontSize: 10 }}>{record ? `${exhibitCode(record)} · ${STATUS_LABEL[record.induction_status]}` : "No curatorial file yet"}</div>
        <h2 className="hall-title" style={{ fontSize: 28, margin: "8px 0 4px" }}>{song ? songTitleOf(song) : record?.song}</h2>
        <div className="hall-muted">{song ? artistOf(song) : record?.artist} · original score <strong style={{ color: "var(--h-champagne)" }}>{scoreOf(song) ?? record?.original_score}</strong>{record && record.approved_score !== record.original_score ? ` · approved ${record.approved_score}` : ""} · {chamberFor(record?.approved_score ?? scoreOf(song))?.name ?? "No chamber"}</div>
        {!song && <p role="alert" style={{ marginTop: 10, color: "var(--h-rose)" }}>The source analysis is no longer in the Library.</p>}
        {changed && (
          <div role="alert" style={{ marginTop: 14, padding: 12, border: "1px solid var(--h-rose)" }}>
            <strong style={{ color: "var(--h-rose)", fontWeight: 500 }}>Source analysis changed.</strong> The approved exhibition has not been modified.
            <div className="hall-muted" style={{ fontSize: 13, marginTop: 6 }}>Recorded excerpt: “{record!.lyric_excerpt}” · current: “{song?.hottest_bar?.bar}”</div>
            <button type="button" className="hall-btn hall-btn-ghost" style={{ marginTop: 10, minHeight: 38 }} onClick={() => save(acceptSourceUpdate(record!, song, curator), "Updated source accepted; record returned to review if it was public.")}>Accept updated source</button>
          </div>
        )}
        {!record && song && (
          <button type="button" className="hall-btn hall-btn-primary" style={{ marginTop: 16 }} onClick={() => save(openRecord(song, curator), "Curatorial file opened.")}>Open curatorial file</button>
        )}
      </section>

      {song && (
        <section className="hall-panel">
          <h3>Source validation</h3>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6, fontSize: 14 }}>
            {checks.map((c) => <li key={c.id}><span style={{ color: c.ok ? "#7fe0b0" : "var(--h-rose)" }}>{c.ok ? "✓" : "✕"}</span> <strong style={{ fontWeight: 500 }}>{c.label}</strong> <span className="hall-muted">— {c.detail}</span></li>)}
          </ul>
          <div className="hall-inscription" style={{ fontSize: 9, margin: "16px 0 6px", color: "var(--h-slate)" }}>Exact excerpt</div>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "var(--h-lyric)", fontSize: 19, margin: 0 }}>{bar}</pre>
          {located.verified && (
            <>
              <div className="hall-inscription" style={{ fontSize: 9, margin: "12px 0 6px", color: "var(--h-slate)" }}>Matching source lines</div>
              {located.lines.map((l, i) => <div key={i} style={{ fontSize: 14 }}><span className="hall-muted" style={{ fontFamily: "monospace", fontSize: 11 }}>{located.lineIndices[i] + 1}</span> {l}</div>)}
            </>
          )}
          <details style={{ marginTop: 14 }}>
            <summary className="hall-link" style={{ display: "inline", fontSize: 10 }}>Analytical evidence</summary>
            <dl style={{ marginTop: 10 }}>
              {(["why_it_wins", "surface_meaning", "hidden_meaning", "technical_craft", "viewer_reaction_potential", "youtube_discussion_value"] as const).map((k) => song.hottest_bar?.[k] ? (<div key={k} style={{ display: "contents" }}><dt>{k.replace(/_/g, " ")}</dt><dd>{song.hottest_bar[k]}</dd></div>) : null)}
            </dl>
          </details>
          <details style={{ marginTop: 10 }}>
            <summary className="hall-link" style={{ display: "inline", fontSize: 10 }}>Inspect original JSON analysis</summary>
            <pre style={{ marginTop: 10, maxHeight: 360, overflow: "auto", fontSize: 11, background: "#080c12", padding: 12, border: "1px solid var(--h-line)" }}>{JSON.stringify(song, null, 2)}</pre>
          </details>
        </section>
      )}

      {record && (
        <>
          <section className="hall-panel" style={{ display: "grid", gap: 14 }}>
            <h3>Curatorial record</h3>
            <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Curatorial rationale (public as “Why It Earned Its Place”)
              <textarea className="hall-field" rows={4} value={rationale} onChange={(e) => setRationaleText(e.target.value)} />
            </label>
            <div><button type="button" className="hall-btn hall-btn-ghost" style={{ minHeight: 38 }} onClick={() => save(setRationale(record, rationale.trim(), curator), "Rationale saved.")}>Save rationale</button></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, alignItems: "end" }}>
              <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Approved score
                <input className="hall-field" type="number" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} />
              </label>
              <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Reason (required if it differs from {record.original_score})
                <input className="hall-field" value={scoreNote} onChange={(e) => setScoreNote(e.target.value)} />
              </label>
              <button type="button" className="hall-btn hall-btn-ghost" style={{ minHeight: 40 }} onClick={() => { const res = setApprovedScore(record, Number(score), scoreNote, curator); if (res.ok) save(res.record, "Approved score recorded. The original analysis score is unchanged."); else setErrors(res.errors); }}>Record score</button>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap" }}>
              <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Induction date
                <input className="hall-field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <button type="button" className="hall-btn hall-btn-ghost" style={{ minHeight: 40 }} onClick={() => save(setInductionDate(record, date, curator), "Induction date assigned.")}>Assign date</button>
              <span className="hall-muted" style={{ fontSize: 13 }}>Current: {formatDate(record.induction_date)}</span>
            </div>
          </section>

          {(record.approved_score ?? 0) >= 99 && (
            <section className="hall-panel" style={{ display: "grid", gap: 12 }}>
              <h3>Independent review (required for 99–100)</h3>
              {record.independent_reviews.map((v) => <p key={v.id} style={{ fontSize: 14 }}><strong style={{ fontWeight: 500 }}>{v.reviewer}</strong> · {v.recommendation} · {formatDate(v.at)}<br /><span className="hall-muted">{v.comparativeJustification}</span></p>)}
              <input className="hall-field" placeholder="Independent reviewer" value={review.reviewer} onChange={(e) => setReview({ ...review, reviewer: e.target.value })} aria-label="Independent reviewer" />
              <select className="hall-field" value={review.recommendation} onChange={(e) => setReview({ ...review, recommendation: e.target.value as "approve" | "withhold" })} aria-label="Recommendation"><option value="approve">Recommend approval</option><option value="withhold">Recommend withholding</option></select>
              <textarea className="hall-field" rows={3} placeholder="Documented comparative justification" value={review.comparativeJustification} onChange={(e) => setReview({ ...review, comparativeJustification: e.target.value })} aria-label="Comparative justification" />
              <div><button type="button" className="hall-btn hall-btn-ghost" style={{ minHeight: 38 }} disabled={!review.reviewer.trim() || !review.comparativeJustification.trim()} onClick={() => { save(addIndependentReview(record, review, curator), "Independent review recorded."); setReview({ reviewer: "", recommendation: "approve", comparativeJustification: "" }); }}>Record independent review</button></div>
            </section>
          )}

          <section className="hall-panel">
            <h3>Exhibition assets</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {assets.map((id) => {
                const on = record.poetic_piction_asset_ids.includes(id);
                return <button key={id} type="button" className="hall-chip" aria-pressed={on} onClick={() => save(setAssets(record, on ? record.poetic_piction_asset_ids.filter((x) => x !== id) : [...record.poetic_piction_asset_ids, id], curator))}>{id}</button>;
              })}
            </div>
            <p className="hall-muted" style={{ fontSize: 12, marginTop: 8 }}>Poetic Piction artwork shown on the exhibit (artwork already linked to this song appears automatically).</p>
          </section>

          <section className="hall-panel" style={{ display: "grid", gap: 12 }}>
            <h3>Decision</h3>
            <input className="hall-field" placeholder="Decision note (recorded in the audit history)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Decision note" />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {allowedTransitions(record.induction_status).filter((t) => t !== "recognized" || Math.floor(record.approved_score ?? 0) === 96).filter((t) => t !== "inducted" || (record.approved_score ?? 0) >= 97).map((t) => (
                <button key={t} type="button" className={`hall-btn ${t === "inducted" || t === "recognized" ? "hall-btn-primary" : "hall-btn-ghost"}`} style={{ minHeight: 40 }} onClick={() => {
                  const res = transition(record, t, curator, note, song, all);
                  if (res.ok) { setErrors([]); setNote(""); save(res.record, `${STATUS_LABEL[t]}.`); } else setErrors(res.errors);
                }}>{ACTION_LABEL[t]}</button>
              ))}
            </div>
            {(record.induction_status === "under-review" || record.induction_status === "eligible") && (record.approved_score ?? 0) >= 96 && (
              <ul className="hall-muted" style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>
                {decisionBlockers({ ...record, induction_status: "under-review" }, (record.approved_score ?? 0) >= 97 ? "inducted" : "recognized", song).map((b) => <li key={b}>{b}</li>)}
              </ul>
            )}
            {errors.length > 0 && <ul role="alert" style={{ color: "var(--h-rose)", fontSize: 13, margin: 0, paddingLeft: 18 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            {record.induction_status === "inducted" && <Link className="hall-link" to={`/the-hall/exhibits/${record.exhibit_id}`}>View public exhibit</Link>}
          </section>

          <section className="hall-panel">
            <h3>Audit history</h3>
            <ol className="hall-timeline">
              {[...record.review_history].reverse().map((e) => (
                <li key={e.id}><span className="hall-inscription" style={{ fontSize: 9 }}>{new Date(e.at).toLocaleString()} · {e.by}</span><div style={{ fontSize: 13, marginTop: 3 }}>{e.action}{e.from !== undefined || e.to ? `: ${e.from ?? ""} → ${e.to ?? ""}` : ""}{e.note ? <span className="hall-muted"> · {e.note}</span> : null}</div></li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
