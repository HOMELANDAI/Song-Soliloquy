import { useState } from "react";
import { BookOpen, Youtube, Share2, PencilLine, Radio, PenLine } from "lucide-react";
import { Link } from "react-router";
import { Button } from "../ui/button";
import { Tag } from "../common/Tag";
import { WaveStrip } from "../common/WaveStrip";
import { copyText } from "../../lib/clipboard";
import { toYoutubeOutline } from "../../lib/serialize";
import { ENABLE_LIVE_STUDIO } from "../../lib/obs/obsFeatureFlags";
import { LyricsCompletionDialog } from "../admin/LyricsCompletionDialog";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canCompleteLyrics } from "../../lib/permissions/permissionsTypes";
import type { SongAnalysis } from "../../data/types";

export function SongHeader({
  song,
  onExport,
  onShare,
  onEdit,
}: {
  song: SongAnalysis;
  onExport: () => void;
  onShare: () => void;
  onEdit: () => void;
}) {
  const m = song.metadata;
  const [showCompletion, setShowCompletion] = useState(false);
  const isIncomplete = (song as any).export_status === "incomplete" ||
    ((song as any).missing_required_fields ?? []).some((f: string) => f.toLowerCase().includes("lyric"));
  const role = getCurrentRole();
  return (
    <header className="relative overflow-hidden rounded-2xl border border-gold/15 bg-gradient-to-br from-card/90 to-black/60 p-6 backdrop-blur-xl md:p-8">
      <div
        className="pointer-events-none absolute -right-10 -top-20 size-72 rounded-full opacity-30 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(201,164,76,0.4), transparent 70%)" }}
      />
      <div className="relative">
        <div className="flex items-center gap-2 font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">
          <span>{m.project}</span>
          <span className="text-white/20">/</span>
          <span>Track #{m.track_number}</span>
        </div>
        <h1 className="mt-2 font-display text-5xl leading-none text-offwhite md:text-6xl">
          {m.song}
        </h1>
        <p className="mt-3 font-mono-meta text-sm text-parchment">
          {m.artist}
          {m.featured_artists.length > 0 && (
            <span className="text-smoke"> feat. {m.featured_artists.join(", ")}</span>
          )}
          <span className="text-smoke"> · prod. {m.producer} · {m.release_date}</span>
        </p>

        <p className="mt-4 max-w-2xl text-sm text-smoke">
          <span className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">
            Overall mood:{" "}
          </span>
          <span className="italic text-parchment">{m.overall_mood}</span>
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {m.main_themes.map((t) => (
            <Tag key={t} variant="mood">
              {t}
            </Tag>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button size="sm" className="gap-2" onClick={onExport}>
            <BookOpen className="size-4" /> Export NotebookLM Pack
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-2 border-gold/25 text-parchment hover:bg-gold/10"
            onClick={() => copyText(toYoutubeOutline(song), "YouTube outline copied")}
          >
            <Youtube className="size-4" /> Copy YouTube Outline
          </Button>
          <Button size="sm" variant="ghost" className="gap-2 text-smoke" onClick={onShare}>
            <Share2 className="size-4" /> Share
          </Button>
          <Button size="sm" variant="ghost" className="gap-2 text-smoke" onClick={onEdit}>
            <PencilLine className="size-4" /> Edit Metadata
          </Button>
          {ENABLE_LIVE_STUDIO && (
            <Button
              size="sm"
              variant="ghost"
              className="gap-2 text-[#e05050] hover:bg-[rgba(224,80,80,0.1)]"
              asChild
            >
              <Link to={`/song/${(song as any).canonicalSlug || song.id}/live`}>
                <Radio className="size-4" /> Open Live Studio
              </Link>
            </Button>
          )}
        </div>

        {/* Lyrics completion entry — only for incomplete songs, only for permitted roles */}
        {isIncomplete && canCompleteLyrics(role) && (
          <>
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-gold/25 bg-gold/8 px-4 py-2.5">
              <PenLine className="size-4 text-gold shrink-0" />
              <p className="flex-1 text-xs text-parchment">This song is missing lyrics content.</p>
              <button
                onClick={() => setShowCompletion(true)}
                className="rounded border border-gold/40 bg-gold/15 px-3 py-1 font-mono-meta text-[10px] uppercase tracking-wider text-gold hover:bg-gold/25"
              >
                Complete with lyrics
              </button>
            </div>
            {showCompletion && (
              <LyricsCompletionDialog
                song={song as any}
                onClose={() => setShowCompletion(false)}
                onComplete={() => setShowCompletion(false)}
              />
            )}
          </>
        )}

        <div className="mt-6 text-gold/30">
          <WaveStrip seed={9} bars={80} className="h-8" />
        </div>
      </div>
    </header>
  );
}
