import type { ParseResult } from "../../lib/parseAnalysis";

interface Props {
  rawText: string;
  parseResult: ParseResult;
}

export function RawFileInspector({ rawText, parseResult }: Props) {
  const lines = rawText.split("\n");

  // Build lookup sets for highlighting
  const acceptedTexts = new Set(parseResult.firstFiveAcceptedLines ?? []);
  const rejectedMap = new Map<string, string>(
    (parseResult.rejectedLyricsWithReasons ?? []).map((r) => [r.text, r.rule])
  );
  const headingLines = new Set<number>();
  // Approximate heading line detection
  lines.forEach((l, i) => { if (/^#{1,6}\s/.test(l)) headingLines.add(i); });

  return (
    <div className="rounded-xl border border-white/8 bg-black/40 overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
        <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
          Raw File Inspector
        </p>
        <span className="font-mono-meta text-[9px] text-smoke/60">
          {lines.length} lines · green = accepted lyric · red = rejected (with rule) · yellow = heading
        </span>
      </div>
      <div className="overflow-y-auto max-h-64 text-[10px] font-mono leading-relaxed p-1">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          const rejRule = rejectedMap.get(trimmed);
          const isAccepted = acceptedTexts.has(trimmed);
          const isHeading = headingLines.has(i);

          let bg = "";
          let textColor = "text-smoke/60";
          let title = "";

          if (isHeading) {
            bg = "bg-yellow-500/10";
            textColor = "text-yellow-300/80";
            title = "Section heading";
          } else if (rejRule) {
            bg = "bg-blood/15";
            textColor = "text-[#e08585]/80";
            title = `Rejected: ${rejRule}`;
          } else if (isAccepted) {
            bg = "bg-emerald-500/15";
            textColor = "text-emerald-300/90";
            title = "Accepted lyric line";
          }

          return (
            <div
              key={i}
              className={`flex gap-2 px-2 py-0.5 ${bg}`}
              title={title || undefined}
            >
              <span className="shrink-0 w-8 text-right text-smoke/30 select-none">{i + 1}</span>
              <span className={textColor}>{line || " "}</span>
              {rejRule && (
                <span className="ml-auto shrink-0 text-[#e08585]/60 italic">← {rejRule}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
