import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getCurrentBotd } from "../../lib/botd/botdStore";
import type { BarOfTheDay } from "../../lib/botd/botdTypes";
import { getSongDetailHref } from "../../lib/songLinks";
import { resolveSongAnalysis } from "../../lib/songResolver";

export function BotdTicker() {
  const [botd, setBotd] = useState<BarOfTheDay | null>(null);

  useEffect(() => {
    const load = () => setBotd(getCurrentBotd());
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);

  if (!botd) return null;

  const song = resolveSongAnalysis(botd.songId);
  const href = song ? getSongDetailHref(song as any) : "/library";

  const content = (
    <span className="inline-flex items-center gap-6 whitespace-nowrap px-8">
      <span className="font-mono-meta text-[10px] uppercase tracking-[0.25em] text-gold">Bar of the Day</span>
      <span className="font-display text-sm italic text-offwhite">"{botd.quote}"</span>
      <span className="font-mono-meta text-[11px] text-smoke">{botd.artist} — {botd.songTitle}</span>
    </span>
  );

  return (
    <div
      className="relative overflow-hidden border-y border-white/8 bg-black/60 backdrop-blur-xl"
      style={{ height: 40 }}
    >
      {/* Gradient fade edges */}
      <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-16 bg-gradient-to-r from-black/60 to-transparent" />
      <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-16 bg-gradient-to-l from-black/60 to-transparent" />

      <Link to={href} className="block h-full">
        {/* Motion variant */}
        <div
          className="flex h-full items-center motion-safe:animate-[ticker_28s_linear_infinite]"
          style={{ width: "200%" }}
        >
          {content}{content}
        </div>
        {/* Reduced motion: static centred */}
        <div className="hidden h-full items-center justify-center motion-reduce:flex">
          {content}
        </div>
      </Link>

      {/* Inject keyframe if not already in global CSS */}
      <style>{`
        @keyframes ticker {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
