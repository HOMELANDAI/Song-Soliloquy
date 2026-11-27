import { motion } from "motion/react";

// Faint film-grain noise as an inline SVG data URI.
const GRAIN =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.5'/></svg>`
  );

/**
 * Fixed, layered background: smoke-glow radial gradients, a faint paper/film grain,
 * manuscript ruling lines, and a slow-drifting waveform. Sits behind all content.
 */
export function BackgroundTexture() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ background: "var(--ss-black)" }}
    >
      {/* smoke / studio-light glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(80% 60% at 15% 0%, rgba(201,164,76,0.08), transparent 60%), radial-gradient(70% 50% at 90% 20%, rgba(43,53,66,0.18), transparent 55%), radial-gradient(90% 70% at 50% 120%, rgba(122,31,31,0.10), transparent 60%)",
        }}
      />

      {/* manuscript ruling lines */}
      <div
        className="absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 33px, rgba(216,199,161,0.6) 34px)",
        }}
      />

      {/* drifting waveform / frequency grid */}
      <motion.svg
        className="absolute bottom-0 left-0 w-[200%] opacity-[0.06]"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
      >
        {Array.from({ length: 120 }).map((_, i) => {
          const h = 20 + Math.abs(Math.sin(i * 0.7) * 120) + (i % 5) * 6;
          return (
            <rect
              key={i}
              x={i * 10}
              y={200 - h}
              width={3}
              height={h}
              fill="var(--ss-gold)"
            />
          );
        })}
      </motion.svg>

      {/* film grain */}
      <div
        className="absolute inset-0 opacity-[0.5] mix-blend-overlay"
        style={{ backgroundImage: `url("${GRAIN}")`, backgroundSize: "140px 140px" }}
      />

      {/* vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 120% at 50% 40%, transparent 55%, rgba(0,0,0,0.75) 100%)",
        }}
      />
    </div>
  );
}
