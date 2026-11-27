import { useMemo } from "react";
import { Layers, Sparkles, Puzzle, AlertTriangle } from "lucide-react";
import { cn } from "../ui/utils";
import type { SongAnalysis } from "../../data/types";
import type { AnalysisPresence, WordplayAuditStatus } from "../../lib/normalizeSongDetail";

// ─────────────────────────────────────────────────────────────────────────────
// LanguageAnalysisSection — read-only presentation of the canonical language
// analysis returned by the Song Soliloquy engine. It renders ONLY what already
// exists on the stored record:
//
//   • song.figurative_language        (metaphor / simile / symbol / personification / imagery …)
//   • wordplay bars  ← derived from song.bar_analysis where tags/bar_type contains "wordplay"
//   • song.entendres                  (with separate meaning layers + confidence)
//
// No analysis logic, no schema changes, no new canonical wordplay field, and no
// engine calls. Exact string anchoring only — never fuzzy, never rewrites lyrics.
// ─────────────────────────────────────────────────────────────────────────────

interface FigurativeEntry {
  type?: string;
  phrase?: string;
  line?: string;
  section?: string;
  meaning?: string;
  why_it_works?: string;
}

interface EntendreLayerLike {
  label?: string;
  meaning?: string;
  evidence?: string;
  interpretation_type?: string;
}

interface EntendreEntry {
  type?: string;
  phrase?: string;
  line?: string;
  section?: string;
  confidence?: string;
  meanings?: Array<string | EntendreLayerLike>;
}

interface WordplayBar {
  id?: string;
  bar?: string;
  breakdown?: string;
  deeper_read?: string;
  technical_notes?: string;
  why_it_hits?: string;
  tags?: string[];
  themes?: string[];
  references?: string[];
}

const FIGURATIVE_TYPES = new Set([
  "metaphor",
  "simile",
  "symbol",
  "symbolism",
  "personification",
  "imagery",
]);

function confidenceBucket(c?: string): "HIGH" | "MEDIUM" | "LOW" | null {
  if (!c) return null;
  const v = c.toLowerCase();
  if (["high", "confirmed", "strong"].includes(v)) return "HIGH";
  if (["medium", "moderate", "possible"].includes(v)) return "MEDIUM";
  if (["low", "weak", "tentative"].includes(v)) return "LOW";
  return v.toUpperCase() as any;
}

const CONFIDENCE_STYLE: Record<string, string> = {
  HIGH: "border-emerald-500/50 text-emerald-400 bg-emerald-500/10",
  MEDIUM: "border-gold/40 text-gold bg-gold/10",
  LOW: "border-smoke/40 text-smoke bg-smoke/8",
};

/** Build the exact-match lyric-line index once. */
function useLyricLineSet(song: SongAnalysis): Set<string> {
  return useMemo(() => {
    const set = new Set<string>();
    (song.lyrics ?? []).forEach((sec: any) =>
      (sec.lines ?? []).forEach((l: any) => {
        const text = (typeof l === "string" ? l : l.text) ?? "";
        if (text.trim()) set.add(text.trim());
      })
    );
    return set;
  }, [song]);
}

/** Exact anchoring: line must exist verbatim, phrase must occur inside it. */
function isAnchored(lineSet: Set<string>, line?: string, phrase?: string): boolean {
  if (!line) return false;
  const lineOk = lineSet.has(line.trim());
  if (!phrase) return lineOk;
  return lineOk && line.includes(phrase);
}

export function LanguageAnalysisSection({
  song,
  isAdmin = false,
}: {
  song: SongAnalysis & {
    analysisPresence?: AnalysisPresence;
    wordplayBars?: WordplayBar[];
    wordplayStatus?: WordplayAuditStatus;
  };
  isAdmin?: boolean;
}) {
  const s = song as any;
  const lineSet = useLyricLineSet(song);

  const figurative: FigurativeEntry[] = Array.isArray(s.figurative_language)
    ? s.figurative_language
    : [];
  const entendres: EntendreEntry[] = Array.isArray(s.entendres) ? s.entendres : [];

  // Prefer the read model's derived wordplay; fall back to deriving locally so
  // the component still works if handed a raw (non-normalized) song.
  const wordplayBars: WordplayBar[] = useMemo(() => {
    if (Array.isArray(song.wordplayBars)) return song.wordplayBars;
    const bars = Array.isArray(s.bar_analysis) ? s.bar_analysis : [];
    return bars.filter((entry: any) =>
      [...(entry.tags ?? []), ...(entry.bar_type ?? [])]
        .map((x: any) => String(x).toLowerCase())
        .includes("wordplay")
    );
  }, [song.wordplayBars, s.bar_analysis]);

  // Three-state wordplay audit status — "no bars" is NOT "audit found none".
  const wordplayStatus: WordplayAuditStatus =
    song.wordplayStatus ?? (wordplayBars.length > 0 ? "detected" : "unknown");

  // Presence reflects the STORED record — it tells NOT ANALYZED (field absent)
  // apart from ANALYZED — NONE DETECTED (field present but empty). If the read
  // model didn't supply presence, fall back to "present when the array exists".
  const presence = song.analysisPresence;
  const figPresent = presence ? presence.figurative_language : Array.isArray(s.figurative_language);
  const entPresent = presence ? presence.entendres : Array.isArray(s.entendres);

  return (
    <section id="language" className="scroll-mt-24">
      <div className="mb-6 flex items-center gap-2.5">
        <Sparkles className="size-5 text-gold" />
        <h2 className="font-display text-2xl text-offwhite">Language Analysis</h2>
      </div>

      {/* Summary counts (§4) — derived from the canonical record. */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <CountTile label="Figurative Language" value={figurative.length} />
        <CountTile label="Wordplay Bars" value={wordplayBars.length} />
        <CountTile label="Entendres" value={entendres.length} />
      </div>

      {/* ── Figurative Language (§1) ─────────────────────────────────────────── */}
      <SubHeading icon={Layers} title="Figurative Language" />
      {figurative.length === 0 ? (
        <AnalysisEmptyState
          present={figPresent}
          isAdmin={isAdmin}
          notAnalyzed="No figurative-language analysis available yet."
          noneDetected="No notable figurative language detected."
        />
      ) : (
        <div className="space-y-3">
          {figurative.map((f, i) => {
            const anchored = isAnchored(lineSet, f.line, f.phrase);
            return (
              <article key={`fig-${i}`} className="rounded-xl border border-white/8 bg-black/25 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {f.type && (
                    <span className="rounded border border-parchment/40 bg-parchment/10 px-1.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wide text-parchment">
                      {f.type}
                    </span>
                  )}
                  {f.section && (
                    <span className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
                      {f.section}
                    </span>
                  )}
                  {isAdmin && !anchored && <AnchorWarning />}
                </div>
                {/* Exact phrase — never paraphrased. */}
                <blockquote className="border-l-2 border-gold pl-3 font-display text-base italic text-offwhite">
                  "{f.phrase}"
                </blockquote>
                {f.line && f.line !== f.phrase && (
                  <p className="mt-1.5 pl-3 text-xs italic text-smoke/70">from: "{f.line}"</p>
                )}
                {f.meaning && (
                  <div className="mt-3">
                    <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Meaning</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-smoke">{f.meaning}</p>
                  </div>
                )}
                {f.why_it_works && (
                  <div className="mt-2">
                    <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Why It Works</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-smoke">{f.why_it_works}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* ── Wordplay (§2) — derived from bar_analysis, not a new field. ───────── */}
      <div className="mt-8">
        <SubHeading icon={Puzzle} title="Wordplay" />
        {wordplayStatus !== "detected" ? (
          <WordplayEmptyState status={wordplayStatus} isAdmin={isAdmin} />
        ) : (
          <div className="space-y-3">
            {wordplayBars.map((b, i) => (
              <article key={b.id ?? `wp-${i}`} className="rounded-xl border border-steel/25 bg-steel/[0.06] p-4">
                <blockquote className="border-l-2 border-[#9fb4c9] pl-3 font-display text-base italic text-offwhite">
                  "{b.bar}"
                </blockquote>
                <div className="mt-3 space-y-2">
                  {b.breakdown && <LabeledText label="Breakdown" text={b.breakdown} />}
                  {b.deeper_read && <LabeledText label="Deeper Read" text={b.deeper_read} />}
                  {/* technical_notes is the actual mechanism — emphasised. */}
                  {b.technical_notes && (
                    <div className="rounded-md border border-steel/30 bg-steel/10 p-2.5">
                      <p className="font-mono-meta text-[10px] uppercase tracking-wider text-[#9fb4c9]">
                        Technical Notes — Mechanism
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-smoke">{b.technical_notes}</p>
                    </div>
                  )}
                  {b.why_it_hits && <LabeledText label="Why It Hits" text={b.why_it_hits} />}
                </div>
                <TagRow tags={b.tags} themes={b.themes} references={b.references} />
              </article>
            ))}
          </div>
        )}
      </div>

      {/* ── Entendres (§3) — separate meaning layers + confidence. ───────────── */}
      <div className="mt-8">
        <SubHeading icon={Layers} title="Double / Triple Entendres" />
        {entendres.length === 0 ? (
          <AnalysisEmptyState
            present={entPresent}
            isAdmin={isAdmin}
            notAnalyzed="No entendre analysis available yet."
            noneDetected="No notable entendres detected."
          />
        ) : (
          <div className="space-y-3">
            {entendres.map((e, i) => {
              const anchored = isAnchored(lineSet, e.line, e.phrase);
              const bucket = confidenceBucket(e.confidence);
              return (
                <article key={`ent-${i}`} className="rounded-xl border border-gold/25 bg-gold/[0.05] p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    {e.type && (
                      <span className="rounded border border-gold/50 bg-gold/12 px-1.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wide text-gold">
                        {e.type}
                      </span>
                    )}
                    {bucket && (
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wide",
                          CONFIDENCE_STYLE[bucket] ?? CONFIDENCE_STYLE.LOW
                        )}
                      >
                        {bucket}
                      </span>
                    )}
                    {e.section && (
                      <span className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
                        {e.section}
                      </span>
                    )}
                    {isAdmin && !anchored && <AnchorWarning />}
                  </div>
                  <blockquote className="border-l-2 border-gold pl-3 font-display text-base italic text-offwhite">
                    "{e.phrase}"
                  </blockquote>
                  {e.line && e.line !== e.phrase && (
                    <p className="mt-1.5 pl-3 text-xs italic text-smoke/70">from: "{e.line}"</p>
                  )}
                  {/* Each meaning layer rendered separately (never merged). */}
                  {Array.isArray(e.meanings) && e.meanings.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {e.meanings.map((m, li) => {
                        const layer: EntendreLayerLike =
                          typeof m === "string" ? { meaning: m } : m;
                        return (
                          <div key={li} className="rounded-md border border-gold/15 bg-gold/5 p-3">
                            <div className="mb-1 flex items-center gap-2">
                              <span className="font-display text-lg text-gold/40">{li + 1}</span>
                              {layer.label && (
                                <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                                  {layer.label}
                                </span>
                              )}
                              {layer.interpretation_type && (
                                <span className="ml-auto font-mono-meta text-[9px] text-smoke/60">
                                  {layer.interpretation_type}
                                </span>
                              )}
                            </div>
                            <p className="text-sm leading-relaxed text-parchment">{layer.meaning}</p>
                            {layer.evidence && (
                              <p className="mt-1 text-xs italic text-smoke/70">Evidence: {layer.evidence}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

// ── Small presentational helpers ────────────────────────────────────────────

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/25 px-4 py-3 text-center">
      <p className="font-display text-2xl text-gold">{value}</p>
      <p className="mt-0.5 font-mono-meta text-[9px] uppercase tracking-wider text-smoke/60">{label}</p>
    </div>
  );
}

function SubHeading({ icon: Icon, title }: { icon: typeof Layers; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <Icon className="size-4 text-gold/70" />
      <h3 className="font-mono-meta text-[11px] uppercase tracking-[0.18em] text-gold">{title}</h3>
    </div>
  );
}

function LabeledText({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold/80">{label}</p>
      <p className="mt-0.5 text-sm leading-relaxed text-smoke">{text}</p>
    </div>
  );
}

function TagRow({ tags, themes, references }: { tags?: string[]; themes?: string[]; references?: string[] }) {
  const all = [
    ...(tags ?? []).map((t) => ({ v: t, cls: "border-white/10 text-smoke/70" })),
    ...(themes ?? []).map((t) => ({ v: t, cls: "border-parchment/20 text-parchment/70" })),
    ...(references ?? []).map((t) => ({ v: t, cls: "border-gold/20 text-gold/70" })),
  ];
  if (all.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/5 pt-3">
      {all.map((t, i) => (
        <span key={`${t.v}-${i}`} className={cn("rounded-full border px-2 py-0.5 font-mono-meta text-[9px]", t.cls)}>
          {t.v}
        </span>
      ))}
    </div>
  );
}

// Distinguishes NOT ANALYZED (field absent from the stored record) from
// ANALYZED — NONE DETECTED (field present, but empty). Admin/editor views get an
// explicit status chip; public readers get plain, non-alarming copy.
// Wordplay is derived from bar_analysis and cannot be a simple present/empty
// boolean: an old record with no wordplay tags may simply never have had the
// dedicated audit run. Three states keep that distinction honest.
function WordplayEmptyState({
  status,
  isAdmin,
}: {
  status: WordplayAuditStatus;
  isAdmin: boolean;
}) {
  if (status === "audited_none") {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
        {isAdmin && (
          <span className="shrink-0 rounded border border-smoke/40 bg-smoke/8 px-1.5 py-0.5 font-mono-meta text-[9px] uppercase tracking-wide text-smoke">
            Analyzed — none detected
          </span>
        )}
        <p className="text-sm italic text-smoke/60">No notable wordplay detected.</p>
      </div>
    );
  }
  // status === "unknown": do NOT claim "none detected" for an unaudited record.
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
      <div className="flex items-center gap-2">
        {isAdmin && (
          <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono-meta text-[9px] uppercase tracking-wide text-gold">
            Analysis status unknown
          </span>
        )}
        <p className="text-sm italic text-smoke/60">No wordplay detections stored.</p>
      </div>
      {isAdmin && (
        <p className="mt-1.5 text-xs italic text-smoke/50">
          This record does not contain evidence that the dedicated wordplay audit was completed.
        </p>
      )}
    </div>
  );
}

function AnalysisEmptyState({
  present,
  isAdmin,
  notAnalyzed,
  noneDetected,
}: {
  present: boolean;
  isAdmin: boolean;
  notAnalyzed: string;
  noneDetected: string;
}) {
  const text = present ? noneDetected : notAnalyzed;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
      {isAdmin && (
        <span
          className={cn(
            "shrink-0 rounded border px-1.5 py-0.5 font-mono-meta text-[9px] uppercase tracking-wide",
            present
              ? "border-smoke/40 bg-smoke/8 text-smoke"
              : "border-gold/40 bg-gold/10 text-gold"
          )}
        >
          {present ? "Analyzed — none detected" : "Not analyzed"}
        </span>
      )}
      <p className="text-sm italic text-smoke/60">{text}</p>
    </div>
  );
}

function AnchorWarning() {
  return (
    <span className="flex items-center gap-1 rounded border border-[#e08585]/40 bg-blood/10 px-1.5 py-0.5 font-mono-meta text-[9px] uppercase tracking-wide text-[#e08585]">
      <AlertTriangle className="size-3" /> Anchor review required
    </span>
  );
}
