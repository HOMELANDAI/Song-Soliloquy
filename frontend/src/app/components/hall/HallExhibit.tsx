import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { chamberFor } from "../../lib/hall/chambers";
import { artistSlug, exhibitCode, isSourceChanged } from "../../lib/hall/registry";
import { exhibitSource } from "../../lib/hall/source";
import { STATUS_LABEL } from "../../lib/hall/types";
import { useHall } from "../../lib/hall/useHall";
import { usePoeticPictionGalleryData } from "../../lib/poetic-piction/presentation/usePoeticPictionGalleryData";
import { formatDate, HallEmpty } from "./HallPieces";

const FORMATS = ["Bar Anatomy", "Rhyme Map", "Meaning Layers", "Bar Connections", "Reference Frame", "Verse Atlas", "Guess the Bar", "One Bar, Two Pictures"];
type Layer = "sound" | "meaning" | "connections" | "references" | "imagery";
type Mark = { start: number; end: number; kind: "fig" | "ent" | "ref"; key: string };

/** Individual exhibition. Public only for inducted or recognized records (direct links supported). */
export function HallExhibit() {
  const { exhibitId = "" } = useParams();
  const { registry, songFor } = useHall();
  const record = registry[exhibitId];
  const isPublic = record && (record.induction_status === "inducted" || record.induction_status === "recognized");
  const song = record ? songFor(record) : undefined;
  // Analysis is shown only while the source still matches what the curators approved.
  const current = !!song && !isSourceChanged(record!, song);
  const src = useMemo(() => (record && song && current ? exhibitSource(song, record.lyric_excerpt) : null), [record, song, current]);
  const { entries } = usePoeticPictionGalleryData();

  const [layers, setLayers] = useState<Record<Layer, boolean>>({ sound: false, meaning: true, connections: false, references: false, imagery: true });
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  if (!record || !isPublic) {
    return (
      <div className="hall-wrap hall-section">
        <HallEmpty text="This exhibit is not part of the public collection.">
          <Link className="hall-link" to="/the-hall/collection">Explore the Collection</Link>
        </HallEmpty>
      </div>
    );
  }

  const chamber = chamberFor(record.approved_score);
  const hb = song?.hottest_bar ?? {};
  const songPath = `/song/${record.canonical_song_slug}`;
  const support = src?.support;
  const artworks = entries.filter((e) => record.poetic_piction_asset_ids.includes(e.id) || (e.status === "published" && e.source.songId && e.source.songId === record.source_analysis_id));

  const marksFor = (line: string): Mark[] => {
    if (!support) return [];
    const raw: Mark[] = [];
    const add = (phrase: string, kind: Mark["kind"], key: string) => {
      const i = line.indexOf(phrase);
      if (phrase && i >= 0) raw.push({ start: i, end: i + phrase.length, kind, key });
    };
    if (layers.meaning) {
      support.figurative.filter((f) => f.line === line).forEach((f) => add(f.phrase, "fig", f.key));
      support.entendres.filter((e) => e.line === line).forEach((e) => add(e.phrase, "ent", e.key));
    }
    if (layers.references) support.referenceStrings.forEach((r, n) => add(r.reference, "ref", `ref-${n}`));
    raw.sort((a, b) => a.start - b.start);
    const out: Mark[] = [];
    for (const m of raw) if (!out.length || m.start >= out[out.length - 1].end) out.push(m);
    return out;
  };

  const explain = (() => {
    if (!active || !support) return null;
    const f = support.figurative.find((x) => x.key === active);
    if (f) return { color: "#e9b85d", title: f.type || "Figurative language", phrase: f.phrase, body: [f.meaning, f.whyItWorks].filter(Boolean) };
    const e = support.entendres.find((x) => x.key === active);
    if (e) return { color: "#b89cf4", title: (e.type || "Entendre").replace(/_/g, " "), phrase: e.phrase, body: e.meanings.map((m) => `Layer ${m.layer}: ${m.meaning}${m.evidence ? ` (${m.evidence})` : ""}`) };
    if (active.startsWith("ref-")) {
      const r = support.referenceStrings[Number(active.slice(4))];
      if (r) return { color: "#aab4bf", title: "Cultural reference", phrase: r.reference, body: ["Listed as a reference in the source bar analysis."] };
    }
    return null;
  })();

  const Expandable = ({ id, title, text }: { id: string; title: string; text: string }) => {
    if (!text.trim()) return null;
    const long = text.length > 420;
    return (
      <section className="hall-panel" aria-labelledby={`p-${id}`}>
        <h3 id={`p-${id}`}>{title}</h3>
        <p style={{ whiteSpace: "pre-line" }}>{long && !open[id] ? `${text.slice(0, 400).trimEnd()}…` : text}</p>
        {long && (
          <button type="button" className="hall-link hall-expand" aria-expanded={!!open[id]} onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}>
            {open[id] ? "Show less" : "Read the full explanation"}
          </button>
        )}
      </section>
    );
  };

  const layerAvailable: Record<Layer, boolean> = {
    sound: false,
    meaning: !!support && (support.figurative.length + support.entendres.length) > 0,
    connections: !!support && support.keyBars.length > 0,
    references: !!support && support.referenceStrings.length > 0,
    imagery: artworks.length > 0,
  };
  const LAYER_LABEL: Record<Layer, string> = { sound: "Sound", meaning: "Meaning", connections: "Connections", references: "References", imagery: "Imagery" };

  return (
    <div className="hall-wrap">
      <nav className="hall-chamber-nav" aria-label="Exhibit navigation" style={{ borderTop: 0 }}>
        <Link className="hall-link" to={chamber ? `/the-hall/chambers/${chamber.slug}` : "/the-hall"}>← {chamber ? `Return to ${chamber.name}` : "Return to the Grand Hall"}</Link>
        <span className="hall-inscription" style={{ fontSize: 10 }}>Exhibit {exhibitCode(record)}</span>
      </nav>

      <div className="hall-exhibit-grid">
        <div style={{ display: "grid", gap: 22, alignContent: "start" }}>
          <section aria-labelledby="ex-inscription">
            <div className="hall-inscription" id="ex-inscription" style={{ marginBottom: 14 }}>The Inscription</div>
            <figure className="hall-inscription-frame" style={{ margin: 0 }}>
              <blockquote style={{ margin: 0 }}>
                {record.lyric_excerpt.split(/\r?\n/).map((l, i) => <span key={i} className="line">{l}</span>)}
              </blockquote>
              <figcaption className="hall-muted" style={{ marginTop: 22, fontSize: 13, letterSpacing: ".08em" }}>
                — {record.artist}, “{record.song}”
              </figcaption>
            </figure>
          </section>

          {!current && (
            <p className="hall-panel hall-muted" role="note" style={{ fontSize: 14 }}>
              {song ? "The source analysis has changed since this exhibit was approved; its analytical commentary is withheld until curators re-review it." : "The source analysis is not available in this Library, so only the approved inscription is shown."}
            </p>
          )}
          {current && (
            <>
              <Expandable id="behind" title="Behind the Bar" text={[hb.why_it_wins, ...(support?.bars.map((b) => b.breakdown) ?? [])].filter(Boolean).join("\n\n")} />
              <Expandable id="craft" title="The Craft" text={[hb.technical_craft, ...(support?.bars.map((b) => b.technicalNotes) ?? [])].filter(Boolean).join("\n\n")} />
              <section className="hall-panel" aria-labelledby="p-layers">
                <h3 id="p-layers">Meaning Layers</h3>
                {hb.surface_meaning || hb.hidden_meaning ? (
                  <dl>
                    {hb.surface_meaning && (<><dt>Surface</dt><dd>{hb.surface_meaning}</dd></>)}
                    {hb.hidden_meaning && (<><dt>Deeper</dt><dd>{hb.hidden_meaning}</dd></>)}
                  </dl>
                ) : (
                  <p className="hall-layer-note">The source analysis records no surface or deeper reading for this bar.</p>
                )}
              </section>
            </>
          )}
          <Expandable id="earned" title="Why It Earned Its Place" text={record.curator_rationale} />

          <section className="hall-panel" aria-labelledby="p-piction">
            <h3 id="p-piction">Poetic Piction</h3>
            <p className="hall-layer-note" style={{ marginBottom: 14 }}>Annotations come only from the source analysis and are anchored to the exact words. Select a marked phrase to read its explanation.</p>
            <div role="group" aria-label="Analytical layers" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
              {(Object.keys(LAYER_LABEL) as Layer[]).map((k) => (
                <button key={k} type="button" className="hall-chip" disabled={!layerAvailable[k]} aria-pressed={layers[k] && layerAvailable[k]} title={layerAvailable[k] ? undefined : "No supported source data for this layer"} onClick={() => setLayers((l) => ({ ...l, [k]: !l[k] }))}>
                  {LAYER_LABEL[k]}
                </button>
              ))}
            </div>
            {src?.located.verified ? (
              <div style={{ borderLeft: "2px solid var(--h-gold)", paddingLeft: 16 }} aria-label="Lyric Spine">
                {src.located.lines.map((line, li) => {
                  const marks = marksFor(line);
                  let cursor = 0;
                  const parts: ReactNode[] = [];
                  marks.forEach((m, n) => {
                    if (m.start > cursor) parts.push(line.slice(cursor, m.start));
                    parts.push(
                      <button key={n} type="button" className={`hall-mark ${m.kind}${active === m.key ? " on" : ""}`} aria-pressed={active === m.key} onClick={() => setActive(active === m.key ? null : m.key)}>
                        {line.slice(m.start, m.end)}
                      </button>,
                    );
                    cursor = m.end;
                  });
                  parts.push(line.slice(cursor));
                  return (
                    <p key={li} style={{ margin: "0 0 6px", fontFamily: "var(--h-lyric)", fontSize: 22, lineHeight: 1.45, color: "var(--h-ivory)" }}>
                      <span className="hall-muted" style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 10, marginRight: 12 }}>{String(src.located.lineIndices[li] + 1).padStart(2, "0")}</span>
                      {parts}
                    </p>
                  );
                })}
              </div>
            ) : (
              <p className="hall-layer-note">The excerpt could not be anchored to current source lines, so no annotations are shown.</p>
            )}
            {explain && (
              <div role="region" aria-live="polite" style={{ marginTop: 16, padding: "14px 16px", borderLeft: `3px solid ${explain.color}`, background: "#080c12" }}>
                <div className="hall-inscription" style={{ color: explain.color, fontSize: 10 }}>{explain.title}</div>
                <div style={{ fontFamily: "var(--h-lyric)", fontSize: 19, margin: "6px 0" }}>“{explain.phrase}”</div>
                {explain.body.map((b, i) => <p key={i} style={{ fontSize: 14, marginTop: 6 }}>{b}</p>)}
              </div>
            )}
            {layers.connections && support && support.keyBars.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div className="hall-inscription" style={{ fontSize: 10, color: "var(--h-slate)" }}>Connections · key bars covering this excerpt</div>
                {support.keyBars.map((k) => <p key={k.key} style={{ fontSize: 14, marginTop: 8 }}><span className="hall-swatch" style={{ background: "#aab4bf" }} />{k.whyImportant || k.theme}</p>)}
              </div>
            )}
            {layers.imagery && artworks.length > 0 && (
              <div style={{ marginTop: 18, display: "flex", gap: 12, flexWrap: "wrap" }}>
                {artworks.map((a) => (
                  <Link key={a.id} to="/poetic-piction" style={{ width: 120 }} aria-label={`Open Poetic Piction artwork for ${a.metadata.song}`}>
                    <img src={a.art.src} alt={a.art.alt} style={{ width: 120, height: 120, objectFit: "cover", border: "1px solid var(--h-line)" }} />
                  </Link>
                ))}
              </div>
            )}
            <div style={{ marginTop: 18, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", fontSize: 12 }} className="hall-muted">
              <span><span className="hall-swatch" style={{ background: "#e9b85d" }} />Figurative</span>
              <span><span className="hall-swatch" style={{ background: "#b89cf4" }} />Entendre</span>
              <span><span className="hall-swatch" style={{ background: "#aab4bf" }} />Reference / connection</span>
              {!layerAvailable.sound && <span>Sound: no supported rhyme data in the source analysis.</span>}
            </div>
            <div style={{ marginTop: 16 }}>
              <div className="hall-inscription" style={{ fontSize: 9, color: "var(--h-slate)", marginBottom: 8 }}>Formats in the Poetic Piction workspace</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {FORMATS.map((f) => <Link key={f} to={`${songPath}/poetic-piction`} className="hall-chip" style={{ textDecoration: "none", fontSize: 11 }}>{f}</Link>)}
              </div>
            </div>
          </section>
        </div>

        <aside style={{ display: "grid", gap: 22, alignContent: "start" }}>
          <section className="hall-panel" aria-labelledby="p-distinction" style={{ textAlign: "center", padding: "30px 24px" }}>
            <h3 id="p-distinction">The Distinction</h3>
            <div style={{ fontFamily: "var(--h-inscription)", fontSize: 84, lineHeight: 1, color: "var(--h-champagne)" }}>{record.approved_score}</div>
            <div className="hall-inscription" style={{ marginTop: 10 }}>{chamber?.name}</div>
            <div className="hall-muted" style={{ marginTop: 6, fontSize: 13 }}>{STATUS_LABEL[record.induction_status]}{record.induction_status === "recognized" ? " · not permanent induction" : ""}</div>
            <dl style={{ marginTop: 20, textAlign: "left" }}>
              <dt>Exhibit</dt><dd>{exhibitCode(record)}</dd>
              <dt>{record.induction_status === "recognized" ? "Recognized" : "Inducted"}</dt><dd>{formatDate(record.induction_date)}</dd>
              <dt>Rubric</dt><dd>{record.scoring_rubric_version}</dd>
              {record.original_score !== record.approved_score && (<><dt>Analysis score</dt><dd>{record.original_score} (approved {record.approved_score})</dd></>)}
            </dl>
          </section>
          <section className="hall-panel" aria-labelledby="p-source">
            <h3 id="p-source">The Source</h3>
            <dl>
              <dt>Artist</dt><dd>{record.artist}</dd>
              <dt>Song</dt><dd>{record.song}</dd>
              {record.project && (<><dt>Project</dt><dd>{record.project}</dd></>)}
              {record.release_date && (<><dt>Released</dt><dd>{formatDate(record.release_date)}</dd></>)}
            </dl>
            <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
              {song && <Link to={`${songPath}#hottest`} className="hall-btn hall-btn-ghost">View Analysis</Link>}
              {song && <Link to={`${songPath}/poetic-piction`} className="hall-btn hall-btn-ghost">Explore Poetic Piction</Link>}
              <Link to={`/the-hall/legends/${artistSlug(record.artist)}`} className="hall-link" style={{ textAlign: "center" }}>Lyrical Legends: {record.artist}</Link>
            </div>
          </section>
        </aside>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
