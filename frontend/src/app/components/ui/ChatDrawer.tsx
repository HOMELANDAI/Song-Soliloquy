/**
 * Site-wide slide-out chat drawer with Twitch and YouTube tabs.
 * Hidden entirely when no channel is configured.
 *
 * NOTE: Chat-command voting (!vote) is Phase 2 and requires a bot backend.
 * This component only embeds the read-only chat UI from each platform.
 */
import { useState } from "react";
import { MessageSquare, X, Twitch, Youtube } from "lucide-react";
import { cn } from "./utils";

const LS_TWITCH  = "ss.live.twitchUrl";
const LS_YT_VID  = "ss.live.youtubeVideoId";

function getTwitchChannel(): string {
  try {
    const url = localStorage.getItem(LS_TWITCH) ?? "";
    const m = url.match(/twitch\.tv\/([^/?#]+)/i);
    return m?.[1] ?? "";
  } catch { return ""; }
}

function getYoutubeVideoId(): string {
  try { return localStorage.getItem(LS_YT_VID) ?? ""; } catch { return ""; }
}

type Tab = "twitch" | "youtube";

export function ChatDrawer() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("twitch");

  const twitchChannel = getTwitchChannel();
  const youtubeVideoId = getYoutubeVideoId();
  const hasTwitch  = !!twitchChannel;
  const hasYoutube = !!youtubeVideoId;
  const hasAny = hasTwitch || hasYoutube;

  // Hidden when nothing configured
  if (!hasAny) return null;

  const domain = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const twitchSrc = `https://www.twitch.tv/embed/${twitchChannel}/chat?parent=${domain}&darkpopout`;
  const youtubeSrc = `https://www.youtube.com/live_chat?v=${youtubeVideoId}&embed_domain=${domain}`;

  return (
    <>
      {/* Toggle button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open chat"
        className={cn(
          "fixed bottom-6 right-6 z-[1100] flex size-12 items-center justify-center rounded-full border shadow-lg transition-all",
          open
            ? "border-gold/50 bg-gold/20 text-gold"
            : "border-white/15 bg-black/70 text-smoke backdrop-blur-xl hover:border-gold/30 hover:text-parchment"
        )}
      >
        {open ? <X className="size-5" /> : <MessageSquare className="size-5" />}
      </button>

      {/* Drawer */}
      <div
        className={cn(
          "fixed bottom-0 right-0 z-[1090] flex flex-col border-l border-t border-white/10 bg-black/90 backdrop-blur-xl transition-all duration-300",
          open ? "translate-x-0" : "translate-x-full",
          "w-80 h-[520px] rounded-tl-xl shadow-2xl"
        )}
      >
        {/* Tabs */}
        <div className="flex border-b border-white/8">
          {hasTwitch && (
            <button
              onClick={() => setTab("twitch")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 py-3 font-mono-meta text-[11px] uppercase tracking-wider transition-colors",
                tab === "twitch" ? "border-b-2 border-[#9147ff] text-[#9147ff]" : "text-smoke hover:text-offwhite"
              )}
            >
              <Twitch className="size-4" /> Twitch
            </button>
          )}
          {hasYoutube && (
            <button
              onClick={() => setTab("youtube")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 py-3 font-mono-meta text-[11px] uppercase tracking-wider transition-colors",
                tab === "youtube" ? "border-b-2 border-red-500 text-red-400" : "text-smoke hover:text-offwhite"
              )}
            >
              <Youtube className="size-4" /> YouTube
            </button>
          )}
        </div>

        {/* Chat embed */}
        <div className="flex-1 overflow-hidden">
          {tab === "twitch" && hasTwitch && (
            <iframe
              src={twitchSrc}
              title="Twitch Chat"
              className="h-full w-full border-0"
              sandbox="allow-scripts allow-same-origin allow-popups"
            />
          )}
          {tab === "twitch" && !hasTwitch && (
            <div className="flex h-full items-center justify-center text-sm text-smoke/60 p-4 text-center">
              No Twitch channel configured. Add one in Live settings.
            </div>
          )}
          {tab === "youtube" && hasYoutube && (
            <iframe
              src={youtubeSrc}
              title="YouTube Live Chat"
              className="h-full w-full border-0"
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            />
          )}
          {tab === "youtube" && !hasYoutube && (
            <div className="flex h-full items-center justify-center text-sm text-smoke/60 p-4 text-center">
              No YouTube stream configured. Add a Live Video ID in Live settings.
            </div>
          )}
        </div>

        <p className="px-3 py-2 font-mono-meta text-[9px] text-smoke/40 text-center border-t border-white/5">
          Chat-command voting (!vote) is Phase 2 — requires a bot backend.
        </p>
      </div>
    </>
  );
}
