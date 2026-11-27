import { useSongSoliloquyTheme } from "../../theme/ThemeProvider";
import { themeRegistry } from "../../theme/themeRegistry";
import { cn } from "../ui/utils";

/**
 * Compact "Skin" toggle for the top navigation.
 * Renders as a pill segmented control: [ Midnight Rose | Noir Gold ]
 * One-click switch, no page reload.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, setAppTheme } = useSongSoliloquyTheme();
  const themes = [
    themeRegistry["midnight-rose-chrome"],
    themeRegistry["noir-gold-archive"],
  ] as const;

  return (
    <div
      className={cn("flex items-center gap-1 rounded-full border border-white/10 bg-black/30 p-0.5", className)}
      role="group"
      aria-label="Choose skin"
    >
      <span className="px-2 font-mono-meta text-[9px] uppercase tracking-[0.15em] text-smoke/60 select-none">
        Skin
      </span>
      {themes.map((theme) => {
        const active = preference.appTheme === theme.id;
        return (
          <button
            key={theme.id}
            onClick={() => setAppTheme(theme.id)}
            aria-pressed={active}
            title={theme.fullLabel}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-meta text-[10px] transition-all",
              active
                ? "bg-white/10 text-offwhite shadow-sm"
                : "text-smoke hover:text-offwhite"
            )}
          >
            {/* Colour swatch */}
            <span
              className="size-2 rounded-full shrink-0 ring-1 ring-white/20"
              style={{ background: theme.swatchColor }}
              aria-hidden
            />
            <span className="hidden sm:inline">{theme.label}</span>
          </button>
        );
      })}
    </div>
  );
}
