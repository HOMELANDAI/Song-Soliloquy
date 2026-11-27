import { buildPoeticPictionSource, excerptSupport } from "../../poetic-piction/buildPoeticPictionSource";
import { indexedLyricLines } from "../../poetic-piction/anchors";
import { getFormat, PP, rhymeColor } from "../../poetic-piction/registry";
import type { PoeticPictionStudy } from "../../poetic-piction/types";
import { chamberFor } from "../../hall/chambers";
import type { HallRecord } from "../../hall/types";
import type { SceneRole } from "../../broadcast/sceneMap";
import type { OverlayKind, OverlayPayload, PayloadAnnotation, RevealLayer } from "./types";

/* Payload builders — read existing analysis only. Nothing is generated; missing material returns null. */

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
export const creditOf = (song: any) => ({ artist: str(song?.metadata?.artist) || str(song?.artist), song: str(song?.metadata?.song) || str(song?.title) });
const slugOf = (song: any) => str(song?.canonicalSlug) || str(song?.id);

export const DEFAULT_REVEAL: Record<RevealLayer, boolean> = { source: true, sound: false, meaning: false, connections: false, imagery: false, second: false, third: false, answer: false };

function base(kind: OverlayKind, id: string, label: string, role: SceneRole | undefined, extra: Partial<OverlayPayload> = {}): OverlayPayload {
  return { id, kind, label, role, reveal: { ...DEFAULT_REVEAL }, available: extra.lines?.length ? ["source"] : [], ...extra };
}

const splitBar = (bar: string) => bar.split(/\r?\n| \/ /).map((l) => l.trim()).filter(Boolean);

/** Exact phrase spans inside the given lines (first occurrence; overlaps dropped). */
function anchor(lines: string[], items: { line: string; phrase: string; layer: PayloadAnnotation["layer"]; color: string; label?: string }[]): PayloadAnnotation[] {
  const out: PayloadAnnotation[] = [];
  for (const it of items) {
    const li = lines.indexOf(it.line);
    if (li < 0 || !it.phrase) continue;
    const start = lines[li].indexOf(it.phrase);
    if (start < 0) continue;
    const end = start + it.phrase.length;
    if (out.some((o) => o.line === li && start < o.end && end > o.start)) continue;
    out.push({ line: li, start, end, layer: it.layer, color: it.color, label: it.label });
  }
  return out;
}

/** Lines of the source that contain an excerpt, verbatim (falls back to the excerpt split). */
function sourceLinesFor(song: any, excerpt: string): string[] {
  const lines = indexedLyricLines(song).map((l) => l.line);
  const parts = splitBar(excerpt);
  for (let i = 0; i + parts.length <= lines.length; i++) if (parts.every((p, k) => lines[i + k].includes(p))) return parts.map((_, k) => lines[i + k]);
  return parts;
}

function annotated(song: any, lines: string[]) {
  const src = buildPoeticPictionSource(song);
  const sup = excerptSupport(src, lines);
  const annotations = anchor(lines, [
    ...sup.figurative.map((f) => ({ line: f.line, phrase: f.phrase, layer: "meaning" as const, color: PP.figurative, label: f.type })),
    ...sup.entendres.map((e) => ({ line: e.line, phrase: e.phrase, layer: "entendre" as const, color: PP.entendre, label: (e.type || "entendre").replace(/_/g, " ") })),
  ]);
  const meanings = sup.entendres.flatMap((e) => e.meanings.map((m) => ({ layer: m.layer, text: `“${e.phrase}”: ${m.meaning}` })));
  return { annotations, meanings, sup };
}

function availableFrom(p: OverlayPayload): RevealLayer[] {
  const a = new Set<RevealLayer>();
  if (p.lines?.length) a.add("source");
  if (p.annotations?.some((x) => x.layer === "sound")) a.add("sound");
  if (p.annotations?.some((x) => x.layer === "meaning")) a.add("meaning");
  if (p.meanings?.some((m) => m.layer <= 1) || p.annotations?.some((x) => x.layer === "entendre")) a.add("meaning");
  if (p.connectors?.length || p.annotations?.some((x) => x.layer === "reference")) a.add("connections");
  if (p.images?.length) a.add("imagery");
  if (p.meanings?.some((m) => m.layer === 2)) a.add("second");
  if (p.meanings?.some((m) => m.layer >= 3)) a.add("third");
  if (p.guessAnswerLine !== undefined) a.add("answer");
  return [...a];
}
const finish = (p: OverlayPayload): OverlayPayload => ({ ...p, available: availableFrom(p) });

export const startingSoon = (song?: any): OverlayPayload =>
  base("starting-soon", "starting-soon", "Starting Soon", "starting-soon", { eyebrow: "Song Soliloquy", title: "Starting Soon", credit: song ? creditOf(song) : undefined });
export const breakScreen = (): OverlayPayload => base("break", "break", "Be Right Back", "be-right-back", { eyebrow: "Song Soliloquy", title: "Be Right Back" });
export const endingScreen = (song?: any): OverlayPayload =>
  base("ending", "ending", "Ending Screen", "ending-screen", { eyebrow: "Song Soliloquy", title: "Thanks for listening", credit: song ? creditOf(song) : undefined });
export const customCard = (title: string, body?: string): OverlayPayload =>
  base("custom", `custom-${Date.now().toString(36)}`, title || "Custom card", undefined, { title, body: body ? [body] : undefined });

export function titleCard(song: any): OverlayPayload {
  const c = creditOf(song);
  return base("title", `title-${slugOf(song)}`, "Song introduction", "main-breakdown", { eyebrow: "Now analyzing", title: c.song, credit: c });
}

export function lowerThird(song: any): OverlayPayload {
  const c = creditOf(song);
  return base("lower-third", `lt-${slugOf(song)}`, "Lower third", undefined, { title: c.song, credit: c, eyebrow: str(song?.metadata?.project) || undefined });
}

/** Song Context from factual metadata only. */
export function songContext(song: any): OverlayPayload | null {
  const m = song?.metadata ?? {};
  const rows = [
    m.producer && `Producer: ${m.producer}`,
    m.project && `Project: ${m.project}`,
    m.release_date && `Released: ${m.release_date}`,
    arr(m.main_themes).length && `Themes: ${arr(m.main_themes).slice(0, 4).join(", ")}`,
    m.overall_mood && `Mood: ${m.overall_mood}`,
  ].filter(Boolean) as string[];
  if (!rows.length) return null;
  return base("context", `context-${slugOf(song)}`, "Song Context", "main-breakdown", { eyebrow: "Song Context", title: creditOf(song).song, credit: creditOf(song), body: rows });
}

export function contextCards(song: any): OverlayPayload[] {
  return arr(song?.entertainment_layers?.context_cards)
    .filter((c) => c?.public_display && str(c.title))
    .map((c, i) => base("context-card", `cc-${slugOf(song)}-${i}`, `Context Card: ${c.title}`, "main-breakdown", {
      eyebrow: str(c.category) || "Context", title: str(c.title), credit: creditOf(song), body: [str(c.summary), str(c.why_it_matters)].filter(Boolean),
    }));
}

export function hottestBar(song: any): OverlayPayload | null {
  const hb = song?.hottest_bar;
  if (!str(hb?.bar)) return null;
  const lines = sourceLinesFor(song, hb.bar);
  const { annotations, meanings } = annotated(song, lines);
  return finish(base("hottest-bar", `hb-${slugOf(song)}`, "Hottest Bar", "hottest-bar", {
    eyebrow: "Hottest Bar", lines, credit: creditOf(song), score: typeof hb.score === "number" ? hb.score : null, scoreLabel: "Heat Score",
    body: [str(hb.why_it_wins)].filter(Boolean), annotations, meanings,
  }));
}

export function keyBar(song: any, i: number): OverlayPayload | null {
  const k = arr(song?.key_bars)[i];
  if (!str(k?.bar)) return null;
  const lines = sourceLinesFor(song, k.bar);
  const { annotations, meanings } = annotated(song, lines);
  return finish(base("key-bar", `kb-${slugOf(song)}-${i}`, `Key Bar ${i + 1}`, "key-bars", {
    eyebrow: `Key Bar ${i + 1}${str(k.theme) ? ` · ${k.theme}` : ""}`, lines, credit: creditOf(song), body: [str(k.why_important)].filter(Boolean), annotations, meanings,
  }));
}

/** Bar analysis entry (Bar Anatomy). */
export function barAnalysis(song: any, i: number): OverlayPayload | null {
  const b = arr(song?.bar_analysis)[i];
  if (!str(b?.bar)) return null;
  const lines = sourceLinesFor(song, b.bar);
  const { annotations, meanings } = annotated(song, lines);
  return finish(base("bar", `bar-${slugOf(song)}-${i}`, `Bar Anatomy · bar ${i + 1}`, "bar-anatomy", {
    eyebrow: "Bar Anatomy", lines, credit: creditOf(song), body: [str(b.breakdown), str(b.technical_notes)].filter(Boolean), annotations, meanings,
  }));
}

export function figurativeCard(song: any, i: number): OverlayPayload | null {
  const f = buildPoeticPictionSource(song).figurative[i];
  if (!f) return null;
  const lines = [f.line];
  return finish(base("figurative", `fig-${slugOf(song)}-${i}`, `Figurative: ${f.type || "device"}`, "lyrics-focus", {
    eyebrow: f.type || "Figurative language", lines, credit: creditOf(song), body: [f.meaning, f.whyItWorks].filter(Boolean),
    annotations: anchor(lines, [{ line: f.line, phrase: f.phrase, layer: "meaning", color: PP.figurative, label: f.type }]),
  }));
}

export function entendreCard(song: any, i: number): OverlayPayload | null {
  const e = buildPoeticPictionSource(song).entendres[i];
  if (!e) return null;
  const lines = [e.line];
  return finish(base("entendre", `ent-${slugOf(song)}-${i}`, `Entendre: “${e.phrase}”`, "meaning-layers", {
    eyebrow: (e.type || "Entendre").replace(/_/g, " "), lines, credit: creditOf(song),
    annotations: anchor(lines, [{ line: e.line, phrase: e.phrase, layer: "entendre", color: PP.entendre }]),
    meanings: e.meanings.map((m) => ({ layer: m.layer, text: m.meaning })),
  }));
}

export function notebookQuestion(song: any, i: number): OverlayPayload | null {
  const q = arr(song?.notebook_pack?.questions)[i];
  if (!str(q?.question)) return null;
  return base("question", `nq-${slugOf(song)}-${i}`, `NotebookLM: ${q.category ?? "Question"}`, "viewer-discussion", {
    eyebrow: `NotebookLM · ${q.category ?? "Question"}`, title: q.question, credit: creditOf(song),
  });
}

export function crossConnections(song: any): OverlayPayload | null {
  const c = arr(song?.connections).filter((n) => str(n?.label));
  if (!c.length) return null;
  return base("connections", `conn-${slugOf(song)}`, "Cross-song connections", "main-breakdown", {
    eyebrow: "Connections", title: creditOf(song).song, credit: creditOf(song), body: c.slice(0, 6).map((n) => `${n.label}${str(n.relation) ? ` — ${n.relation}` : ""}`),
  });
}

export function viewerDiscussion(song: any): OverlayPayload | null {
  const ve = song?.entertainment_layers?.viewer_engagement;
  const prompt = str(ve?.comment_prompt) || str(arr(song?.notebook_pack?.podcast_discussion_prompts)[0]);
  if (!prompt) return null;
  return base("discussion", `disc-${slugOf(song)}`, "Viewer discussion", "viewer-discussion", { eyebrow: "Viewer Discussion", title: prompt, credit: creditOf(song) });
}

export function foodForThought(song: any): OverlayPayload | null {
  const q = str(arr(song?.raw_notes?.questions_the_song_raises)[0]);
  if (!q) return null;
  return base("food-for-thought", `fft-${slugOf(song)}`, "Food for Thought", "viewer-discussion", { eyebrow: "Food for Thought", title: q, credit: creditOf(song) });
}

/** The Hall: stored record only — no rescoring. */
export function hallSpotlight(record: HallRecord): OverlayPayload {
  const chamber = chamberFor(record.approved_score);
  return base("hall", `hall-${record.exhibit_id}`, `The Hall: ${record.song}`, "the-hall", {
    eyebrow: `The Hall of Bars · ${chamber?.name ?? ""}`.trim(), lines: splitBar(record.lyric_excerpt), credit: { artist: record.artist, song: record.song },
    score: record.approved_score, scoreLabel: "Heat Score", body: [record.curator_rationale].filter(Boolean), available: ["source"],
  });
}

const FORMAT_ROLE: Record<string, SceneRole> = {
  "bar-anatomy": "bar-anatomy", "rhyme-map": "rhyme-map", "meaning-layers": "meaning-layers", "verse-atlas": "verse-atlas",
};

/**
 * Poetic Piction study → payload. Only accepted, still-anchored study data and
 * source-grounded analysis are used; the visual never becomes evidence.
 */
export function pictionStudy(song: any, study: PoeticPictionStudy): OverlayPayload | null {
  const lines = study.exactExcerpt?.length ? study.exactExcerpt : study.sourceLines?.map((l) => l.line) ?? [];
  if (!lines.length) return null;
  const ok = (x: { state?: string; anchorStatus?: string }) => x.state === "accepted" && x.anchorStatus !== "needs-reanchoring";
  const { annotations: analysisMarks, meanings } = annotated(song, lines);
  const soundMarks = anchor(lines, (study.soundSpans ?? []).filter(ok).map((s) => ({ line: s.line, phrase: s.phrase, layer: "sound" as const, color: rhymeColor(s.family), label: `Rhyme ${s.family}` })));
  const refMarks = anchor(lines, (study.references ?? []).filter((r) => r.verified).map((r) => ({ line: r.line, phrase: r.phrase, layer: "reference" as const, color: PP.connection, label: r.label })));
  const connectors = (study.connections ?? []).filter(ok).flatMap((c) => {
    const from = c.fromIndex !== undefined ? lines.indexOf(indexedLyricLines(song)[c.fromIndex]?.line ?? c.fromLine) : lines.indexOf(c.fromLine);
    const to = c.toIndex !== undefined ? lines.indexOf(indexedLyricLines(song)[c.toIndex]?.line ?? c.toLine) : lines.indexOf(c.toLine);
    return from >= 0 && to >= 0 ? [{ from, to, label: `${c.type}: ${c.explanation}` }] : [];
  });
  const images = (study.imageModules ?? []).filter((m) => ok(m) && m.imageUrl).map((m) => ({ src: m.imageUrl!, alt: m.label || m.interpretation || "Poetic Piction image" }));
  const format = getFormat(study.formatId);
  const p = base("piction", `pp-${study.id}`, `Poetic Piction: ${format?.name ?? study.formatId}`, FORMAT_ROLE[study.formatId] ?? "poetic-piction", {
    eyebrow: `Poetic Piction · ${format?.name ?? study.formatId}`, format: format?.name ?? study.formatId, lines, credit: creditOf(song),
    annotations: [...soundMarks, ...analysisMarks, ...refMarks], connectors, images, meanings,
    body: study.synthesis ? [study.synthesis] : undefined,
    // Guess the Bar: the final excerpt line is the answer, hidden until revealed.
    guessAnswerLine: study.formatId === "guess-the-bar" && lines.length > 1 ? lines.length - 1 : undefined,
  });
  return finish(p);
}

/** Image URLs a payload needs (preloaded before Take Live). */
export const assetsOf = (p: OverlayPayload | null) => (p?.images ?? []).map((i) => i.src);

/**
 * What a Browser Source may see. Unrevealed layers, unrevealed meanings and the
 * Guess the Bar answer are removed from the payload itself, not just hidden.
 */
export function toBroadcast(p: OverlayPayload | null): OverlayPayload | null {
  if (!p) return null;
  const r = p.reveal;
  const allow = (layer: PayloadAnnotation["layer"]) =>
    layer === "sound" ? r.sound : layer === "meaning" ? r.meaning : layer === "entendre" ? r.meaning || r.second : r.connections;
  let lines = r.source ? [...(p.lines ?? [])] : [];
  let annotations = r.source ? (p.annotations ?? []).filter((a) => allow(a.layer)) : [];
  if (p.guessAnswerLine !== undefined && !r.answer && lines[p.guessAnswerLine] !== undefined) {
    lines[p.guessAnswerLine] = "· · ·";
    annotations = annotations.filter((a) => a.line !== p.guessAnswerLine);
  }
  const meanings = (p.meanings ?? []).filter((m) => (m.layer <= 1 ? r.meaning : m.layer === 2 ? r.second : r.third));
  return {
    ...p,
    lines: lines.length ? lines : undefined,
    annotations,
    meanings,
    connectors: r.connections ? p.connectors : [],
    images: r.imagery ? p.images : [],
    guessAnswerLine: undefined,
  };
}
