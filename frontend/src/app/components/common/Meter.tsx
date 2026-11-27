import { motion } from "motion/react";

interface MeterProps {
  label: string;
  value: number; // 0-100
  accent?: "gold" | "blood" | "steel" | "parchment";
}

const ACCENT: Record<string, string> = {
  gold: "var(--ss-gold)",
  blood: "var(--ss-red)",
  steel: "var(--ss-steel)",
  parchment: "var(--ss-parchment)",
};

/** Labeled horizontal meter used across quick-stats and key-bar cards. */
export function Meter({ label, value, accent = "gold" }: MeterProps) {
  const color = ACCENT[accent];
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke">
          {label}
        </span>
        <span className="font-mono-meta text-xs text-parchment">{value}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
        <motion.div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${color}, var(--ss-gold-bright))`,
          }}
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}
