// Fixed-pixel canvas (1080×1350 / 1080×1920 / 1920×1080) scaled to fit its
// container. The internal aspect ratio is exact (CSS aspect-ratio); typography
// is authored at true export size and never shrunk to make room.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getCanvas } from '../../../lib/poetic-piction/registry';
import { PP } from '../../../lib/poetic-piction/registry';
import type { PoeticPictionCanvasId } from '../../../lib/poetic-piction/types';

export function ScaledCanvas({
  canvasId,
  children,
  maxHeight,
  className,
}: {
  canvasId: PoeticPictionCanvasId;
  children: ReactNode;
  /** Optional cap in CSS px; width follows from the aspect ratio. */
  maxHeight?: number;
  className?: string;
}) {
  const c = getCanvas(canvasId);
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / c.width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [c.width]);

  return (
    <div
      ref={outer}
      className={className}
      data-canvas={c.id}
      style={{
        aspectRatio: `${c.width} / ${c.height}`,
        width: maxHeight ? `min(100%, ${(maxHeight * c.width) / c.height}px)` : '100%',
        position: 'relative',
        overflow: 'hidden',
        background: PP.bg,
        borderRadius: 6,
        marginInline: 'auto',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: c.width,
          height: c.height,
          transform: `scale(${scale})`,
          transformOrigin: '0 0',
          visibility: scale ? 'visible' : 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}
