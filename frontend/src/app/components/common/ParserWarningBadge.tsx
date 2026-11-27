import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { FloatingMenu } from "../ui/FloatingMenu";
import { cn } from "../ui/utils";

interface Props {
  warnings: string[];
  parseStatus?: string;
  lyricsLines?: number;
  barCards?: number;
  keyBars?: number;
  hasHottest?: boolean;
}

const STATUS_STYLE: Record<string, string> = {
  complete:      "text-emerald-400",
  partial:       "text-gold",
  metadata_only: "text-[#e08585]",
  failed:        "text-[#e08585]",
};

const RECOMMENDED: Record<string, string> = {
  complete:      "Content fully extracted. Verify a few key sections in SongDetail.",
  partial:       "Some sections were extracted. Re-upload with a structured song-soliloquy-json block for best results.",
  metadata_only: "Only metadata was detected. The full song page will be empty. Re-upload a complete Song Soliloquy breakdown file.",
  failed:        "Parser could not read this file. Try re-exporting from the Song Soliloquy engine with the JSON payload included.",
};

export function ParserWarningBadge({
  warnings, parseStatus, lyricsLines = 0, barCards = 0, keyBars = 0, hasHottest = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  if (!warnings?.length) return null;

  const isError   = parseStatus === "failed" || parseStatus === "metadata_only";
  const isWarning = parseStatus === "partial";

  return (
    <>
      <button
        ref={triggerRef}
        title="View parser warnings"
        aria-label={`${warnings.length} parser warning${warnings.length !== 1 ? "s" : ""} — click for details`}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); }}
        className={cn(
          "flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-meta text-[10px] transition-colors",
          isError   && "border-blood/40 text-[#e08585] bg-blood/10 hover:bg-blood/20",
          isWarning && "border-gold/40 text-gold bg-gold/10 hover:bg-gold/20",
          !isError && !isWarning && "border-smoke/30 text-smoke bg-smoke/8 hover:bg-smoke/15"
        )}
      >
        <AlertTriangle className="size-3 shrink-0" />
        {warnings.length}w
      </button>

      <FloatingMenu
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        menuWidth={340}
      >
        <div className="p-4">
          {/* Header */}
          <div className="mb-3 flex items-center justify-between">
            <p className="font-mono-meta text-[10px] uppercase tracking-[0.18em] text-[#e08585]">
              Parser Warnings
            </p>
            {parseStatus && (
              <span className={cn("font-mono-meta text-[10px]", STATUS_STYLE[parseStatus] ?? "text-smoke")}>
                {parseStatus.replace("_", " ")}
              </span>
            )}
          </div>

          {/* Section counts */}
          <div className="mb-3 grid grid-cols-2 gap-1.5">
            {[
              ["Lyrics lines", lyricsLines],
              ["Bar cards",    barCards],
              ["Key bars",     keyBars],
              ["Hottest bar",  hasHottest ? "✓" : "—"],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded border border-white/8 bg-black/30 px-2.5 py-1.5">
                <p className="font-mono-meta text-[9px] uppercase tracking-wider text-smoke/60">{label}</p>
                <p className={cn(
                  "font-mono-meta text-[12px]",
                  (val === 0 || val === "—") ? "text-smoke" : "text-emerald-400"
                )}>
                  {String(val)}
                </p>
              </div>
            ))}
          </div>

          {/* Warning list */}
          <div className="mb-3 max-h-44 space-y-1.5 overflow-y-auto">
            {warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 rounded-md border border-blood/20 bg-blood/8 px-2.5 py-2">
                <AlertTriangle className="mt-0.5 size-3 shrink-0 text-[#e08585]" />
                <p className="font-mono-meta text-[10px] leading-relaxed text-[#e08585]/90">{w}</p>
              </div>
            ))}
          </div>

          {/* Recommendation */}
          {parseStatus && RECOMMENDED[parseStatus] && (
            <div className="flex items-start gap-2 rounded-md border border-white/8 bg-white/[0.03] px-2.5 py-2">
              <Info className="mt-0.5 size-3 shrink-0 text-smoke/60" />
              <p className="font-mono-meta text-[10px] leading-relaxed text-smoke/80">
                {RECOMMENDED[parseStatus]}
              </p>
            </div>
          )}
        </div>
      </FloatingMenu>
    </>
  );
}
