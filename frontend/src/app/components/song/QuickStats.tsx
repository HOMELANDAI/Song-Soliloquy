import { Card } from "../ui/card";
import { Meter } from "../common/Meter";
import { HotScore, PerfectBoxPulse } from "../common/HotScore";
import type { SongAnalysis } from "../../data/types";

// ── Custom SVG radar ──────────────────────────────────────────────────────────
// Replaces Recharts RadarChart entirely to avoid the PolarGrid duplicate-key
// bug where ring elements and radial-line elements are both keyed 0,1,2…
// as siblings in the same SVG, causing React key collisions.

interface RadarPoint { subject: string; value: number; }

function SvgRadar({
  data,
  width = 240,
  height = 200,
}: {
  data: RadarPoint[];
  width?: number;
  height?: number;
}) {
  if (data.length < 3) return null;

  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.min(cx, cy) * 0.62;
  const labelR = maxR + 14;

  const pts = data.map((d, i) => {
    const angle = (i / data.length) * Math.PI * 2 - Math.PI / 2;
    const r = (Math.max(0, Math.min(d.value, 100)) / 100) * maxR;
    return {
      subject: d.subject,
      angle,
      px: cx + Math.cos(angle) * r,
      py: cy + Math.sin(angle) * r,
      ox: cx + Math.cos(angle) * maxR,
      oy: cy + Math.sin(angle) * maxR,
      lx: cx + Math.cos(angle) * labelR,
      ly: cy + Math.sin(angle) * labelR,
    };
  });

  const polygon = pts.map((p) => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(" ");

  const rings = [0.33, 0.67, 1.0];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      style={{ overflow: "visible" }}
    >
      {/* Grid rings — all prefixed "ring-" so no collision with radials */}
      {rings.map((ratio, i) => (
        <circle
          key={`ring-${i}`}
          cx={cx}
          cy={cy}
          r={maxR * ratio}
          fill="none"
          stroke="rgba(201,164,76,0.12)"
          strokeWidth={0.75}
        />
      ))}

      {/* Radial spokes — all prefixed "spoke-" */}
      {pts.map((p, i) => (
        <line
          key={`spoke-${i}`}
          x1={cx}
          y1={cy}
          x2={p.ox}
          y2={p.oy}
          stroke="rgba(201,164,76,0.08)"
          strokeWidth={0.75}
        />
      ))}

      {/* Data polygon */}
      <polygon
        points={polygon}
        fill="var(--ss-gold)"
        fillOpacity={0.22}
        stroke="var(--ss-gold)"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />

      {/* Dot at each data point */}
      {pts.map((p, i) => (
        <circle
          key={`dot-${i}`}
          cx={p.px}
          cy={p.py}
          r={2.5}
          fill="var(--ss-gold)"
          fillOpacity={0.8}
        />
      ))}

      {/* Axis labels */}
      {pts.map((p, i) => {
        const anchor =
          p.lx > cx + 3 ? "start" : p.lx < cx - 3 ? "end" : "middle";
        const label =
          p.subject.length > 11 ? p.subject.slice(0, 10) + "…" : p.subject;
        return (
          <text
            key={`label-${i}`}
            x={p.lx}
            y={p.ly}
            textAnchor={anchor}
            dominantBaseline="middle"
            fill="#9a9a9a"
            fontSize={8}
            fontFamily="var(--font-mono)"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function QuickStats({ song }: { song: SongAnalysis }) {
  const stats = [
    { label: "Bars analyzed", value: song.bar_analysis.length },
    { label: "Key bars",      value: song.key_bars.length },
    { label: "Hottest score", value: <HotScore score={song.hottest_bar.score} />, score: song.hottest_bar.score },
    { label: "References",    value: song.notebook_pack.cultural_references.length },
  ];

  const radarData: RadarPoint[] = [...new Set(song.metadata.main_themes)]
    .slice(0, 6)
    .map((t) => ({ subject: t, value: 55 + ((t.length * 7) % 45) }));

  const meters = song.meters;

  return (
    <div className="space-y-4">
      <Card className="gap-0 border-white/8 bg-card/70 p-4 backdrop-blur">
        <p className="mb-3 font-mono-meta text-[11px] uppercase tracking-wider text-gold">
          Quick stats
        </p>
        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="relative rounded-lg border border-white/8 bg-black/30 p-3">
              {"score" in s && <PerfectBoxPulse score={s.score as number} />}
              <div className="font-display text-3xl text-gold">{s.value}</div>
              <div className="mt-0.5 font-mono-meta text-[10px] uppercase tracking-wider text-smoke">
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="gap-0 border-white/8 bg-card/70 p-4 backdrop-blur">
        <p className="mb-4 font-mono-meta text-[11px] uppercase tracking-wider text-gold">
          Signal meters
        </p>
        <div className="space-y-3.5">
          <Meter label="Emotional weight"    value={meters.emotional_weight}            accent="blood"    />
          <Meter label="Technical density"   value={meters.technical_density}           accent="steel"    />
          <Meter label="Reference density"   value={meters.cultural_reference_density}  accent="parchment"/>
          <Meter label="Storytelling clarity" value={meters.storytelling_clarity}       accent="gold"     />
          <Meter label="Rewind factor"       value={meters.rewind_factor}               accent="gold"     />
        </div>
      </Card>

      <Card className="gap-0 border-white/8 bg-card/70 p-4 backdrop-blur">
        <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold">
          Theme radar
        </p>
        <div className="flex justify-center">
          <SvgRadar data={radarData} width={240} height={200} />
        </div>
      </Card>
    </div>
  );
}
