import { useState } from "react";
import { ExternalLink, Copy, Check, Radio, Youtube, Twitch, Monitor } from "lucide-react";
import { SectionHeading } from "../common/SectionHeading";
import { cn } from "../ui/utils";

const OBS_OVERLAYS = [
  { path: "/obs/vote",          label: "Vote Poll",      desc: "Live Bar of the Day poll results — refreshes every 10 s." },
  { path: "/obs/bar-of-the-day",label: "Bar of the Day", desc: "Scrolling promoted bar ticker." },
  { path: "/obs/now-playing",   label: "Now Playing",    desc: "Song title, artist, and album art placeholder." },
  { path: "/obs/lyrics",      label: "Lyrics Ticker", desc: "Scrolling current lyric line — synced to overlay state." },
  { path: "/obs/hottest-bar", label: "Hottest Bar",  desc: "Full-screen quote card with score and analysis." },
  { path: "/obs/bar-ticker",  label: "Bar Ticker",   desc: "Lower-third bar quote cycling through analysis cards." },
] as const;

const LS_KEY_TWITCH  = "ss.live.twitchUrl";
const LS_KEY_YOUTUBE   = "ss.live.youtubeUrl";
const LS_KEY_YT_VID    = "ss.live.youtubeVideoId";

function CopyUrl({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="flex items-center gap-2 rounded-md border border-white/8 bg-black/30 px-3 py-2">
      <code className="flex-1 font-mono-meta text-[11px] text-parchment truncate">{url}</code>
      <button onClick={copy} className="shrink-0 text-smoke hover:text-gold">
        {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
      </button>
      <a href={url} target="_blank" rel="noopener" className="shrink-0 text-smoke hover:text-gold">
        <ExternalLink className="size-3.5" />
      </a>
    </div>
  );
}

export function LivePage() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const [twitchUrl,  setTwitchUrl]  = useState(() => typeof window !== "undefined" ? localStorage.getItem(LS_KEY_TWITCH)  ?? "" : "");
  const [youtubeUrl,    setYoutubeUrl]    = useState(() => typeof window !== "undefined" ? localStorage.getItem(LS_KEY_YOUTUBE) ?? "" : "");
  const [youtubeVideoId, setYoutubeVideoId] = useState(() => typeof window !== "undefined" ? localStorage.getItem(LS_KEY_YT_VID) ?? "" : "");

  const save = (key: string, value: string) => {
    try { localStorage.setItem(key, value); } catch {}
  };

  const inputCls = "w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 font-mono-meta text-[12px] text-offwhite placeholder:text-smoke/50 focus:outline-none focus:border-gold/40";

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-14">
      <SectionHeading
        eyebrow="Streaming"
        title="Live"
        subtitle="OBS Browser Source overlays, channel links, and viewer watch buttons."
      />

      {/* ── OBS Overlays ───────────────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="font-display text-2xl text-offwhite mb-1">OBS Browser Source Overlays</h2>
        <p className="text-sm text-smoke mb-5">
          Add these as Browser Sources in OBS Studio at <strong className="text-parchment">1920 × 1080</strong> with a
          transparent background. Broadcasting happens in OBS, not on this website.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {OBS_OVERLAYS.map((ov) => (
            <div key={ov.path} className="rounded-xl border border-white/8 bg-card/60 p-5 backdrop-blur">
              <div className="flex items-center gap-2 mb-1.5">
                <Radio className="size-4 text-gold/70" />
                <span className="font-display text-lg text-offwhite">{ov.label}</span>
              </div>
              <p className="text-xs text-smoke mb-3">{ov.desc}</p>
              <CopyUrl url={`${origin}${ov.path}`} />
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-white/8 bg-card/60 p-5 backdrop-blur">
          <h3 className="font-mono-meta text-[11px] uppercase tracking-wider text-gold mb-3">
            OBS Browser Source Setup
          </h3>
          <ol className="space-y-2 font-mono-meta text-[11px] text-smoke">
            {[
              "In OBS, click Sources → + → Browser",
              "Paste one of the overlay URLs above into the URL field",
              "Set Width to 1920 and Height to 1080",
              'In Custom CSS, add: body { background-color: rgba(0,0,0,0); }',
              "Enable Refresh browser when scene becomes active",
              "Resize and position the source on your scene canvas",
            ].map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-gold/40 shrink-0">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-smoke/70 italic">
            Song Soliloquy feeds overlay content. OBS handles all encoding, scene switching, and streaming output.
            Stream keys and Twitch/YouTube credentials are never stored on this website.
          </p>
        </div>
      </section>

      {/* ── Channel links ───────────────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="font-display text-2xl text-offwhite mb-1">Channel Links</h2>
        <p className="text-sm text-smoke mb-5">
          Save your Twitch and YouTube channel URLs. They'll be shown as watch buttons to visitors.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/8 bg-card/60 p-5 backdrop-blur">
            <label className="flex items-center gap-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold mb-3">
              <Twitch className="size-4" /> Twitch URL
            </label>
            <input
              className={inputCls}
              value={twitchUrl}
              onChange={(e) => { setTwitchUrl(e.target.value); save(LS_KEY_TWITCH, e.target.value); }}
              placeholder="https://twitch.tv/yourchannel"
            />
            {twitchUrl && (
              <a href={twitchUrl} target="_blank" rel="noopener"
                className="mt-3 flex items-center gap-2 rounded-md border border-[#6441a5]/50 bg-[#6441a5]/15 px-4 py-2 font-mono-meta text-[11px] text-[#a78bfa] hover:bg-[#6441a5]/25 transition-colors">
                <Twitch className="size-4" /> Watch on Twitch
              </a>
            )}
          </div>

          <div className="rounded-xl border border-white/8 bg-card/60 p-5 backdrop-blur">
            <label className="flex items-center gap-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold mb-3">
              <Youtube className="size-4" /> YouTube URL
            </label>
            <input
              className={inputCls}
              value={youtubeUrl}
              onChange={(e) => { setYoutubeUrl(e.target.value); save(LS_KEY_YOUTUBE, e.target.value); }}
              placeholder="https://youtube.com/@yourchannel"
            />
            <div className="mt-3">
              <label className="mb-1.5 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">Live Video ID (for chat embed)</label>
              <input
                className={inputCls}
                value={youtubeVideoId}
                onChange={(e) => { setYoutubeVideoId(e.target.value); save(LS_KEY_YT_VID, e.target.value); }}
                placeholder="e.g. dQw4w9WgXcQ"
              />
              {!youtubeVideoId && <p className="mt-1 font-mono-meta text-[10px] text-smoke/50">No YouTube stream configured — chat embed requires a Live Video ID.</p>}
            </div>
            {youtubeUrl && (
              <a href={youtubeUrl} target="_blank" rel="noopener"
                className="mt-3 flex items-center gap-2 rounded-md border border-red-700/50 bg-red-700/15 px-4 py-2 font-mono-meta text-[11px] text-red-400 hover:bg-red-700/25 transition-colors">
                <Youtube className="size-4" /> Watch on YouTube
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ── Broadcast note ──────────────────────────────────────────────────── */}
      <section className="mt-10 rounded-xl border border-white/8 bg-card/60 p-6 backdrop-blur">
        <div className="flex items-center gap-3 mb-3">
          <Monitor className="size-5 text-gold/70" />
          <h2 className="font-display text-xl text-offwhite">How broadcasting works</h2>
        </div>
        <p className="text-sm text-smoke leading-relaxed">
          Song Soliloquy is the <strong className="text-parchment">analysis and overlay content layer</strong>.
          It provides Browser Source URLs that OBS Studio reads and composites onto your stream.
          All actual encoding, scene management, and streaming output to Twitch or YouTube happen inside
          <strong className="text-parchment"> OBS Studio</strong> — not on this website.
          Your stream key and platform credentials are configured in OBS and never leave your machine.
        </p>
      </section>
    </div>
  );
}
