import { Flame } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../ui/utils";
import { isEliteScore } from "../../lib/hotBar";
import { RUBRIC, type HottestBar } from "../../lib/diagnostics/types";
import { AnchorQuote, Empty, Field, StatusPill } from "./primitives";

export function HottestBarPanel({ bar, limitations, singleLine = false }: { bar: HottestBar | null; limitations: string[]; singleLine?: boolean }) {
  if (!bar) {
    return <Empty>No hottest bar was selected.{limitations.length ? ` ${limitations[0]}` : ""}</Empty>;
  }
  const total = RUBRIC.reduce((n, r) => n + (bar.score_components[r.key] ?? 0), 0);
  return (
    <div className="relative overflow-hidden rounded-2xl border border-gold/35 bg-black/60 p-6 md:p-8" style={{ boxShadow: "0 0 70px -30px var(--ss-fx-glow)" }}>
      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-meta text-sm",
                isEliteScore(bar.score) ? "ss-hot-pulse" : "border-gold/40 bg-gold/10 text-gold",
              )}
            >
              <Flame className="size-4" /> {bar.score}
              <span className="text-[10px] opacity-70">/ 100</span>
            </span>
            <StatusPill value={bar.score_basis} />
          </div>
          <AnchorQuote anchors={bar.anchors} size="lg" />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Field label={singleLine ? "Why it earns this score" : "Why it wins"}>{bar.why_it_wins}</Field>
            <Field label="Surface meaning">{bar.surface_meaning}</Field>
            <Field label="Deeper read">{bar.deeper_read}</Field>
            <Field label="Technical craft">{bar.technical_craft}</Field>
            <Field label="Emotional / philosophical weight">{bar.emotional_philosophical_weight}</Field>
            <Field label="Discussion value">{bar.discussion_value}</Field>
          </div>
        </div>
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-mono-meta text-[10px] uppercase tracking-[0.22em] text-gold">V2.0 rubric</span>
            <span className="font-mono-meta text-xs text-parchment">
              {total} / 100
            </span>
          </div>
          <ul className="space-y-3">
            {RUBRIC.map((r) => {
              const value = bar.score_components[r.key] ?? 0;
              return (
                <li key={r.key}>
                  <div className="mb-1 flex items-baseline justify-between gap-3">
                    <span className="text-xs text-smoke">{r.label}</span>
                    <span className="font-mono-meta text-xs text-parchment">
                      {value}/{r.max}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: "linear-gradient(90deg, var(--ss-gold), var(--ss-fx-glow))" }}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(value / r.max) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {bar.score_basis !== "recording_verified" && (
            <p className="mt-4 text-xs leading-relaxed text-smoke">
              Delivery is judged from the text alone, so the score is provisional with respect to performance.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
