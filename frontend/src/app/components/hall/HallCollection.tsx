import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CHAMBERS, chamberFor } from "../../lib/hall/chambers";
import { exhibitCode } from "../../lib/hall/registry";
import { CLASS_LABEL, exhibitSource, type HallClass } from "../../lib/hall/source";
import { useHall } from "../../lib/hall/useHall";
import { EMPTY_COLLECTION, EMPTY_CHAMBER, ExhibitPlaque, formatDate, HallEmpty } from "./HallPieces";

/** Legendary Lyrics — the permanent collection (inducted records only). */
export function HallCollection() {
  const { inducted, songFor } = useHall();
  const [view, setView] = useState<"gallery" | "grid">("gallery");
  const [q, setQ] = useState("");
  const [score, setScore] = useState("all");
  const [artist, setArtist] = useState("all");
  const [song, setSong] = useState("all");
  const [year, setYear] = useState("all");
  const [barType, setBarType] = useState("all");
  const [classes, setClasses] = useState<HallClass[]>([]);

  // Classification comes only from the source analysis covering the exact excerpt.
  const enriched = useMemo(
    () =>
      inducted.map((r) => {
        const s = songFor(r);
        const src = s ? exhibitSource(s, r.lyric_excerpt) : null;
        return { r, classes: src?.classes ?? [], barTypes: src?.barTypes ?? [] };
      }),
    [inducted, songFor],
  );

  const opts = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const artists = opts(inducted.map((r) => r.artist));
  const songs = opts(inducted.map((r) => r.song));
  const years = opts(inducted.map((r) => (r.induction_date ?? "").slice(0, 4)));
  const allBarTypes = opts(enriched.flatMap((e) => e.barTypes));

  const needle = q.trim().toLowerCase();
  const results = enriched
    .filter(({ r, classes: c, barTypes }) =>
      (score === "all" || String(r.chamber) === score) &&
      (artist === "all" || r.artist === artist) &&
      (song === "all" || r.song === song) &&
      (year === "all" || (r.induction_date ?? "").startsWith(year)) &&
      (barType === "all" || barTypes.includes(barType)) &&
      classes.every((k) => c.includes(k)) &&
      (!needle || `${r.lyric_excerpt} ${r.artist} ${r.song} ${r.project ?? ""}`.toLowerCase().includes(needle)),
    )
    .map((e) => e.r)
    .sort((a, b) => (b.approved_score ?? 0) - (a.approved_score ?? 0) || (a.exhibit_number ?? 0) - (b.exhibit_number ?? 0));

  const toggleClass = (k: HallClass) => setClasses((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  const reset = () => { setQ(""); setScore("all"); setArtist("all"); setSong("all"); setYear("all"); setBarType("all"); setClasses([]); };
  const filtered = results.length !== inducted.length;

  return (
    <div className="hall-wrap">
      <section className="hall-section" style={{ paddingBottom: 30 }}>
        <div className="hall-inscription">The permanent collection</div>
        <h1 className="hall-title" style={{ fontSize: "clamp(34px, 5vw, 62px)", margin: "12px 0 14px" }}>Legendary Lyrics</h1>
        <p className="hall-muted" style={{ maxWidth: 680, lineHeight: 1.75, margin: 0 }}>
          Every exhibit is the exact source lyric, inducted after curatorial review. The writing is the artwork; everything else is commentary.
        </p>
      </section>

      {inducted.length === 0 ? (
        <HallEmpty text={EMPTY_COLLECTION} />
      ) : (
        <>
          <section aria-label="Filter the collection" style={{ display: "grid", gap: 14, marginBottom: 30 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
              <input className="hall-field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lyrics, artists, songs" aria-label="Search the collection" style={{ gridColumn: "span 2" }} />
              <Select label="Score" value={score} onChange={setScore} options={CHAMBERS.filter((c) => c.permanent).map((c) => [String(c.score), `${c.score} · ${c.name}`])} />
              <Select label="Artist" value={artist} onChange={setArtist} options={artists.map((a) => [a, a])} />
              <Select label="Song" value={song} onChange={setSong} options={songs.map((a) => [a, a])} />
              <Select label="Induction year" value={year} onChange={setYear} options={years.map((a) => [a, a])} />
              <Select label="Lyrical classification" value={barType} onChange={setBarType} options={allBarTypes.map((a) => [a, a])} />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }} role="group" aria-label="Craft filters">
              {(Object.keys(CLASS_LABEL) as HallClass[]).map((k) => (
                <button key={k} type="button" className="hall-chip" aria-pressed={classes.includes(k)} onClick={() => toggleClass(k)}>
                  {CLASS_LABEL[k]}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span className="hall-muted" style={{ fontSize: 13 }} aria-live="polite">
                {results.length} of {inducted.length} exhibit{inducted.length === 1 ? "" : "s"}
                {filtered && (
                  <button type="button" className="hall-link" style={{ marginLeft: 14 }} onClick={reset}>Clear filters</button>
                )}
              </span>
              <div role="group" aria-label="View" style={{ display: "flex", gap: 6 }}>
                <button type="button" className="hall-chip" aria-pressed={view === "gallery"} onClick={() => setView("gallery")}>Gallery view</button>
                <button type="button" className="hall-chip" aria-pressed={view === "grid"} onClick={() => setView("grid")}>Collection grid</button>
              </div>
            </div>
          </section>

          {results.length === 0 ? (
            <HallEmpty text="No exhibits match these filters." />
          ) : view === "gallery" ? (
            CHAMBERS.filter((c) => c.permanent).slice().reverse().map((c) => {
              const items = results.filter((r) => r.chamber === c.score);
              if (!items.length && filtered) return null;
              return (
                <section key={c.score} className="hall-section" style={{ paddingTop: 20 }} aria-labelledby={`gal-${c.score}`}>
                  <div className="hall-section-head" style={{ marginBottom: 22 }}>
                    <div>
                      <div className="hall-inscription">Score {c.score}</div>
                      <h2 id={`gal-${c.score}`} style={{ fontSize: "clamp(22px, 2.6vw, 32px)" }}>{c.name}</h2>
                    </div>
                    <Link className="hall-link" to={`/the-hall/chambers/${c.slug}`}>Enter chamber</Link>
                  </div>
                  {items.length ? <div className="hall-plaques">{items.map((r) => <ExhibitPlaque key={r.exhibit_id} record={r} />)}</div> : <HallEmpty text={EMPTY_CHAMBER} />}
                </section>
              );
            })
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="hall-rubric" aria-label="Collection grid">
                <thead>
                  <tr><th>Exhibit</th><th>Lyric</th><th>Artist</th><th>Song</th><th>Score</th><th>Chamber</th><th>Inducted</th></tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.exhibit_id}>
                      <td><Link to={`/the-hall/exhibits/${r.exhibit_id}`} className="hall-link" style={{ fontSize: 10 }}>{exhibitCode(r)}</Link></td>
                      <td style={{ fontFamily: "var(--h-lyric)", fontSize: 17, maxWidth: 420, whiteSpace: "pre-line" }}>{r.lyric_excerpt}</td>
                      <td>{r.artist}</td>
                      <td>{r.song}</td>
                      <td style={{ fontFamily: "var(--h-inscription)", color: "var(--h-champagne)", fontSize: 20 }}>{r.approved_score}</td>
                      <td>{chamberFor(r.approved_score)?.name}</td>
                      <td>{formatDate(r.induction_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <div style={{ height: 40 }} />
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select className="hall-field" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="all">{label}: all</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
