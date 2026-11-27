import { useCallback, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  RotateCcw,
  PenLine,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Progress } from "../ui/progress";
import { cn } from "../ui/utils";
import { parseAnalysisFile, PARSE_STAGES, type ParseResult } from "../../lib/parseAnalysis";
import { saveUploadedSongAnalysis } from "../../lib/uploadedSongStore";
import { replaceSong, permanentDeleteSong } from "../../lib/adminSongStore";
import { getSongDetailHref } from "../../lib/songLinks";
import { getAllSongAnalyses } from "../../lib/songResolver";
import { ReplaceModal } from "../admin/AdminModals";
import { ExportContractCheck } from "../upload/ExportContractCheck";
import { RawFileInspector } from "../upload/RawFileInspector";
import { EngineAnalysisPanel } from "../upload/EngineAnalysisPanel";
import { useAnalyses } from "../../store/AnalysisStore";
import { parsePastedLyrics } from "../../lib/lyricsCompletion/lyricsParser";
import { completeBreakdownWithLyrics, type CompletionResult } from "../../lib/lyricsCompletion/breakdownCompletion";
import type { StoredSong } from "../../lib/songTypes";

type Phase = "idle" | "uploading" | "parsing" | "preview" | "conflict" | "saving" | "error" | "success";

export function UploadPage() {
  const navigate = useNavigate();
  const { addAnalysis } = useAnalyses();
  const inputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageIndex, setStageIndex] = useState(-1);
  const [error, setError] = useState<string>("");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [result, setResult] = useState<StoredSong | null>(null);
  const [rawFileText, setRawFileText] = useState<string>("");
  const [conflictSong, setConflictSong] = useState<StoredSong | null>(null);
  const [fileName, setFileName] = useState("");

  // ── Inline lyrics completion state ────────────────────────────────────────────
  const lyricsFileRef = useRef<HTMLInputElement>(null);
  const [showLyricsPanel, setShowLyricsPanel] = useState(false);
  const [lyricsText, setLyricsText] = useState("");
  const [lyricsParseCount, setLyricsParseCount] = useState<number | null>(null);
  const [lyricsApplied, setLyricsApplied] = useState(false);
  const [completionResult, setCompletionResult] = useState<CompletionResult | null>(null);

  // ── Analyze New Song (engine, mode "full") ────────────────────────────────────
  const [showAnalyzeNew, setShowAnalyzeNew] = useState(false);

  /**
   * Persist a canonical song returned by the analysis engine as a DRAFT.
   * Preserves app-level identifiers, reuses the app's own save mechanism, and
   * never auto-publishes.
   */
  const saveEngineDraft = useCallback(
    async (canonicalSong: Record<string, any>, response?: { song?: unknown }) => {
      // Hard guard — never persist a draft from a failed analysis. A missing
      // song means the engine did not return a usable canonical result.
      if (!response?.song || !canonicalSong) {
        throw new Error(
          "Cannot save engine analysis draft because the analysis response contains no song."
        );
      }
      setPhase("saving");
      const merged = {
        ...(result ?? {}),
        ...canonicalSong,
        id: (result as any)?.id ?? canonicalSong.id,
        publication_status: (result as any)?.publication_status ?? "draft",
        uploaded_at: (result as any)?.uploaded_at ?? new Date().toISOString(),
      } as unknown as StoredSong;
      const saved = saveUploadedSongAnalysis(merged);
      await addAnalysis(saved).catch(() => {});
      setResult(saved);
      await new Promise((r) => setTimeout(r, 300));
      setPhase("success");
    },
    [result, addAnalysis]
  );

  const runPipeline = useCallback(
    async (file: File) => {
      setFileName(file.name);
      setError("");
      setPhase("uploading");
      setProgress(0);

      // uploading — waveform progress
      await new Promise<void>((resolve) => {
        let p = 0;
        const t = setInterval(() => {
          p += 8 + Math.random() * 12;
          setProgress(Math.min(100, p));
          if (p >= 100) {
            clearInterval(t);
            resolve();
          }
        }, 90);
      });

      // parse the file — returns a ParseResult with the song + detection counts
      let pr: ParseResult;
      try {
        // Keep a copy of raw text for the file inspector
        if (file.name.toLowerCase().match(/\.(md|txt|ssol)$/)) {
          try { setRawFileText(await file.text()); } catch { setRawFileText(""); }
        } else {
          setRawFileText("");
        }
        pr = await parseAnalysisFile(file);
      } catch (e) {
        setError(e instanceof Error ? e.message : "We couldn't read this file.");
        setPhase("error");
        return;
      }
      const parsed = pr.song;
      setParseResult(pr);

      // parsing — animated checklist
      setPhase("parsing");
      for (let i = 0; i < PARSE_STAGES.length; i++) {
        setStageIndex(i);
        await new Promise((r) => setTimeout(r, 380));
      }
      setStageIndex(PARSE_STAGES.length);

      // Conflict check: same canonicalSlug or artist+title as existing uploaded song
      const existing = getAllSongAnalyses().find((s) => {
        if ((s as StoredSong).isDemo) return false;
        const sameSlug = s.id === parsed.canonicalSlug;
        const sameArtistTitle =
          s.metadata?.artist?.toLowerCase() === parsed.artist?.toLowerCase() &&
          s.metadata?.song?.toLowerCase() === parsed.title?.toLowerCase();
        return sameSlug || sameArtistTitle;
      });

      if (existing && !(existing as StoredSong).isDemo) {
        setResult(parsed);
        setConflictSong(existing as StoredSong);
        setPhase("conflict");
      } else {
        // Show parse preview BEFORE saving — user confirms content is correct
        setResult(parsed);
        setPhase("preview");
      }
    },
    [] // addAnalysis not needed here — save happens on confirm
  );

  const confirmSave = useCallback(async () => {
    if (!result) return;
    setPhase("saving");
    const saved = saveUploadedSongAnalysis(result);
    await addAnalysis(saved).catch(() => {});
    setResult(saved);
    await new Promise((r) => setTimeout(r, 300));
    setPhase("success");
  }, [result, addAnalysis]);

  const confirmReplace = useCallback(async () => {
    if (!result || !conflictSong) return;
    setPhase("saving");
    const replaced = replaceSong(conflictSong.id, result);
    if (replaced) {
      await addAnalysis(replaced).catch(() => {});
      setResult(replaced);
    } else {
      const saved = saveUploadedSongAnalysis(result);
      await addAnalysis(saved).catch(() => {});
      setResult(saved);
    }
    await new Promise((r) => setTimeout(r, 300));
    setPhase("success");
  }, [result, conflictSong, addAnalysis]);

  const onFiles = (files: FileList | null) => {
    if (!files || !files[0]) return;
    // Full state reset between uploads — prevents any data from a previous
    // parse leaking into the next one.
    reset();
    runPipeline(files[0]);
  };

  const reset = () => {
    setPhase("idle");
    setProgress(0);
    setStageIndex(-1);
    setResult(null);
    setParseResult(null);
    setRawFileText("");
    setConflictSong(null);
    setError("");
    setFileName("");
    setShowLyricsPanel(false);
    setLyricsText("");
    setLyricsParseCount(null);
    setLyricsApplied(false);
    setCompletionResult(null);
  };

  /** Load lyrics from an uploaded .txt / .md file. */
  const onLyricsFile = async (files: FileList | null) => {
    if (!files?.[0]) return;
    try {
      const text = await files[0].text();
      setLyricsText(text);
      setLyricsParseCount(null);
    } catch { /* ignore */ }
  };

  /** Parse pasted lyrics, run the preserve-first completion pass, update state. */
  const applyLyrics = () => {
    if (!result || !lyricsText.trim()) return;
    const sections = parsePastedLyrics(lyricsText);
    const totalLines = sections.reduce((n, s) => n + s.lines.length, 0);
    if (totalLines === 0) { setLyricsParseCount(0); return; }

    // Convert WorkingLyricSection → LyricSection (id-keyed lines)
    const lyricSections = sections.map((ws) => ({
      section: ws.section,
      lines: ws.lines.map((l, i) => ({ id: `l-${i + 1}`, text: l.text })),
    }));

    // §9-10: preserve-first merge + anchor validation
    const cr = completeBreakdownWithLyrics(result, lyricSections);
    setResult(cr.song);
    setCompletionResult(cr);

    // Patch parseResult counts so ExportContractCheck re-evaluates
    if (parseResult) {
      setParseResult({
        ...parseResult,
        lyricsLinesDetected: cr.lyricsLineCount,
        hasCompleteContent:
          cr.lyricsLineCount > 0 &&
          (parseResult.barAnalysisCardsDetected > 0 || parseResult.keyBarsDetected > 0 ||
           cr.preservedBarAnalysisCount > 0),
      });
    }
    setLyricsParseCount(cr.lyricsLineCount);
    setLyricsApplied(true);
    setShowLyricsPanel(false);
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-16 md:py-24">
      <div className="mb-8 text-center">
        <div className="mb-3 flex items-center justify-center gap-2">
          <span className="h-px w-6 bg-gold/60" />
          <span className="font-mono-meta text-[11px] uppercase tracking-[0.25em] text-gold">
            Evidence intake
          </span>
          <span className="h-px w-6 bg-gold/60" />
        </div>
        <h1 className="font-display text-4xl text-offwhite md:text-5xl">Import a Breakdown</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-smoke">
          Upload the file produced by the Song Soliloquy engine and turn it into an interactive
          analysis page.
        </p>
      </div>

      <Card className="relative overflow-hidden border-gold/15 bg-card/70 p-6 backdrop-blur-xl md:p-8">
        <input
          ref={inputRef}
          type="file"
          accept=".json,.md,.txt,.docx,.pdf,.ssol"
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />

        <div>
          {phase === "idle" && (
            <Stage>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  onFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "group relative flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-16 text-center transition-all",
                  dragging
                    ? "border-gold bg-gold/10 shadow-[0_0_40px_rgba(201,164,76,0.25)]"
                    : "border-white/15 hover:border-gold/50 hover:bg-white/[0.02]"
                )}
              >
                {dragging && (
                  <div className="pointer-events-none absolute inset-0 opacity-20">
                    {[...Array(6)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute left-0 right-0 h-px bg-gold"
                        style={{ top: `${15 + i * 14}%` }}
                      />
                    ))}
                  </div>
                )}
                <div className="mb-4 flex size-16 items-center justify-center rounded-2xl border border-gold/30 bg-gold/10 text-gold transition-transform group-hover:scale-105">
                  <FileText className="size-8" />
                </div>
                <p className="font-display text-xl text-offwhite">
                  Drop your Song Soliloquy breakdown file here
                </p>
                <p className="mt-2 max-w-md text-sm text-smoke">
                  Upload lyrics, metadata, analysis, key bars, raw notes, and YouTube angles in
                  one package — or browse to select.
                </p>
                <span className="mt-5 inline-flex items-center gap-2 rounded-md border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold">
                  <UploadCloud className="size-4" /> Browse files
                </span>
                <p className="mt-5 font-mono-meta text-[11px] uppercase tracking-wider text-smoke/70">
                  .json · .md · .txt · .docx · .pdf · .ssol
                </p>
              </button>

              {/* ── Analyze New Song (engine, mode "full") ─────────────────── */}
              <div className="mt-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-white/8" />
                  <span className="font-mono-meta text-[10px] uppercase tracking-[0.2em] text-smoke/50">
                    or analyze from lyrics
                  </span>
                  <span className="h-px flex-1 bg-white/8" />
                </div>
                {!showAnalyzeNew ? (
                  <Button
                    variant="outline"
                    className="w-full gap-2 border-gold/30 text-parchment hover:bg-gold/10"
                    onClick={() => setShowAnalyzeNew(true)}
                  >
                    <PenLine className="size-4" /> Analyze New Song
                  </Button>
                ) : (
                  <EngineAnalysisPanel record={null} onSaveDraft={saveEngineDraft} />
                )}
              </div>
            </Stage>
          )}

          {phase === "uploading" && (
            <Stage>
              <div className="py-10 text-center">
                <Loader2 className="mx-auto mb-4 size-8 animate-spin text-gold" />
                <p className="font-display text-xl text-offwhite">Reading {fileName}…</p>
                <div className="mx-auto mt-6 max-w-md">
                  <Progress value={progress} className="h-2" />
                  <div className="mt-2 flex justify-between font-mono-meta text-[11px] text-smoke">
                    <span>Uploading signal</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                </div>
              </div>
            </Stage>
          )}

          {phase === "parsing" && (
            <Stage>
              <div className="py-6">
                <p className="mb-6 text-center font-display text-xl text-offwhite">
                  Building analysis map…
                </p>
                <ul className="mx-auto max-w-sm space-y-2.5">
                  {PARSE_STAGES.map((label, i) => {
                    const done = i < stageIndex;
                    const active = i === stageIndex;
                    return (
                      <li
                        key={label}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border px-4 py-2.5 transition-all",
                          done || active
                            ? "border-gold/30 bg-gold/5"
                            : "border-white/5 opacity-40"
                        )}
                      >
                        {done ? (
                          <CheckCircle2 className="size-4 text-gold" />
                        ) : active ? (
                          <Loader2 className="size-4 animate-spin text-gold" />
                        ) : (
                          <span className="size-4 rounded-full border border-white/20" />
                        )}
                        <span className="text-sm text-offwhite">{label} found</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Stage>
          )}

          {/* Conflict handled by ReplaceModal outside of Stage flow */}

          {(phase === "preview" || phase === "saving") && result && parseResult && (
            <Stage>
              <div className="py-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-display text-xl text-offwhite">
                    {phase === "saving" ? "Saving…" : "Upload Parse Preview"}
                  </p>
                  {parseResult.parseSource !== "metadata-only" && (
                    <span className={cn(
                      "rounded-full border px-2.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wider",
                      parseResult.parseSource === "structured-json"
                        ? "border-emerald-500/50 text-emerald-400 bg-emerald-500/10"
                        : "border-gold/40 text-gold bg-gold/10"
                    )}>
                      {parseResult.parseSource === "structured-json" ? "Structured JSON" : "Markdown extraction"}
                    </span>
                  )}
                </div>

                {/* Blocking warning: no content detected */}
                {!parseResult.hasCompleteContent && (
                  <div className="mb-4 rounded-xl border border-blood/30 bg-blood/10 p-4">
                    <p className="font-mono-meta text-[11px] uppercase tracking-wider text-[#e08585] mb-1">
                      Incomplete breakdown detected
                    </p>
                    <p className="text-sm text-[#e08585]/80">
                      The file metadata was detected, but the breakdown content was not extracted.
                      Review the raw file or upload a structured Song Soliloquy export with a{" "}
                      <code className="text-[9px]">```song-soliloquy-json</code> block.
                    </p>
                  </div>
                )}

                {/* Detection grid */}
                <div className="rounded-xl border border-white/8 bg-black/30 p-4 space-y-2.5 text-sm mb-4">
                  {[
                    ["Title",           result.title || result.metadata?.song || "—"],
                    ["Artist",          result.artist || result.metadata?.artist || "—"],
                    ["Producer",        result.metadata?.producer || "—"],
                    ["Project",         result.metadata?.project || "—"],
                    ["Release date",    result.metadata?.release_date || "—"],
                    ["Canonical slug",  result.canonicalSlug],
                  ].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[160px_1fr] gap-2">
                      <span className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke/60">{k}</span>
                      <span className="text-offwhite">{v}</span>
                    </div>
                  ))}
                  {/* File + payload meta */}
                  <div className="mt-2 border-t border-white/8 pt-2.5 space-y-2">
                    {[
                      ["File type",      parseResult.fileExtension || "unknown",   false],
                      ["Parse source",   parseResult.parseSource,                  false],
                      ["Structured payload", parseResult.structuredPayloadFound
                        ? (parseResult.structuredPayloadComplete ? "✓ Found & complete" : `⚠ Found (incomplete — missing: ${parseResult.structuredPayloadMissingFields?.join(", ")})`)
                        : "— Not found",
                        parseResult.structuredPayloadFound && parseResult.structuredPayloadComplete],
                      ["Schema version", parseResult.schemaVersion ?? "—",         false],
                    ].map(([k, v, ok]) => (
                      <div key={String(k)} className="grid grid-cols-[160px_1fr] gap-2">
                        <span className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke/60">{k}</span>
                        <span className={ok ? "text-emerald-400" : typeof ok === "boolean" && !ok ? "text-smoke" : "text-offwhite"}>
                          {String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {/* Content extraction counts */}
                  <div className="mt-2 border-t border-white/8 pt-2.5 space-y-2">
                    {[
                      ["Lyrics lines", parseResult.lyricsLinesDetected, parseResult.lyricsLinesDetected > 0],
                      ["Bar analysis cards", parseResult.barAnalysisCardsDetected, parseResult.barAnalysisCardsDetected > 0],
                      ["Key bars", parseResult.keyBarsDetected, parseResult.keyBarsDetected > 0],
                      ["Hottest bar", parseResult.hottestBarDetected ? "✓ Detected" : "— Not found", parseResult.hottestBarDetected],
                      ["NotebookLM sections", parseResult.notebookLMSectionsDetected, parseResult.notebookLMSectionsDetected > 0],
                      ["YouTube angle", parseResult.youtubeAngleDetected ? "✓ Detected" : "— Not found", parseResult.youtubeAngleDetected],
                      ["Parse status", result.parseStatus || "unknown", false],
                    ].map(([k, v, ok]) => (
                      <div key={String(k)} className="grid grid-cols-[160px_1fr] gap-2">
                        <span className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke/60">{k}</span>
                        <span className={ok ? "text-emerald-400" : typeof ok === "boolean" && !ok ? "text-smoke" : "text-offwhite"}>
                          {String(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Parser warnings */}
                {(result.parserWarnings?.length ?? 0) > 0 && (
                  <div className="mb-4 rounded-lg border border-blood/30 bg-blood/10 p-3">
                    <p className="font-mono-meta text-[10px] uppercase tracking-wider text-[#e08585] mb-2">
                      Parser warnings ({result.parserWarnings!.length})
                    </p>
                    {result.parserWarnings!.map((w, i) => (
                      <p key={i} className="text-xs text-[#e08585]/80 mb-1">{w}</p>
                    ))}
                  </div>
                )}

                {/* First extracted lyrics preview */}
                {(result.lyrics?.flatMap((s) => s.lines) ?? []).slice(0, 3).length > 0 && (
                  <div className="mb-4 rounded-lg border border-white/8 bg-black/30 p-3">
                    <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">First extracted lyrics</p>
                    {result.lyrics!.flatMap((s) => s.lines).slice(0, 3).map((l, i) => (
                      <p key={i} className="text-xs italic text-parchment mb-0.5">"{l.text}"</p>
                    ))}
                  </div>
                )}

                {/* Export Contract Check */}
                <ExportContractCheck parseResult={parseResult} song={result} />

                {/* Extraction diagnostics */}
                {parseResult.parseSource === "markdown" && (
                  <details className="mb-4 rounded-lg border border-white/8 bg-black/30 p-3">
                    <summary className="cursor-pointer font-mono-meta text-[10px] uppercase tracking-wider text-smoke hover:text-parchment">
                      Extraction diagnostics
                    </summary>
                    <div className="mt-3 space-y-1.5 font-mono-meta text-[10px]">
                      {[
                        ["Lyrics heading",         parseResult.detectedLyricsHeading ?? "not found"],
                        ["Lyrics start line",       parseResult.lyricsSectionStartLine >= 0 ? String(parseResult.lyricsSectionStartLine) : "—"],
                        ["Lyrics end line",         parseResult.lyricsSectionEndLine   >= 0 ? String(parseResult.lyricsSectionEndLine)   : "—"],
                        ["Accepted lyric lines",    String(parseResult.acceptedLyricLines ?? parseResult.lyricsLinesDetected)],
                        ["Rejected candidates",     String(parseResult.rejectedLyricCandidates?.length ?? 0)],
                        ["Bar analysis heading",    parseResult.detectedBarAnalysisHeading ?? "not found"],
                        ["Bar section start",       parseResult.barAnalysisSectionStartLine >= 0 ? String(parseResult.barAnalysisSectionStartLine) : "—"],
                        ["Bar extraction mode",     parseResult.barExtractionMode ?? "none"],
                        ["Bar headings found",      String(parseResult.barHeadingsFound ?? 0)],
                        ["BAR labels found",        String(parseResult.barLabelsFoundCount)],
                        ["BREAKDOWN labels found",  String(parseResult.breakdownLabelsFoundCount)],
                      ].map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[220px_1fr] gap-1">
                          <span className="text-smoke/60">{k}</span>
                          <span className={v === "not found" || v === "0" ? "text-smoke" : "text-parchment"}>{v}</span>
                        </div>
                      ))}

                      {/* First 5 accepted lyric lines */}
                      {(parseResult.firstFiveAcceptedLines?.length ?? 0) > 0 && (
                        <div className="mt-2">
                          <p className="text-emerald-400 mb-1">First accepted lyric lines</p>
                          {parseResult.firstFiveAcceptedLines!.map((l, i) => (
                            <p key={i} className="text-emerald-300/70 text-[9px] mb-0.5 italic">"{l.slice(0, 100)}"</p>
                          ))}
                        </div>
                      )}

                      {/* Rejected candidates with rules */}
                      {(parseResult.rejectedLyricsWithReasons?.length ?? 0) > 0 && (
                        <div className="mt-2">
                          <p className="text-[#e08585] mb-1">
                            Rejected candidates ({parseResult.rejectedLyricsWithReasons!.length}) — with rule
                          </p>
                          {parseResult.rejectedLyricsWithReasons!.slice(0, 5).map((r, i) => (
                            <div key={i} className="text-[9px] mb-1 flex gap-2">
                              <span className="text-smoke/50 shrink-0">L{r.lineNumber}</span>
                              <span className="text-[#e08585]/70 italic flex-1">"{r.text.slice(0, 80)}"</span>
                              <span className="text-smoke/50 shrink-0">{r.rule}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* First detected bars */}
                      {(parseResult.firstThreeDetectedBars?.length ?? 0) > 0 && (
                        <div className="mt-2">
                          <p className="text-gold mb-1">First detected bars</p>
                          {parseResult.firstThreeDetectedBars!.map((b, i) => (
                            <p key={i} className="text-parchment italic text-[9px] mb-0.5">"{b.slice(0, 80)}"</p>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                )}

                {/* Raw File Inspector */}
                {rawFileText && (
                  <details className="mb-4">
                    <summary className="cursor-pointer font-mono-meta text-[10px] uppercase tracking-wider text-smoke hover:text-parchment mb-2">
                      View Raw File
                    </summary>
                    <RawFileInspector rawText={rawFileText} parseResult={parseResult} />
                  </details>
                )}

                {/* ── Lyrics Completion Panel (§4-5) ───────────────────── */}
                {!lyricsApplied && parseResult.lyricsLinesDetected === 0 && (
                  <div className="mb-4 rounded-xl border border-gold/20 bg-gold/[0.04] overflow-hidden">
                    {/* Toggle header */}
                    <button
                      onClick={() => setShowLyricsPanel((v) => !v)}
                      className="flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-gold/8"
                    >
                      <PenLine className="size-4 text-gold shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-mono-meta text-[11px] text-gold uppercase tracking-wider">
                          Complete Breakdown — Add Lyrics
                        </p>
                        <p className="font-mono-meta text-[10px] text-smoke/60 mt-0.5">
                          Lyrics are missing. Existing analysis will be preserved exactly.
                        </p>
                      </div>
                      {showLyricsPanel
                        ? <ChevronUp className="size-4 text-smoke/50 shrink-0" />
                        : <ChevronDown className="size-4 text-smoke/50 shrink-0" />}
                    </button>

                    {showLyricsPanel && (
                      <div className="border-t border-gold/15 px-4 pb-5 pt-4 space-y-4">
                        {/* Breakdown Detected summary (§5) */}
                        <div className="rounded-lg border border-white/8 bg-black/30 overflow-hidden">
                          <div className="border-b border-white/8 bg-black/20 px-3 py-2">
                            <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                              Breakdown Detected
                            </p>
                            <p className="font-mono-meta text-[11px] text-offwhite mt-0.5">
                              {result.title || result.metadata?.song || "Untitled"}{" "}
                              <span className="text-smoke">—</span>{" "}
                              {result.artist || result.metadata?.artist || "Unknown Artist"}
                            </p>
                          </div>
                          <div className="divide-y divide-white/5">
                            {([
                              ["Metadata",        !!(result.metadata?.song), ""],
                              ["Bar Analysis",    (result.bar_analysis?.length ?? 0) > 0,
                               result.bar_analysis?.length ? `${result.bar_analysis.length} cards` : ""],
                              ["Key Bars",        (result.key_bars?.length ?? 0) > 0,
                               result.key_bars?.length ? `${result.key_bars.length} bars` : ""],
                              ["Hottest Bar",     !!result.hottest_bar?.bar, ""],
                              ["NotebookLM",      !!(result as any).notebook_pack,
                               (result as any).notebook_pack?.questions?.length
                                 ? `${(result as any).notebook_pack.questions.length} questions` : ""],
                              ["YouTube Angle",   !!(result as any).youtube_ready_angle?.best_youtube_title, ""],
                              ["Lyrics",          false, "Missing"],
                            ] as [string, boolean, string][]).map(([label, found, detail]) => (
                              <div key={label} className="flex items-center gap-3 px-3 py-1.5 font-mono-meta text-[11px]">
                                <span className={found ? "text-emerald-400" : "text-[#e08585]"}>
                                  {found ? "✓" : "×"}
                                </span>
                                <span className="flex-1 text-smoke">{label}</span>
                                <span className={found ? "text-parchment/70" : "text-[#e08585]/70"}>
                                  {detail || (found ? "Found" : "Missing")}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="border-t border-white/8 px-3 py-2">
                            <p className="font-mono-meta text-[10px] text-smoke/60">
                              This breakdown can be completed by adding the lyrics.{" "}
                              <strong className="text-parchment">Existing analysis will not be replaced.</strong>
                            </p>
                          </div>
                        </div>

                        {/* Paste area */}
                        <div>
                          <p className="mb-2 font-mono-meta text-[11px] text-gold uppercase tracking-wider">
                            Paste Lyrics
                          </p>
                          <p className="mb-2 text-xs text-smoke">
                            Use <span className="text-parchment">[Section Name]</span> labels —{" "}
                            <span className="text-parchment">[Verse 1]</span>,{" "}
                            <span className="text-parchment">[Chorus]</span>,{" "}
                            <span className="text-parchment">[Verse 1: Artist]</span>, etc.
                            Unlabelled text is stored as a single section.
                          </p>
                          <textarea
                            autoFocus
                            value={lyricsText}
                            onChange={(e) => { setLyricsText(e.target.value); setLyricsParseCount(null); }}
                            placeholder={"Paste the complete song lyrics here...\n\n[Verse 1]\nFirst line.\nSecond line.\n\n[Chorus]\nChorus line one."}
                            className="h-56 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono-meta text-[12px] leading-relaxed text-offwhite placeholder:text-smoke/30 focus:outline-none focus:border-gold/40"
                          />
                          <p className="mt-1.5 font-mono-meta text-[10px] text-smoke/50">
                            {lyricsText.trim().split("\n").filter(Boolean).length} non-empty lines
                            {lyricsParseCount === 0 && (
                              <span className="ml-2 text-[#e08585]">— no lyrics detected, check formatting</span>
                            )}
                          </p>
                        </div>

                        {/* Upload lyrics file */}
                        <div>
                          <p className="mb-1.5 font-mono-meta text-[11px] text-gold uppercase tracking-wider">
                            Upload Lyrics
                          </p>
                          <input
                            ref={lyricsFileRef}
                            type="file"
                            accept=".txt,.md,.ssol"
                            className="hidden"
                            onChange={(e) => onLyricsFile(e.target.files)}
                          />
                          <button
                            onClick={() => lyricsFileRef.current?.click()}
                            className="flex items-center gap-2 rounded-md border border-white/12 bg-white/[0.03] px-3 py-2 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/30 hover:text-parchment"
                          >
                            <ArrowRight className="size-3.5 rotate-90" />
                            Choose .txt or .md file…
                          </button>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Button
                            className="gap-1.5"
                            disabled={!lyricsText.trim()}
                            onClick={applyLyrics}
                          >
                            <CheckCircle2 className="size-4" /> Add Lyrics &amp; Complete Breakdown
                          </Button>
                          <Button
                            variant="outline"
                            className="gap-1.5 border-white/15 text-smoke hover:bg-white/5"
                            onClick={confirmSave}
                            disabled={phase === "saving"}
                          >
                            Import as Incomplete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Completion Result Summary (§26-27) ───────────────────── */}
                {lyricsApplied && completionResult && (
                  <div className={cn(
                    "mb-4 rounded-xl border overflow-hidden",
                    completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length === 0
                      ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                      : "border-gold/25 bg-gold/[0.05]"
                  )}>
                    <div className="px-4 py-3 border-b border-white/8">
                      <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                        {completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length === 0
                          ? "Breakdown Completed"
                          : "Lyrics Added — Review Needed"}
                      </p>
                    </div>
                    <div className="divide-y divide-white/5 font-mono-meta text-[11px]">
                      {[
                        ["Lyrics",              `Added (${completionResult.lyricsLineCount} lines)`,             true],
                        ["Bar Analysis",        completionResult.preservedBarAnalysisCount > 0
                                                  ? `${completionResult.preservedBarAnalysisCount} preserved`
                                                  : "None in file",
                                                completionResult.preservedBarAnalysisCount > 0],
                        ["Key Bars",            (result?.key_bars?.length ?? 0) > 0
                                                  ? `${result!.key_bars.length} preserved`
                                                  : "None in file",
                                                (result?.key_bars?.length ?? 0) > 0],
                        ["Hottest Bar",         result?.hottest_bar?.bar ? "Preserved" : "None in file",
                                                !!result?.hottest_bar?.bar],
                        ["Anchor Repairs",      String(completionResult.repairedAnchors),
                                                completionResult.repairedAnchors >= 0],
                        ["Warnings",            String(completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length),
                                                completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length === 0],
                      ].map(([label, value, ok]) => (
                        <div key={String(label)} className="flex items-center gap-3 px-4 py-1.5">
                          <span className={ok ? "text-emerald-400" : "text-[#e08585]"}>
                            {ok ? "✓" : "⚠"}
                          </span>
                          <span className="flex-1 text-smoke">{label}</span>
                          <span className={ok ? "text-parchment" : "text-gold"}>{value}</span>
                        </div>
                      ))}
                    </div>

                    {/* Anchor warnings detail */}
                    {completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length > 0 && (
                      <div className="px-4 py-3 border-t border-white/8 space-y-1.5">
                        <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">
                          Quote anchors requiring review
                        </p>
                        {completionResult.warnings
                          .filter(w => w.code !== "MISSING_REQUIRED_FIELD")
                          .map((w, i) => (
                            <p key={i} className="font-mono-meta text-[10px] text-[#e08585]/80">
                              <span className="text-smoke/50 mr-1">{w.code}</span>
                              {w.message}
                            </p>
                          ))}
                      </div>
                    )}

                    {/* Status badge + edit link */}
                    <div className="border-t border-white/8 px-4 py-2.5 flex items-center justify-between">
                      <span className={cn(
                        "font-mono-meta text-[10px] uppercase tracking-wider",
                        (result as any)?.export_status === "complete" ? "text-emerald-400" : "text-gold"
                      )}>
                        Status: {((result as any)?.export_status ?? "incomplete").toUpperCase()}
                      </span>
                      <button
                        onClick={() => { setLyricsApplied(false); setCompletionResult(null); setShowLyricsPanel(true); }}
                        className="font-mono-meta text-[10px] text-smoke/60 hover:text-smoke underline"
                      >
                        Edit lyrics
                      </button>
                    </div>
                  </div>
                )}

                {/* ── Engine analysis (auto mode: complete / validate) ──────── */}
                <EngineAnalysisPanel
                  record={result as unknown as Record<string, any>}
                  onSaveDraft={saveEngineDraft}
                />

                {/* ── Action buttons ────────────────────────────────────────── */}
                <div className="flex flex-wrap gap-3">
                  {parseResult.hasCompleteContent || lyricsApplied ? (
                    <Button className="gap-2" disabled={phase === "saving"} onClick={confirmSave}>
                      {phase === "saving"
                        ? <><Loader2 className="size-4 animate-spin" /> Saving…</>
                        : <><CheckCircle2 className="size-4" />
                            {lyricsApplied ? "Import Breakdown" : "Save Complete Analysis"}</>}
                    </Button>
                  ) : null}
                  {!lyricsApplied && !parseResult.hasCompleteContent && (
                    <Button
                      variant="outline"
                      className="gap-2 border-gold/30 text-parchment hover:bg-gold/10"
                      disabled={phase === "saving"}
                      onClick={confirmSave}
                    >
                      {phase === "saving"
                        ? <><Loader2 className="size-4 animate-spin" /> Saving…</>
                        : "Save as Partial Metadata Only"}
                    </Button>
                  )}
                  {lyricsApplied && completionResult && completionResult.warnings.filter(w => w.code !== "MISSING_REQUIRED_FIELD").length > 0 && (
                    <Button
                      variant="outline"
                      className="gap-2 border-white/15 text-smoke hover:bg-white/5"
                      disabled={phase === "saving"}
                      onClick={confirmSave}
                    >
                      Import as Incomplete
                    </Button>
                  )}
                  <Button variant="ghost" className="text-smoke" onClick={reset} disabled={phase === "saving"}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Stage>
          )}

          {phase === "error" && (
            <Stage>
              <div className="py-10 text-center">
                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-blood/50 bg-blood/15 text-[#e08585]">
                  <AlertTriangle className="size-7" />
                </div>
                <p className="font-display text-xl text-offwhite">We couldn't read this file.</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-smoke">{error}</p>
                <p className="mt-1 text-xs text-smoke/70">
                  Try uploading a JSON, Markdown, TXT, DOCX, or PDF export.
                </p>
                <Button className="mt-6 gap-2" variant="outline" onClick={reset}>
                  <RotateCcw className="size-4" /> Try again
                </Button>
              </div>
            </Stage>
          )}

          {phase === "success" && result && (
            <Stage>
              <div className="py-8 text-center">
                <motion.div
                  className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10 text-gold"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                >
                  <CheckCircle2 className="size-9" />
                </motion.div>
                <p className="font-display text-2xl text-offwhite">Analysis imported successfully.</p>
                <p className="mt-2 text-sm text-smoke">
                  {result.metadata.song} — {result.metadata.artist}
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <Button className="gap-2" onClick={() => navigate(getSongDetailHref(result))}>
                    View Song Page <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    className="border-gold/30 text-parchment hover:bg-gold/10"
                    onClick={() => navigate(getSongDetailHref(result))}
                  >
                    Edit Metadata
                  </Button>
                  <Button variant="ghost" className="text-smoke" onClick={reset}>
                    Upload Another
                  </Button>
                </div>
              </div>
            </Stage>
          )}
        </div>
      </Card>

      {/* Conflict / Replace modal — shown outside the Card flow */}
      {phase === "conflict" && result && conflictSong && (
        <ReplaceModal
          existing={conflictSong}
          incoming={result}
          open
          onReplace={() => { confirmReplace(); }}
          onSaveNew={() => { setPhase("preview"); setConflictSong(null); }}
          onCancel={reset}
          onPermanentDeleteThenImport={conflictSong.status === "deleted" ? async () => {
            // Wipe the trashed record, then save the new upload fresh
            permanentDeleteSong(conflictSong.id);
            setConflictSong(null);
            setPhase("saving");
            const saved = saveUploadedSongAnalysis(result);
            await addAnalysis(saved).catch(() => {});
            setResult(saved);
            await new Promise((r) => setTimeout(r, 300));
            setPhase("success");
          } : undefined}
        />
      )}
    </div>
  );
}

function Stage({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  );
}
