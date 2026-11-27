import type { ReactNode } from "react";
import { cn } from "../ui/utils";
import type { BarType } from "../../data/types";

// Bar-type colour coding used consistently across lyrics, bar cards, and key bars.
export const BAR_TYPE_STYLE: Record<BarType, string> = {
  Emotional: "border-blood/40 text-[#e59a9a] bg-blood/10",
  Technical: "border-steel/60 text-[#9fb4c9] bg-steel/20",
  Philosophical: "border-gold/40 text-parchment bg-gold/10",
  "Street Wisdom": "border-bronze/50 text-[#d3b57a] bg-bronze/10",
  Punchline: "border-gold-bright/50 text-gold-bright bg-gold-bright/10",
  Narrative: "border-white/15 text-offwhite bg-white/5",
  "Cultural Reference": "border-emerald-deep/60 text-[#6fc0ac] bg-emerald-deep/20",
  "Religious Reference": "border-parchment/40 text-parchment bg-parchment/10",
  "Historical Reference": "border-steel/50 text-[#9fb4c9] bg-steel/15",
  "Personal Confession": "border-blood/40 text-[#e0a0a0] bg-blood/10",
};

interface TagProps {
  children: ReactNode;
  variant?: "default" | "mood" | "theme" | "outline";
  className?: string;
}

/** Generic pill for moods/themes. Use BarTypeTag for bar types. */
export function Tag({ children, variant = "default", className }: TagProps) {
  const styles: Record<string, string> = {
    default: "border-white/10 bg-white/5 text-smoke",
    mood: "border-gold/30 bg-gold/10 text-gold",
    theme: "border-parchment/30 bg-parchment/5 text-parchment",
    outline: "border-white/15 bg-transparent text-offwhite",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono-meta text-[11px] tracking-wide",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function BarTypeTag({ type }: { type: BarType }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wider",
        BAR_TYPE_STYLE[type]
      )}
    >
      {type}
    </span>
  );
}
