import { useEffect } from "react";
import { cn } from "../ui/utils";
import { useSongSoliloquyTheme } from "../../theme/ThemeProvider";
import midnightRoseBadge from "../../../assets/brand/song-soliloquy-badge-midnight-rose.webp";
import noirGoldBadge from "../../../assets/brand/song-soliloquy-badge-noir-gold.webp";

/** Badge artwork per skin; any other theme falls back to Midnight Rose. */
function useSkinBadge(): string {
  const { preference } = useSongSoliloquyTheme();
  const isNoir = preference.appTheme === "noir-gold-archive";

  // Warm the other skin's badge so a skin switch swaps without a blank frame.
  useEffect(() => {
    new Image().src = isNoir ? midnightRoseBadge : noirGoldBadge;
  }, [isNoir]);

  return isNoir ? noirGoldBadge : midnightRoseBadge;
}

type LogoProps = {
  className?: string;
  /** Lockup only: hide the wordmark text beside the badge. */
  compact?: boolean;
  /**
   * "lockup" pairs the badge with a live-text wordmark for small placements
   * (the badge's own lettering is illegible below ~100px).
   * "badge" renders the full badge alone; size it with a height class.
   */
  variant?: "lockup" | "badge";
};

export function Logo({ className, compact = false, variant = "lockup" }: LogoProps) {
  const badgeSrc = useSkinBadge();

  if (variant === "badge") {
    return (
      <img
        src={badgeSrc}
        alt="Song Soliloquy"
        draggable={false}
        className={cn("h-28 w-auto select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.55)]", className)}
      />
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <img
        src={badgeSrc}
        alt={compact ? "Song Soliloquy" : ""}
        aria-hidden={compact ? undefined : true}
        draggable={false}
        className="h-11 w-auto shrink-0 select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
      />
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-lg tracking-wide text-offwhite">Song Soliloquy</div>
          <div className="font-mono-meta text-[9px] uppercase tracking-[0.25em] text-gold/70">
            Where bars become evidence
          </div>
        </div>
      )}
    </div>
  );
}
