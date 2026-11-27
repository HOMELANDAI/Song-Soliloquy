import { NavLink } from "react-router";
import { cn } from "../ui/utils";
import { useLiveStatus } from "../../lib/live/liveStatus";

/** Header LIVE button: flashes and glows only while a stream is confirmed live. */
export function LiveButton() {
  const live = useLiveStatus();
  return (
    <NavLink
      to="/live"
      aria-label={live ? "Live now — watch the stream" : "Live — not streaming right now"}
      title={live ? "Live now" : "Not streaming right now"}
      className={({ isActive }) =>
        cn(
          "ml-2 inline-flex h-8 items-center gap-2 rounded-md border px-3 transition-colors",
          live
            ? "ss-live-btn text-offwhite"
            : isActive
              ? "border-gold/40 text-gold"
              : "border-white/12 text-smoke hover:border-white/25 hover:text-offwhite",
        )
      }
    >
      <span className={live ? "ss-live-dot" : "size-2 shrink-0 rounded-full bg-smoke/40"} aria-hidden />
      <span className="font-mono-meta text-[11px] tracking-[0.2em]">LIVE</span>
    </NavLink>
  );
}
