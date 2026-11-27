import { useState } from "react";
import { CheckCircle2, XCircle, Copy, Check } from "lucide-react";
import { cn } from "../ui/utils";
import type { ParseResult } from "../../lib/parseAnalysis";
import type { StoredSong } from "../../lib/songTypes";

interface ContractItem {
  label: string;
  pass: boolean;
  detail?: string;
}

function buildContractItems(pr: ParseResult, song: StoredSong): ContractItem[] {
  return [
    {
      label: "Structured song-soliloquy-json payload present",
      pass: pr.structuredPayloadFound,
      detail: pr.structuredPayloadFound
        ? `schema_version: ${pr.schemaVersion ?? "missing"}`
        : "No machine-readable payload detected. Add a ```song-soliloquy-json block.",
    },
    {
      label: "Lyrics extracted",
      pass: pr.lyricsLinesDetected > 0,
      detail: pr.lyricsLinesDetected > 0
        ? `${pr.lyricsLinesDetected} line(s)`
        : "lyrics[] is empty or no Lyrics section found.",
    },
    {
      label: "Bar analysis cards present",
      pass: pr.barAnalysisCardsDetected > 0,
      detail: pr.barAnalysisCardsDetected > 0
        ? `${pr.barAnalysisCardsDetected} card(s)`
        : "bar_analysis[] is empty. Ensure BAR:/BREAKDOWN: blocks or ### Bar N headings.",
    },
    {
      label: "Key bars present",
      pass: pr.keyBarsDetected > 0,
      detail: pr.keyBarsDetected > 0
        ? `${pr.keyBarsDetected} key bar(s)`
        : "key_bars[] is empty.",
    },
    {
      label: "Hottest bar present",
      pass: pr.hottestBarDetected,
      detail: pr.hottestBarDetected ? `Score: ${song.hottest_bar?.score ?? 0}` : "hottest_bar is missing.",
    },
    {
      label: "NotebookLM content present",
      pass: pr.notebookLMSectionsDetected > 0,
      detail: pr.notebookLMSectionsDetected > 0
        ? `${pr.notebookLMSectionsDetected} section(s)`
        : "notebooklm_source_pack or notebooklm_questions is empty.",
    },
    {
      label: "YouTube-ready angle present",
      pass: pr.youtubeAngleDetected,
      detail: pr.youtubeAngleDetected ? "Detected" : "youtube_ready_angle is missing.",
    },
    {
      label: "SEO metadata present",
      pass: !!(song as any).seo?.title || !!(song.metadata?.song),
      detail: "seo.title or metadata.song present",
    },
  ];
}

function buildRegenerationRequest(song: StoredSong, items: ContractItem[]): string {
  const failed = items.filter((i) => !i.pass);
  const title = song.metadata?.song || song.title || "Unknown";
  const artist = song.metadata?.artist || song.artist || "Unknown";
  const lines = [
    `Song Soliloquy Export Regeneration Request`,
    ``,
    `Song: ${title}`,
    `Artist: ${artist}`,
    ``,
    `The following export contract items failed for this song:`,
    ...failed.map((f, i) => `  ${i + 1}. ${f.label}${f.detail ? ` — ${f.detail}` : ""}`),
    ``,
    `Please regenerate a complete Song Soliloquy export for this song that includes:`,
    ...(failed.find((f) => f.label.includes("payload")) ? ["- A complete song-soliloquy-json structured payload block"] : []),
    ...(failed.find((f) => f.label.includes("Lyrics")) ? ["- Full lyrics in the ## Lyrics section with [Section] markers"] : []),
    ...(failed.find((f) => f.label.includes("Bar analysis")) ? ["- Complete bar-analysis blocks (BAR:/BREAKDOWN:/DEEPER READ:/TECHNICAL NOTES:/WHY IT HITS:)"] : []),
    ...(failed.find((f) => f.label.includes("Key bars")) ? ["- Key Bars section with numbered entries"] : []),
    ...(failed.find((f) => f.label.includes("Hottest bar")) ? ["- Hottest Bar section with score, surface meaning, and hidden meaning"] : []),
    ...(failed.find((f) => f.label.includes("NotebookLM")) ? ["- NotebookLM Source Pack with narrator profile and discussion questions"] : []),
    ...(failed.find((f) => f.label.includes("YouTube")) ? ["- YouTube-Ready Angle with title, hook, and talking points"] : []),
    ``,
    `schema_version: "song-soliloquy/v1" is required in the payload.`,
  ];
  return lines.join("\n");
}

export function ExportContractCheck({ parseResult, song }: { parseResult: ParseResult; song: StoredSong }) {
  const [copied, setCopied] = useState(false);
  const items = buildContractItems(parseResult, song);
  const failCount = items.filter((i) => !i.pass).length;

  const handleCopy = async () => {
    const req = buildRegenerationRequest(song, items);
    try {
      await navigator.clipboard.writeText(req);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="rounded-xl border border-white/8 bg-black/30 p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">
          Export Contract Check
          <span className={cn("ml-2 font-normal", failCount === 0 ? "text-emerald-400" : "text-[#e08585]")}>
            {failCount === 0 ? "✓ All pass" : `${failCount} failure${failCount !== 1 ? "s" : ""}`}
          </span>
        </p>
        {failCount > 0 && (
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded border border-white/12 px-2.5 py-1 font-mono-meta text-[10px] text-smoke hover:border-gold/40 hover:text-parchment"
          >
            {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
            {copied ? "Copied!" : "Copy Regeneration Request"}
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <div key={item.label} className="flex items-start gap-2">
            {item.pass
              ? <CheckCircle2 className="size-3.5 shrink-0 mt-0.5 text-emerald-400" />
              : <XCircle className="size-3.5 shrink-0 mt-0.5 text-[#e08585]" />}
            <div>
              <span className={cn("font-mono-meta text-[11px]", item.pass ? "text-parchment" : "text-[#e08585]")}>
                {item.label}
              </span>
              {!item.pass && item.detail && (
                <p className="font-mono-meta text-[10px] text-smoke/70 mt-0.5">{item.detail}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
