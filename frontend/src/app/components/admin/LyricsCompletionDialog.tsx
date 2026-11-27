/**
 * Lyrics Completion Dialog — 6-step guided flow.
 * Paste → Parse → Auto-resolve → Phrase confirm → Validate → Save
 */
import { useEffect, useState } from "react";
import { X, ChevronRight, ChevronLeft, CheckCircle2, AlertTriangle, Loader2, FileText, Zap, Highlighter, ShieldCheck, Save } from "lucide-react";
import { Button } from "../ui/button";
import { cn } from "../ui/utils";
import { Z } from "../../lib/zIndex";
import { PhraseSelector } from "./PhraseSelector";
import { parsePastedLyrics, buildAnchorList, autoResolveAnchors, validateCompletion } from "../../lib/lyricsCompletion/lyricsParser";
import { appendActivity } from "../../lib/adminActivityLog";
import { getCurrentIdentifier } from "../../lib/permissions/permissionsStore";
import { saveUploadedSongAnalysis } from "../../lib/uploadedSongStore";
import type { SongAnalysis } from "../../data/types";
import type { StoredSong } from "../../lib/songTypes";
import type { WorkingLyricSection, AnchorEntry, DialogStep, LyricsCompletionDraft } from "../../lib/lyricsCompletion/lyricsCompletionTypes";

const DRAFT_KEY = (songId: string) => `ss.lyrics.completion.${songId}`;

const STEP_LABELS: Record<DialogStep, string> = {
  1: "Paste",
  2: "Parse",
  3: "Auto-resolve",
  4: "Confirm phrases",
  5: "Validate",
  6: "Save",
};
const STEP_ICONS: Record<DialogStep, React.ElementType> = {
  1: FileText, 2: Zap, 3: Zap, 4: Highlighter, 5: ShieldCheck, 6: Save,
};

// ── Helper: anchor counts ─────────────────────────────────────────────────────

function counts(anchors: AnchorEntry[]) {
  return {
    total:         anchors.length,
    resolved:      anchors.filter((a) => a.status === "auto_resolved" || a.status === "phrase_confirmed").length,
    needsPhrase:   anchors.filter((a) => a.status === "needs_phrase").length,
    unresolved:    anchors.filter((a) => a.status === "unresolved").length,
    confirmed:     anchors.filter((a) => a.status === "phrase_confirmed").length,
  };
}

// ── Main dialog ───────────────────────────────────────────────────────────────

interface Props {
  song: StoredSong & SongAnalysis;
  onClose: () => void;
  onComplete: (updated: StoredSong) => void;
}

export function LyricsCompletionDialog({ song, onClose, onComplete }: Props) {
  // ── Guard: must be an incomplete song record ────────────────────────────────
  const songTitle = song.title || song.metadata?.song || "Untitled";
  const songArtist = song.artist || song.metadata?.artist || "";
  const uploadDate = song.uploaded_at || song.createdAt?.slice(0, 10) || "unknown date";
  const isIncomplete = (song as any).export_status === "incomplete" ||
    ((song as any).missing_required_fields ?? []).some((f: string) => f.toLowerCase().includes("lyric")) ||
    !song.lyrics?.flatMap((s) => s.lines).length;

  if (!isIncomplete) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.78)", backdropFilter: "blur(8px)", zIndex: Z.modalBackdrop + 100 }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-card p-8 text-center" style={{ zIndex: Z.modal + 100 }}>
          <AlertTriangle className="mx-auto mb-4 size-8 text-gold" />
          <p className="font-display text-xl text-offwhite mb-3">No incomplete file found</p>
          <p className="text-sm text-smoke mb-5">
            No incomplete file was found to attach these lyrics to.
            This dialog can only be opened for songs missing lyrics content.
          </p>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    );
  }

  const [step, setStep] = useState<DialogStep>(1);
  const [pasted, setPasted] = useState("");
  const [sections, setSections] = useState<WorkingLyricSection[]>([]);
  const [anchors, setAnchors] = useState<AnchorEntry[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Load draft
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY(song.id));
      if (raw) {
        const draft: LyricsCompletionDraft = JSON.parse(raw);
        setPasted(draft.pastedText ?? "");
        setSections(draft.workingSections ?? []);
        setAnchors(draft.anchors ?? []);
        setStep(draft.step ?? 1);
      } else {
        // Pre-build anchors even before lyrics are pasted
        setAnchors(buildAnchorList(song));
      }
    } catch {}
  }, [song.id]);

  // Auto-save draft on every meaningful state change
  const saveDraft = (s = sections, a = anchors, p = pasted, st = step) => {
    const draft: LyricsCompletionDraft = {
      songId: song.id, step: st, pastedText: p,
      workingSections: s, anchors: a,
      savedAt: new Date().toISOString(), savedBy: getCurrentIdentifier(),
    };
    try { localStorage.setItem(DRAFT_KEY(song.id), JSON.stringify(draft)); } catch {}
  };

  // ── Step 2: Parse ───────────────────────────────────────────────────────────

  const doParse = () => {
    const parsed = parsePastedLyrics(pasted);
    setSections(parsed);
    setStep(3);
    saveDraft(parsed, anchors, pasted, 3);
  };

  // ── Step 3: Auto-resolve ────────────────────────────────────────────────────

  const doAutoResolve = () => {
    const resolved = autoResolveAnchors(anchors, sections);
    setAnchors(resolved);
    // If no anchors need phrases, jump to validate
    const hasPhraseWork = resolved.some((a) => a.status === "needs_phrase");
    const next: DialogStep = resolved.length === 0 ? 5 : (hasPhraseWork ? 4 : 5);
    setStep(next);
    saveDraft(sections, resolved, pasted, next);
  };

  // ── Step 4: Phrase selection ────────────────────────────────────────────────

  const confirmPhrase = (anchorId: string, phrase: string) => {
    setAnchors((prev) => {
      const updated = prev.map((a) =>
        a.id === anchorId ? { ...a, confirmedPhrase: phrase, status: "phrase_confirmed" as const } : a
      );
      saveDraft(sections, updated);
      return updated;
    });
  };

  // ── Step 5: Validate ────────────────────────────────────────────────────────

  const doValidate = () => {
    const result = validateCompletion(anchors, sections);
    setValidationErrors(result.errors);
    setStep(5);
    saveDraft(sections, anchors, pasted, 5);
  };

  // ── Step 6: Save ────────────────────────────────────────────────────────────

  const doSaveDraft = () => {
    saveDraft(sections, anchors, pasted, step);
    appendActivity({
      action: "song_updated",
      songId: song.id,
      songTitle: song.title || song.metadata?.song || "",
      details: `Lyrics completion draft saved by ${getCurrentIdentifier()} · ${counts(anchors).resolved}/${counts(anchors).total} anchors resolved`,
    });
    setSaveError(`Draft saved for "${songTitle}".`);
  };

  const doMarkComplete = async () => {
    const result = validateCompletion(anchors, sections);
    if (!result.valid) {
      setSaveError(`Cannot mark complete: ${result.errors.length} issue(s) remain.`);
      return;
    }
    setSaving(true);
    try {
      // Build the final LyricSection array from working sections
      const lyricSections = sections.map((ws) => ({
        section: ws.section,
        lines: ws.lines.map((l, i) => ({ id: `l-${i + 1}`, text: l.text })),
      }));

      const now = new Date().toISOString();
      const updated: StoredSong = {
        ...song,
        lyrics: lyricSections,
        parseStatus: "complete",
        parserWarnings: [],
        updatedAt: now,
      } as unknown as StoredSong;

      // Remove the missing_required_fields marker for lyrics
      const mrf = ((updated as any).missing_required_fields ?? []) as string[];
      (updated as any).missing_required_fields = mrf.filter((f) => !f.toLowerCase().includes("lyric"));
      (updated as any).export_status = "complete";
      (updated as any).lyrics_completed_by  = getCurrentIdentifier();
      (updated as any).lyrics_completed_at  = now;

      saveUploadedSongAnalysis(updated);

      appendActivity({
        action: "song_updated",
        songId: song.id,
        songTitle: song.title || song.metadata?.song || "",
        details: `Lyrics marked complete by ${getCurrentIdentifier()} · ${counts(anchors).confirmed} phrases confirmed · ${sections.flatMap((s) => s.lines).length} lines`,
      });

      // Clear draft and show specific success message before closing
      try { localStorage.removeItem(DRAFT_KEY(song.id)); } catch {}
      setSaveError(`"${songTitle}" is now complete.`);
      await new Promise((r) => setTimeout(r, 1200));
      onComplete(updated);
    } catch (e) {
      setSaveError(`Save failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const c = counts(anchors);
  const totalLines = sections.flatMap((s) => s.lines).length;
  const canMarkComplete = c.unresolved === 0 && c.needsPhrase === 0 && totalLines > 0;

  return (
    <div
      className="fixed inset-0 z-[1800] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.78)", backdropFilter: "blur(8px)", zIndex: Z.modalBackdrop + 100 }}
    >
      <div
        className="flex w-full max-w-3xl flex-col rounded-2xl border border-white/10 bg-card shadow-2xl"
        style={{ maxHeight: "92vh", zIndex: Z.modal + 100 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Completing analysis file</p>
            <h2 className="font-display text-lg text-offwhite truncate">
              "{songTitle}" — {songArtist}
            </h2>
            <p className="font-mono-meta text-[10px] text-smoke/60 mt-0.5">
              Uploaded {uploadDate} · missing: lyrics
            </p>
          </div>
          {/* Step indicator */}
          <div className="hidden items-center gap-1 sm:flex">
            {([1,2,3,4,5,6] as DialogStep[]).map((s) => {
              const Icon = STEP_ICONS[s];
              return (
                <div key={s} className={cn(
                  "flex size-7 items-center justify-center rounded-full font-mono-meta text-[10px] transition-colors",
                  s < step  ? "bg-emerald-500/20 text-emerald-400" :
                  s === step ? "bg-gold/20 text-gold ring-1 ring-gold/40" :
                               "bg-white/5 text-smoke/40"
                )}>
                  {s < step ? <CheckCircle2 className="size-3.5" /> : <Icon className="size-3.5" />}
                </div>
              );
            })}
          </div>
          <button onClick={onClose} className="ml-4 text-smoke hover:text-offwhite">
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Live counts bar */}
          {sections.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-4 rounded-lg border border-white/8 bg-black/20 px-4 py-2.5 font-mono-meta text-[11px]">
              <span className="text-smoke">{totalLines} lines parsed</span>
              {c.total > 0 && <>
                <span className="text-emerald-400">{c.resolved}/{c.total} anchors resolved</span>
                {c.needsPhrase > 0 && <span className="text-gold">{c.needsPhrase} need phrase</span>}
                {c.unresolved > 0  && <span className="text-[#e08585]">{c.unresolved} unresolved</span>}
              </>}
            </div>
          )}

          {/* ── Step 1: Paste ─────────────────────────────────────────────── */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-smoke">
                Paste the lyrics for <strong className="text-parchment">"{songTitle}"</strong> to
                complete this file's analysis. Keep section labels in brackets —{" "}
                <span className="text-parchment">[Verse 1]</span>,{" "}
                <span className="text-parchment">[Chorus]</span>,{" "}
                <span className="text-parchment">[Bridge]</span>, etc.
                Lines inside each section are numbered automatically starting at 1.
              </p>
              <textarea
                autoFocus
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder={"[Verse 1]\nLine one of the first verse.\nLine two of the first verse.\n\n[Chorus]\nChorus line one.\nChorus line two."}
                className="h-72 w-full resize-none rounded-xl border border-white/10 bg-black/30 p-4 font-mono-meta text-[12px] leading-relaxed text-offwhite placeholder:text-smoke/30 focus:outline-none focus:border-gold/40"
              />
              <p className="font-mono-meta text-[10px] text-smoke/50">
                {pasted.trim().split("\n").filter(Boolean).length} non-empty lines entered
              </p>
            </div>
          )}

          {/* ── Step 2: Parse preview ─────────────────────────────────────── */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-smoke">Review parsed structure before auto-resolve.</p>
              <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                {sections.map((sec, si) => (
                  <div key={`${si}-${sec.section}`} className="rounded-lg border border-white/8 bg-black/20 p-3">
                    <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold">{sec.section}</p>
                    {sec.lines.map((l) => (
                      <div key={l.lineNumber} className="flex gap-3 py-0.5 text-sm">
                        <span className="w-5 shrink-0 font-mono-meta text-[10px] text-smoke/40">{l.lineNumber}</span>
                        <span className="text-parchment">{l.text}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Step 3: Auto-resolve preview ─────────────────────────────── */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-smoke">
                {anchors.length === 0
                  ? "No position-referenced entries found in this song. Proceed to save."
                  : `Found ${anchors.length} position-referenced anchor(s). Click "Auto-resolve" to fill line text from the pasted lyrics.`}
              </p>
              {anchors.length > 0 && (
                <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  {anchors.map((a) => (
                    <div key={a.id} className="flex items-start gap-3 rounded-lg border border-white/8 bg-black/20 p-3 text-xs">
                      <span className="mt-0.5 shrink-0 rounded bg-white/8 px-1.5 py-0.5 font-mono-meta text-[9px] text-smoke">{a.kind}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-mono-meta text-[10px] text-gold truncate">{a.positionRef}</p>
                        {a.meaningGuide && <p className="text-smoke/70 truncate">{a.meaningGuide.slice(0, 80)}</p>}
                      </div>
                      <span className={cn("shrink-0 font-mono-meta text-[9px]",
                        a.status === "unresolved" ? "text-smoke/40" : "text-emerald-400"
                      )}>
                        {a.status === "unresolved" ? "pending" : "resolved"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Step 4: Phrase confirmation ───────────────────────────────── */}
          {step === 4 && (
            <div className="space-y-5">
              <p className="text-sm text-smoke">
                For each figurative/entendre anchor, highlight the exact phrase in the resolved line.
                The meaning text is shown as a guide — do not alter it.
              </p>
              {anchors.filter((a) => a.kind === "figurative" || a.kind === "entendre").length === 0 && (
                <p className="text-sm text-smoke/60 italic">No figurative/entendre anchors to confirm.</p>
              )}
              {anchors
                .filter((a) => a.kind === "figurative" || a.kind === "entendre")
                .map((a) => (
                  <div key={a.id} className={cn(
                    "rounded-xl border p-4 space-y-3",
                    a.status === "phrase_confirmed" ? "border-emerald-500/30 bg-emerald-500/5" :
                    a.status === "unresolved"       ? "border-blood/30 bg-blood/5" :
                                                      "border-gold/20 bg-black/20"
                  )}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{a.kind} · {a.label}</span>
                        <p className="font-mono-meta text-[10px] text-smoke/60 mt-0.5">{a.positionRef}</p>
                      </div>
                      <span className={cn("rounded-full border px-2 py-0.5 font-mono-meta text-[9px]",
                        a.status === "phrase_confirmed" ? "border-emerald-500/40 text-emerald-400" :
                        a.status === "unresolved"       ? "border-blood/40 text-[#e08585]" :
                                                          "border-gold/30 text-gold"
                      )}>
                        {a.status.replace("_", " ")}
                      </span>
                    </div>
                    {/* Meaning guide */}
                    <div className="rounded-md border border-white/8 bg-black/30 px-3 py-2">
                      <p className="font-mono-meta text-[10px] text-smoke/60 mb-1">Meaning guide (read-only)</p>
                      <p className="text-xs text-smoke">{a.meaningGuide || "—"}</p>
                    </div>
                    {/* Phrase selector */}
                    {a.resolvedLineText ? (
                      <PhraseSelector
                        lineText={a.resolvedLineText}
                        selectedPhrase={a.confirmedPhrase}
                        onPhraseSelect={(phrase) => confirmPhrase(a.id, phrase)}
                        disabled={a.status === "phrase_confirmed"}
                      />
                    ) : (
                      <p className="text-xs text-[#e08585]">{a.error ?? "Line could not be resolved."}</p>
                    )}
                  </div>
                ))}
            </div>
          )}

          {/* ── Step 5: Validate ─────────────────────────────────────────── */}
          {step === 5 && (
            <div className="space-y-4">
              <p className="text-sm text-smoke">Validation results before saving.</p>
              {validationErrors.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
                  <CheckCircle2 className="size-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="font-mono-meta text-[11px] text-emerald-400">All checks passed</p>
                    <p className="text-xs text-smoke mt-0.5">{totalLines} lines · {c.total} anchor(s) · {c.confirmed} phrase(s) confirmed</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-blood/30 bg-blood/8 p-4 space-y-2">
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="size-4 text-[#e08585] shrink-0" />
                    <p className="font-mono-meta text-[11px] text-[#e08585]">{validationErrors.length} issue(s) found</p>
                  </div>
                  {validationErrors.map((e, i) => (
                    <p key={i} className="text-xs text-[#e08585]/80">• {e}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Step 6: Save ─────────────────────────────────────────────── */}
          {step === 6 && (
            <div className="space-y-4">
              <p className="text-sm text-smoke">Review final counts and save.</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Lines parsed",   String(totalLines)],
                  ["Sections",       String(sections.length)],
                  ["Anchors total",  String(c.total)],
                  ["Resolved",       String(c.resolved)],
                  ["Phrases confirmed", String(c.confirmed)],
                  ["Unresolved",     String(c.unresolved)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-white/8 bg-black/20 px-3 py-2">
                    <p className="font-mono-meta text-[10px] text-smoke/60">{k}</p>
                    <p className="font-mono-meta text-sm text-offwhite">{v}</p>
                  </div>
                ))}
              </div>
              {saveError && (
                <p className={cn("font-mono-meta text-[11px]",
                  saveError.startsWith("Draft") ? "text-gold" : "text-[#e08585]"
                )}>
                  {saveError}
                </p>
              )}
              {!canMarkComplete && (
                <div className="flex items-center gap-2 rounded-md border border-blood/30 bg-blood/8 px-3 py-2">
                  <AlertTriangle className="size-4 text-[#e08585] shrink-0" />
                  <p className="text-xs text-[#e08585]">
                    {c.unresolved > 0 && `${c.unresolved} unresolved anchor(s). `}
                    {c.needsPhrase > 0 && `${c.needsPhrase} phrase(s) not yet selected. `}
                    {totalLines === 0 && "No lyrics parsed. "}
                    Resolve all items before marking complete.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/8 px-6 py-4">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button
                variant="ghost" size="sm"
                className="gap-1.5 text-smoke"
                onClick={() => setStep((s) => Math.max(1, s - 1) as DialogStep)}
              >
                <ChevronLeft className="size-4" /> Back
              </Button>
            )}
            {step === 6 && (
              <Button
                variant="ghost" size="sm"
                className="gap-1.5 text-smoke"
                onClick={doSaveDraft}
              >
                <Save className="size-4" /> Save draft
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="text-smoke" onClick={onClose}>
              Cancel
            </Button>

            {/* Primary action per step */}
            {step === 1 && (
              <Button size="sm" className="gap-1.5" disabled={!pasted.trim()} onClick={() => { doParse(); }}>
                Parse lyrics <ChevronRight className="size-4" />
              </Button>
            )}
            {step === 2 && (
              <Button size="sm" className="gap-1.5" onClick={() => setStep(3)}>
                Continue <ChevronRight className="size-4" />
              </Button>
            )}
            {step === 3 && (
              <Button size="sm" className="gap-1.5" onClick={doAutoResolve}>
                <Zap className="size-4" /> Auto-resolve anchors
              </Button>
            )}
            {step === 4 && (
              <Button size="sm" className="gap-1.5" onClick={() => { doValidate(); setStep(5); }}>
                Validate <ChevronRight className="size-4" />
              </Button>
            )}
            {step === 5 && (
              <Button size="sm" className="gap-1.5" onClick={() => setStep(6)}>
                Review &amp; save <ChevronRight className="size-4" />
              </Button>
            )}
            {step === 6 && (
              <Button
                size="sm"
                className="gap-1.5"
                disabled={!canMarkComplete || saving}
                onClick={doMarkComplete}
              >
                {saving
                  ? <><Loader2 className="size-4 animate-spin" /> Saving…</>
                  : <><CheckCircle2 className="size-4" /> Save &amp; mark complete</>}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
