import { useState } from "react";
import { ChevronDown, Copy, BookOpen, Youtube, Layers } from "lucide-react";
import { cn } from "../ui/utils";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import type { FigurativeDevice, FigurativeDeviceType, FigurativeConfidence } from "../../data/types";

// ── Badges ────────────────────────────────────────────────────────────────────

const DEVICE_STYLE: Record<FigurativeDeviceType, string> = {
  metaphor:          "border-parchment/40 text-parchment bg-parchment/10",
  simile:            "border-parchment/30 text-parchment/80 bg-parchment/5",
  double_entendre:   "border-gold/50 text-gold bg-gold/12",
  triple_entendre:   "border-gold/60 text-gold-bright bg-gold/15",
  wordplay:          "border-steel/50 text-[#9fb4c9] bg-steel/15",
  pun:               "border-steel/40 text-[#9fb4c9]/80 bg-steel/10",
  idiom_flip:        "border-bronze/50 text-[#d3b57a] bg-bronze/10",
  symbolism:         "border-emerald-500/40 text-emerald-400 bg-emerald-500/8",
  imagery:           "border-white/20 text-smoke bg-white/5",
  personification:   "border-parchment/30 text-parchment/70 bg-parchment/5",
  allegory:          "border-parchment/35 text-parchment bg-parchment/8",
  callback:          "border-gold/30 text-gold/80 bg-gold/8",
  extended_metaphor: "border-parchment/50 text-parchment bg-parchment/12",
};

const DEVICE_LABEL: Record<FigurativeDeviceType, string> = {
  metaphor: "Metaphor", simile: "Simile", double_entendre: "Double Entendre",
  triple_entendre: "Triple Entendre", wordplay: "Wordplay", pun: "Pun",
  idiom_flip: "Idiom Flip", symbolism: "Symbolism", imagery: "Imagery",
  personification: "Personification", allegory: "Allegory", callback: "Callback",
  extended_metaphor: "Extended Metaphor",
};

const CONFIDENCE_STYLE: Record<FigurativeConfidence, string> = {
  possible:  "border-smoke/40 text-smoke bg-smoke/8",
  strong:    "border-gold/40 text-gold bg-gold/10",
  confirmed: "border-emerald-500/50 text-emerald-400 bg-emerald-500/10",
};
const CONFIDENCE_ICON: Record<FigurativeConfidence, string> = {
  possible: "○", strong: "◆", confirmed: "✓",
};

const YOUTUBE_STYLE = { low: "text-smoke", medium: "text-gold/70", high: "text-gold" } as const;
const YOUTUBE_LABEL = { low: "Low YT Value", medium: "Med YT Value", high: "High YT Value" } as const;

// ── Device card ───────────────────────────────────────────────────────────────

function DeviceCard({ device }: { device: FigurativeDevice }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-lg border border-white/8 bg-black/25 overflow-hidden">
      {/* header */}
      <button
        className="flex w-full items-start justify-between gap-3 px-4 py-3"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("rounded border px-1.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wide", DEVICE_STYLE[device.device_type])}>
            {DEVICE_LABEL[device.device_type]}
          </span>
          <span className={cn("rounded border px-1.5 py-0.5 font-mono-meta text-[10px]", CONFIDENCE_STYLE[device.confidence])}>
            {CONFIDENCE_ICON[device.confidence]} {device.confidence}
          </span>
          <span className={cn("font-mono-meta text-[10px]", YOUTUBE_STYLE[device.youtube_value])}>
            {YOUTUBE_LABEL[device.youtube_value]}
          </span>
        </div>
        <ChevronDown className={cn("mt-0.5 size-3.5 shrink-0 text-smoke transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-white/5 px-4 pb-4 pt-3 space-y-3">
          {/* highlighted phrase */}
          <blockquote className="border-l-2 border-gold pl-3 font-display text-sm italic text-offwhite">
            "{device.phrase}"
          </blockquote>

          <p className="text-sm text-smoke">{device.short_explanation}</p>

          {/* Metaphor breakdown */}
          {device.metaphor && (
            <div className="space-y-2 rounded-md border border-parchment/10 bg-parchment/5 p-3">
              <p className="font-mono-meta text-[10px] uppercase tracking-wider text-parchment">Metaphor Breakdown</p>
              {[
                ["Subject", device.metaphor.subject],
                ["Image / Vehicle", device.metaphor.image_or_vehicle],
                ["Shared Meaning", device.metaphor.shared_meaning],
                ["Emotional Function", device.metaphor.emotional_function],
                ...(device.metaphor.cultural_context ? [["Cultural Context", device.metaphor.cultural_context]] : []),
                ["Why It Works", device.metaphor.why_it_works],
              ].map(([k, v]) => (
                <div key={k}>
                  <span className="font-mono-meta text-[9px] uppercase tracking-wider text-parchment/60">{k}</span>
                  <p className="text-xs text-smoke leading-relaxed">{v}</p>
                </div>
              ))}
            </div>
          )}

          {/* Entendre layers */}
          {device.entendre_layers && device.entendre_layers.length > 0 && (
            <div className="space-y-2">
              {device.entendre_layers.map((layer) => (
                <div key={layer.layer_number} className="rounded-md border border-gold/12 bg-gold/5 p-3">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="font-display text-lg text-gold/40">{layer.layer_number}</span>
                    <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{layer.label}</span>
                    <span className="font-mono-meta text-[9px] text-smoke/60 ml-auto">{layer.interpretation_type}</span>
                  </div>
                  <p className="text-sm text-parchment leading-relaxed">{layer.meaning}</p>
                  {layer.evidence && (
                    <p className="mt-1 text-xs text-smoke/70 italic">{layer.evidence}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Why it hits */}
          {device.why_it_hits && (
            <div>
              <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-0.5">Why It Hits</p>
              <p className="text-sm text-smoke leading-relaxed">{device.why_it_hits}</p>
            </div>
          )}

          {/* tags */}
          {device.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {device.tags.map((t) => (
                <span key={t} className="rounded-full border border-white/10 px-2 py-0.5 font-mono-meta text-[9px] text-smoke/70">{t}</span>
              ))}
            </div>
          )}

          {/* actions */}
          <div className="flex flex-wrap gap-2 border-t border-white/5 pt-3">
            <button
              onClick={() => copyText(`${device.phrase}\n\n${device.short_explanation}`, "Figurative device copied")}
              className="flex items-center gap-1 font-mono-meta text-[10px] text-smoke hover:text-parchment"
            >
              <Copy className="size-3" /> Copy
            </button>
            <button
              onClick={() => toast.success("Added to YouTube script")}
              className="flex items-center gap-1 font-mono-meta text-[10px] text-smoke hover:text-gold"
            >
              <Youtube className="size-3" /> Add to Script
            </button>
            <button
              onClick={() => toast.success("Saved to Research Vault")}
              className="flex items-center gap-1 font-mono-meta text-[10px] text-smoke hover:text-parchment"
            >
              <BookOpen className="size-3" /> Save to Vault
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Panel (collapsible, inside BarCard) ───────────────────────────────────────

interface Props {
  devices: FigurativeDevice[];
  metaphorScore?: number;
  entendreScore?: number;
  wordplayDensity?: number;
}

export function FigurativeLanguagePanel({
  devices,
  metaphorScore = 0,
  entendreScore = 0,
  wordplayDensity = 0,
}: Props) {
  const [open, setOpen] = useState(false);

  const visible = devices.filter((d) =>
    d.youtube_value !== "low" || d.confidence !== "possible"
  );

  if (visible.length === 0 && metaphorScore === 0 && entendreScore === 0) {
    return null;
  }

  const hasFigurativeContent = visible.length > 0;

  return (
    <div className="border-t border-white/5">
      <button
        className="flex w-full items-center justify-between px-5 py-3 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-2">
          <Layers className="size-3.5 text-gold/70" />
          <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
            Figurative Language
          </span>
          {hasFigurativeContent && (
            <span className="rounded-full border border-gold/30 bg-gold/10 px-1.5 py-0.5 font-mono-meta text-[9px] text-gold">
              {visible.length}
            </span>
          )}
          {/* mini scores */}
          {metaphorScore > 0 && (
            <span className="font-mono-meta text-[9px] text-parchment/60">M:{metaphorScore}</span>
          )}
          {entendreScore > 0 && (
            <span className="font-mono-meta text-[9px] text-gold/60">E:{entendreScore}</span>
          )}
        </div>
        <ChevronDown className={cn("size-3.5 text-smoke transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="px-5 pb-4 space-y-3">
          {!hasFigurativeContent && (
            <p className="text-xs text-smoke/60 italic">No major figurative device detected for this bar.</p>
          )}
          {visible
            .sort((a, b) => a.display_priority - b.display_priority)
            .map((device) => (
              <DeviceCard key={device.id} device={device} />
            ))}
        </div>
      )}
    </div>
  );
}

// ── Export device type helpers for filters ────────────────────────────────────
export { DEVICE_LABEL, DEVICE_STYLE, CONFIDENCE_STYLE };
