import type { ReactNode } from "react";
import { cn } from "../ui/utils";
import { anchorLabel } from "../../lib/diagnostics/anchorText";
import type { Anchor, Confidence } from "../../lib/diagnostics/types";

type Tone = "gold" | "ok" | "warn" | "bad" | "muted";
const TONE: Record<Tone, string> = {
  gold: "border-gold/40 bg-gold/10 text-gold",
  ok: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  warn: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  bad: "border-[#e08585]/40 bg-[#e08585]/10 text-[#f0a3a3]",
  muted: "border-white/10 bg-white/5 text-smoke",
};

export function Pill({ tone = "muted", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono-meta text-[10px] uppercase tracking-wider",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const CONFIDENCE_TONE: Record<Confidence, Tone> = { high: "ok", medium: "warn", low: "muted" };

export function ConfidencePill({ value }: { value: Confidence }) {
  return <Pill tone={CONFIDENCE_TONE[value]}>{value} confidence</Pill>;
}

const STATUS_TONE: Record<string, Tone> = {
  supported: "ok",
  possible: "warn",
  unresolved: "muted",
  verified: "ok",
  user_supplied: "gold",
  unverified: "warn",
  provisional_text_only: "warn",
  recording_verified: "ok",
};
export function StatusPill({ value }: { value: string }) {
  return <Pill tone={STATUS_TONE[value] ?? "muted"}>{value.replace(/_/g, " ")}</Pill>;
}

/** Exact anchored excerpt(s) with their stable line IDs. */
export function AnchorQuote({ anchors, size = "md" }: { anchors: Anchor[]; size?: "md" | "lg" }) {
  return (
    <figure>
      <blockquote
        className={cn(
          "border-l-2 border-gold pl-3 font-display leading-snug text-offwhite",
          size === "lg" ? "text-2xl md:text-3xl" : "text-lg",
        )}
      >
        {anchors.map((a, i) => (
          <span key={`${a.line_id}-${i}`} className="block">
            {a.phrase}
          </span>
        ))}
      </blockquote>
      <figcaption className="mt-1.5 pl-3 font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
        {anchorLabel(anchors)}
      </figcaption>
    </figure>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  if (children == null || children === "") return null;
  return (
    <div>
      <div className="mb-1 font-mono-meta text-[10px] uppercase tracking-wider text-gold/80">{label}</div>
      <div className="text-sm leading-relaxed text-parchment/90">{children}</div>
    </div>
  );
}

export function ReportSection({ id, eyebrow, title, count, children }: { id: string; eyebrow: string; title: string; count?: number; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-32">
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-white/8 pb-3">
        <div>
          <div className="mb-1 font-mono-meta text-[10px] uppercase tracking-[0.22em] text-gold">{eyebrow}</div>
          <h3 className="font-display text-2xl text-offwhite md:text-3xl">{title}</h3>
        </div>
        {count !== undefined && <span className="font-mono-meta text-xs text-smoke">{count}</span>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-white/10 px-4 py-6 text-center text-sm text-smoke">{children}</p>;
}

/** Rhyme family colors — fixed data-viz palette, independent of the skin. */
const FAMILY_COLORS = ["#E8A85C", "#7FB2F0", "#E57A9A", "#8FD694", "#C59BF2", "#F2D06B", "#6FD3D3", "#F28B66", "#B9C7D9", "#E6A3D8"];
export function familyColor(family: string): string {
  const internal = /^I(\d+)$/i.exec(family);
  const index = internal ? Number(internal[1]) + 3 : family.toUpperCase().charCodeAt(0) - 65;
  return FAMILY_COLORS[((index % FAMILY_COLORS.length) + FAMILY_COLORS.length) % FAMILY_COLORS.length];
}

export function FamilyChip({ family }: { family: string }) {
  const color = familyColor(family);
  return (
    <span
      className="inline-flex min-w-6 items-center justify-center rounded px-1.5 py-0.5 font-mono-meta text-[10px] font-semibold"
      style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 45%, transparent)` }}
    >
      {family}
    </span>
  );
}
