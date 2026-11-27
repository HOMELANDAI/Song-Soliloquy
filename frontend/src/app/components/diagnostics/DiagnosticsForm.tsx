import { useMemo } from "react";
import { Loader2, Microscope, Square } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { cn } from "../ui/utils";
import { SCOPE_OPTIONS, type DiagnosticsInput, type DiagnosticsMetadataInput } from "../../lib/diagnostics/types";
import type { DiagnosticsProgress } from "../../lib/diagnostics/diagnosticsEngine";

const MAX_CHARS = 120_000;
const PLACEHOLDER = `[Verse 1]
Paste the lyrics exactly as written —
spelling, ad-libs and punctuation are locked as evidence.

[Hook]
Section headers in brackets become stable line IDs (V1.L01, HOOK.L02…).`;

const META_FIELDS: { key: keyof DiagnosticsMetadataInput; label: string; placeholder: string }[] = [
  { key: "project", label: "Project", placeholder: "Album or mixtape" },
  { key: "release_date", label: "Release date", placeholder: "YYYY-MM-DD" },
  { key: "producer", label: "Producer", placeholder: "Optional" },
  { key: "featured_artists", label: "Featured artists", placeholder: "Comma-separated" },
  { key: "version", label: "Version", placeholder: "e.g. Album version, Remix" },
];

/** Mirrors the server's section parsing so the count matches the lock. */
function previewLock(lyrics: string) {
  let sections = 0;
  let lines = 0;
  let open = false;
  for (const raw of lyrics.replace(/\r\n?/g, "\n").split("\n")) {
    const t = raw.trim();
    if (/^\[[^\]]+\]$/.test(t)) {
      open = false;
      continue;
    }
    if (!t) continue;
    if (!open) {
      sections++;
      open = true;
    }
    lines++;
  }
  return { sections, lines };
}

const STAGE_LABEL: Record<string, string> = {
  submitting: "Locking the source",
  queued: "Queued at the engine",
  in_progress: "Running the V2.0 diagnostic sweep",
};

export function DiagnosticsForm({
  value,
  onChange,
  onSubmit,
  onCancel,
  running,
  progress,
  elapsedMs,
  disabledReason,
}: {
  value: DiagnosticsInput;
  onChange: (next: DiagnosticsInput) => void;
  onSubmit: () => void;
  onCancel: () => void;
  running: boolean;
  progress: DiagnosticsProgress | null;
  elapsedMs: number;
  disabledReason: string | null;
}) {
  const preview = useMemo(() => previewLock(value.lyrics), [value.lyrics]);
  const tooLong = value.lyrics.length > MAX_CHARS;
  const setMeta = (key: keyof DiagnosticsMetadataInput, v: string) => onChange({ ...value, metadata: { ...value.metadata, [key]: v } });
  const invalidSingleLine = value.scope === "single_line" && preview.lines !== 1;
  const canSubmit = !running && !invalidSingleLine && preview.lines > 0 && !tooLong && !disabledReason;
  const mmss = `${Math.floor(elapsedMs / 60000)}:${String(Math.floor((elapsedMs % 60000) / 1000)).padStart(2, "0")}`;

  return (
    <form
      className="space-y-5 rounded-2xl border border-white/8 bg-card/60 p-6 backdrop-blur"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Primary recording artist</span>
          <Input value={value.metadata.artist} onChange={(e) => setMeta("artist", e.target.value)} placeholder="Optional — unknown stays unknown" disabled={running} />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Song</span>
          <Input value={value.metadata.song} onChange={(e) => setMeta("song", e.target.value)} placeholder="Optional" disabled={running} />
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Evaluated performer</span>
        <Input value={value.metadata.evaluated_performer ?? ""} onChange={(e) => setMeta("evaluated_performer", e.target.value)} placeholder="Optional, including a featured artist" maxLength={200} disabled={running} />
      </label>
      {invalidSingleLine && preview.lines > 0 && <p role="status" className="text-sm text-smoke">Single Line requires exactly one lyric line.</p>}
      <details className="group rounded-lg border border-white/8 bg-black/20 px-4 py-3">
        <summary className="cursor-pointer select-none font-mono-meta text-[10px] uppercase tracking-wider text-smoke marker:text-gold group-open:mb-3">
          More source details
        </summary>
        <div className="grid gap-4 sm:grid-cols-2">
          {META_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">{f.label}</span>
              <Input value={value.metadata[f.key]} onChange={(e) => setMeta(f.key, e.target.value)} placeholder={f.placeholder} disabled={running} />
            </label>
          ))}
        </div>
      </details>

      <div>
        <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Scope</span>
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-white/8 bg-black/30 p-1" role="radiogroup" aria-label="Scope">
          {SCOPE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={value.scope === o.value}
              disabled={running}
              onClick={() => onChange({ ...value, scope: o.value })}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                value.scope === o.value ? "bg-gold/15 text-gold" : "text-smoke hover:text-offwhite",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Lyrics</span>
        <Textarea
          value={value.lyrics}
          onChange={(e) => onChange({ ...value, lyrics: e.target.value })}
          placeholder={PLACEHOLDER}
          disabled={running}
          spellCheck={false}
          className="min-h-[22rem] resize-y font-mono text-[13px] leading-relaxed"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={cn("font-mono-meta text-[11px]", tooLong ? "text-[#f0a3a3]" : "text-smoke")}>
          {preview.sections} sections · {preview.lines} lines · {value.lyrics.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
        </span>
        {running ? (
          <Button type="button" variant="outline" className="gap-2 border-white/15" onClick={onCancel}>
            <Square className="size-3.5" /> Stop waiting
          </Button>
        ) : (
          <Button type="submit" size="lg" className="gap-2" disabled={!canSubmit}>
            <Microscope className="size-4" /> Analyze lyrics
          </Button>
        )}
      </div>

      {disabledReason && !running && <p className="text-sm text-amber-200">{disabledReason}</p>}

      {running && (
        <div className="flex items-center gap-3 rounded-lg border border-gold/25 bg-gold/5 px-4 py-3" role="status" aria-live="polite">
          <Loader2 className="size-4 animate-spin text-gold" />
          <div className="text-sm">
            <span className="text-offwhite">{STAGE_LABEL[progress?.stage ?? "submitting"] ?? progress?.stage}</span>
            <span className="ml-2 font-mono-meta text-[11px] text-smoke">
              {mmss}
              {progress?.source && ` · ${progress.source.total_line_count} lines locked`}
            </span>
          </div>
          <span className="ml-auto hidden text-xs text-smoke sm:block">A full song usually takes several minutes.</span>
        </div>
      )}
    </form>
  );
}
