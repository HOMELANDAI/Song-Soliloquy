// Image/callout stems. Each stem originates at the exact phrase, drops into the
// inter-line gutter, and runs along a margin rail — never through lyric text.
import { useLayoutEffect, useState, type RefObject } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';

type Box = { x: number; y: number; w: number; h: number };
type Path = { d: string; start: [number, number]; end: [number, number]; color: string; dashed?: boolean };

export type StemPair = { from: string; to: string; color?: string; dashed?: boolean };

function boxOf(root: HTMLElement, els: Element[]): Box | null {
  if (!els.length) return null;
  const r = root.getBoundingClientRect();
  const k = r.width / root.offsetWidth || 1;
  const rects = els.map((e) => e.getBoundingClientRect());
  const left = Math.min(...rects.map((x) => x.left));
  const top = Math.min(...rects.map((x) => x.top));
  const right = Math.max(...rects.map((x) => x.right));
  const bottom = Math.max(...rects.map((x) => x.bottom));
  return { x: (left - r.left) / k, y: (top - r.top) / k, w: (right - left) / k, h: (bottom - top) / k };
}

export function Stems({
  rootRef,
  pairs,
  route,
  deps = [],
}: {
  rootRef: RefObject<HTMLElement | null>;
  pairs: StemPair[];
  route: 'right' | 'below';
  deps?: unknown[];
}) {
  const [paths, setPaths] = useState<Path[]>([]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const compute = () => {
      const spine = boxOf(root, [...root.querySelectorAll('[data-spine]')]);
      if (!spine) return setPaths([]);
      const lineGap = 14;
      const next: Path[] = [];
      pairs.forEach((p, i) => {
        const mark = boxOf(root, [...root.querySelectorAll(`[data-marks~="${CSS.escape(p.from)}"]`)].slice(0, 1));
        const target = boxOf(root, [...root.querySelectorAll(`[data-callout="${CSS.escape(p.to)}"]`)]);
        if (!mark || !target) return;
        const sx = mark.x + mark.w / 2;
        const sy = mark.y + mark.h + 2;
        const gy = sy + lineGap + i * 3;
        let d: string;
        let end: [number, number];
        if (route === 'right') {
          const rail = spine.x + spine.w + 28 + i * 10;
          const ty = target.y + Math.min(40, target.h / 2);
          end = [target.x, ty];
          d = `M${sx},${sy} V${gy} H${rail} V${ty} H${target.x}`;
        } else {
          const rail = spine.x - 30 - i * 10;
          const tx = target.x + Math.min(36, target.w / 2);
          const ty = target.y;
          const ry = ty - 18 - i * 6;
          end = [tx, ty];
          d = `M${sx},${sy} V${gy} H${rail} V${ry} H${tx} V${ty}`;
        }
        next.push({ d, start: [sx, sy], end, color: p.color ?? PP.lyric, dashed: p.dashed });
      });
      setPaths(next);
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(root);
    const t = setTimeout(compute, 120); // after web-font / image layout settles
    return () => { ro.disconnect(); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, JSON.stringify(pairs), ...deps]);

  return (
    <svg aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
      {paths.map((p, i) => (
        <g key={i} stroke={p.color} fill={p.color} opacity={0.85}>
          <path d={p.d} fill="none" strokeWidth={2} strokeDasharray={p.dashed ? '6 6' : undefined} strokeLinejoin="round" />
          <circle cx={p.start[0]} cy={p.start[1]} r={5} />
          <circle cx={p.end[0]} cy={p.end[1]} r={5} />
        </g>
      ))}
    </svg>
  );
}
