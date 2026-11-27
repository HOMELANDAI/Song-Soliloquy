import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renders children directly into document.body, escaping any parent
 * stacking contexts created by backdrop-filter, transform, overflow,
 * opacity, or isolation.
 */
export function Portal({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement | null>(null);
  if (!container.current) {
    container.current = document.createElement("div");
    container.current.dataset.ssPortal = "true";
  }

  useEffect(() => {
    const el = container.current!;
    document.body.appendChild(el);
    return () => {
      if (document.body.contains(el)) document.body.removeChild(el);
    };
  }, []);

  if (typeof document === "undefined") return null;
  return createPortal(children, container.current);
}
