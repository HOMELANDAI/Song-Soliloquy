import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
  type ReactNode, type RefObject,
} from "react";
import { Portal } from "./Portal";
import { Z } from "../../lib/zIndex";

interface Position { top: number; left: number; }

interface Props {
  /** Ref to the trigger button — used to measure its bounding rect. */
  triggerRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Estimated or measured width of the menu. Default: 220. */
  menuWidth?: number;
}

/**
 * A dropdown menu rendered into a portal at position:fixed, avoiding
 * every stacking-context issue (backdrop-filter, overflow, transform …).
 *
 * Viewport logic:
 *  - Opens below trigger unless less than `minBottomGap` px remain → opens upward.
 *  - Aligned to right edge of trigger; shifts left if that would overflow viewport.
 */
export function FloatingMenu({
  triggerRef, open, onClose, children, menuWidth = 220,
}: Props) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Position & { openUp: boolean }>({
    top: 0, left: 0, openUp: false,
  });

  const recalc = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const menuH = menuRef.current?.offsetHeight ?? 340;
    const gap = 4;

    // Horizontal: align right edge of menu with right edge of trigger
    let left = rect.right - menuWidth;
    if (left < 8) left = 8;
    if (left + menuWidth > vw - 8) left = vw - 8 - menuWidth;

    // Vertical: prefer below; flip up if insufficient space
    const spaceBelow = vh - rect.bottom - gap;
    const openUp = spaceBelow < menuH + 8;
    const top = openUp
      ? rect.top - gap - menuH
      : rect.bottom + gap;

    setPos({ top, left, openUp });
  }, [triggerRef, menuWidth]);

  // Recalculate when the menu opens and after it renders (height known)
  useLayoutEffect(() => {
    if (open) recalc();
  }, [open, recalc]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler, true);
    return () => document.removeEventListener("mousedown", handler, true);
  }, [open, onClose, triggerRef]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [open, onClose]);

  // Recalculate on scroll / resize while open
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", recalc, { passive: true, capture: true });
    window.addEventListener("resize", recalc, { passive: true });
    return () => {
      window.removeEventListener("scroll", recalc, true);
      window.removeEventListener("resize", recalc);
    };
  }, [open, recalc]);

  if (!open) return null;

  return (
    <Portal>
      <div
        ref={menuRef}
        role="menu"
        aria-orientation="vertical"
        style={{
          position:  "fixed",
          top:       pos.top,
          left:      pos.left,
          width:     menuWidth,
          zIndex:    Z.adminMenu,
          // Match the active skin tokens
          background:   "var(--ss-bg-elevated, #101010)",
          border:       "1px solid var(--ss-border-subtle, rgba(201,164,76,0.14))",
          borderRadius: 12,
          boxShadow:    "0 8px 40px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.5)",
          padding:      "6px 0",
          overflowY:    "auto",
          maxHeight:    "min(400px, 70vh)",
        }}
        // Prevent events from bubbling to the outside-click handler of parent
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </Portal>
  );
}
