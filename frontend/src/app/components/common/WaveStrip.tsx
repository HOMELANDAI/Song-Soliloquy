import { cn } from "../ui/utils";

/** Tiny deterministic waveform strip used on song cards and headers. */
export function WaveStrip({
  seed = 7,
  bars = 48,
  className,
}: {
  seed?: number;
  bars?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${bars * 4} 40`}
      preserveAspectRatio="none"
      className={cn("h-6 w-full", className)}
      aria-hidden
    >
      {Array.from({ length: bars }).map((_, i) => {
        const h = 6 + Math.abs(Math.sin((i + seed) * 1.3) * 30);
        return (
          <rect
            key={i}
            x={i * 4}
            y={20 - h / 2}
            width={2}
            height={h}
            rx={1}
            fill="currentColor"
            opacity={0.35 + (i % 5) * 0.1}
          />
        );
      })}
    </svg>
  );
}
