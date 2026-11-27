import { useState } from "react";
import { Link } from "react-router";
import { Flame, Quote, KeyRound, BookMarked, ArrowUpRight, Radio, PenLine, X } from "lucide-react";
import { toast } from "sonner";
import { useAnalyses } from "../../store/AnalysisStore";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "../ui/alert-dialog";
import { LyricsCompletionDialog } from "../admin/LyricsCompletionDialog";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canCompleteLyrics } from "../../lib/permissions/permissionsTypes";
import { Card } from "../ui/card";
import { Tag } from "../common/Tag";
import { WaveStrip } from "../common/WaveStrip";
import { cn } from "../ui/utils";
import { getSongDetailHref } from "../../lib/songLinks";
import { ENABLE_LIVE_STUDIO } from "../../lib/obs/obsFeatureFlags";
import { normalizeSongDetail } from "../../lib/normalizeSongDetail";
import { HOT_BAR_THRESHOLD, heatTier, isEliteScore } from "../../lib/hotBar";
import { HeatSmoke } from "../common/HeatSmoke";
import type { StoredSong } from "../../lib/songTypes";
import type { PublicationStatus, SongAnalysis } from "../../data/types";

const STATUS_STYLES: Record<PublicationStatus, string> = {
  draft:        "border-smoke/40 text-smoke/70",
  needs_review: "border-gold/50 text-gold",
  approved:     "border-parchment/50 text-parchment",
  published:    "border-emerald-500/60 text-emerald-400",
  archived:     "border-smoke/20 text-smoke/40",
};

/** Numeric upload stamp, e.g. 11/25/2026 (locale order), or null when unknown. */
function uploadStamp(song: SongAnalysis): { iso: string; label: string } | null {
  const raw = (song as Partial<StoredSong>).createdAt || song.uploaded_at;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return {
    iso: date.toISOString(),
    label: date.toLocaleDateString(undefined, { month: "2-digit", day: "2-digit", year: "numeric" }),
  };
}

export function SongCard({ song: rawSong, seed }: { song: SongAnalysis; seed: number }) {
  // Guarantee canonical containers so partial/legacy records render safely.
  const song = normalizeSongDetail(rawSong);
  const m = song.metadata;
  const elite = isEliteScore(song.hottest_bar.score);
  const heat = heatTier(song.hottest_bar.score);
  const uploaded = uploadStamp(rawSong);
  const [showCompletion, setShowCompletion] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { removeAnalysis } = useAnalyses();
  const isIncomplete = (song as any).export_status === "incomplete" ||
    ((song as any).missing_required_fields ?? []).some((f: string) => f.toLowerCase().includes("lyric"));
  const role = getCurrentRole();
  // Always use getSongDetailHref — it reads canonicalSlug from StoredSong
  // and never builds a route from filename, title text, or raw id.
  const s = song as any;
  const href = getSongDetailHref({
    canonicalSlug: s.canonicalSlug || "",
    slug: s.slug || "",
    id: s.id || "",
  });
  return (
    // One grid cell per song: card + its incomplete-upload actions stay together.
    <div className="relative flex flex-col">
    <Link to={href} className="group relative isolate block flex-1">
      {heat === "inferno" && <span className="ss-inferno-glow" aria-hidden />}
      <Card className={cn("relative h-full gap-0 border-white/8 bg-card/60", heat ? "overflow-visible" : "overflow-hidden", "p-5 backdrop-blur transition-all group-hover:-translate-y-0.5 group-hover:border-gold/45 group-hover:shadow-[0_10px_40px_-15px_rgba(201,164,76,0.4)]")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2">
              {song.publication_status && (
                <span className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 font-mono-meta text-[9px] uppercase tracking-wider",
                  STATUS_STYLES[song.publication_status]
                )}>
                  {song.publication_status.replace("_", " ")}
                </span>
              )}
            </div>
            <h3 className="font-display text-2xl leading-tight text-offwhite">{m.song}</h3>
            <p className="mt-1 font-mono-meta text-xs text-gold">{m.artist}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className={cn(
                "relative flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-meta text-[10px]",
                elite ? "ss-hot-pulse" : "border-gold/40 bg-gold/10 text-gold",
              )}
              title={elite ? `Hottest bar rated ${song.hottest_bar.score} — elite (${HOT_BAR_THRESHOLD}+)` : undefined}
            >
              {heat && <HeatSmoke tier={heat} />}
              <Flame className={cn("size-3", heat === "inferno" && "text-[#ff3b3b] drop-shadow-[0_0_4px_rgba(255,40,40,0.8)]")} /> {song.hottest_bar.score}
            </span>
            {uploaded && (
              <time
                dateTime={uploaded.iso}
                title={`Uploaded ${uploaded.label}`}
                className="font-mono-meta text-[10px] tabular-nums tracking-wider text-smoke"
              >
                {uploaded.label}
              </time>
            )}
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 font-mono-meta text-[11px] text-smoke">
          <Meta label="Producer" value={m.producer} />
          <Meta label="Project" value={m.project} />
          <Meta label="Released" value={m.release_date} />
          <Meta label="Track" value={`#${m.track_number}`} />
        </dl>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {m.main_themes.slice(0, 3).map((t) => (
            <Tag key={t} variant="theme">
              {t}
            </Tag>
          ))}
        </div>

        <blockquote className="mt-4 flex gap-2 border-l-2 border-gold/50 pl-3 text-sm italic text-parchment">
          <Quote className="mt-0.5 size-3.5 shrink-0 text-gold/60" />
          <span className="line-clamp-2">{song.hottest_bar.bar}</span>
        </blockquote>

        <div className="mt-4 text-gold/40">
          <WaveStrip seed={seed} bars={40} />
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3 font-mono-meta text-[11px] text-smoke">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <KeyRound className="size-3.5 text-gold/70" /> {song.key_bars.length} key
            </span>
            <span className="flex items-center gap-1">
              <BookMarked className="size-3.5 text-gold/70" />
              {song.notebook_pack.cultural_references.length} refs
            </span>
          </span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-gold group-hover:underline">
              Open Analysis <ArrowUpRight className="size-3.5" />
            </span>
            {ENABLE_LIVE_STUDIO && (
              <Link
                to={`/song/${(song as any).canonicalSlug || song.id}/live`}
                onClick={(e) => e.stopPropagation()}
                title="Open in Live Studio"
                className="flex items-center gap-1 rounded border border-[rgba(224,80,80,0.3)] px-1.5 py-0.5 font-mono-meta text-[9px] text-[#e05050] transition-colors hover:bg-[rgba(224,80,80,0.12)]"
              >
                <Radio className="size-3" /> Live
              </Link>
            )}
          </span>
        </div>
      </Card>
    </Link>

    {/* Incomplete (partial) uploads — permitted roles can finish them with lyrics or remove them. */}
    {isIncomplete && canCompleteLyrics(role) && (
      <>
        <button
          type="button"
          onClick={() => setConfirmRemove(true)}
          aria-label={`Remove incomplete submission ${m.song || "untitled"}`}
          title="Remove incomplete submission"
          className="absolute -left-2 -top-2 z-10 grid size-7 place-items-center rounded-full border border-red-400/70 bg-red-600 text-white shadow-[0_0_14px_rgba(220,38,38,0.6)] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
        >
          <X className="size-4" strokeWidth={2.5} />
        </button>
        <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove incomplete submission?</AlertDialogTitle>
              <AlertDialogDescription>
                “{m.song || "Untitled"}” never finished uploading. Removing it deletes it from the Library. This can’t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 text-white hover:bg-red-700"
                onClick={() => {
                  void removeAnalysis((rawSong as any).id);
                  toast.success(`Removed “${m.song || "Untitled"}”`);
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowCompletion(true); }}
          className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gold/30 bg-gold/8 py-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold hover:bg-gold/15 transition-colors"
        >
          <PenLine className="size-3" /> Complete with lyrics
        </button>
        {showCompletion && (
          <LyricsCompletionDialog
            song={song as any}
            onClose={() => setShowCompletion(false)}
            onComplete={() => setShowCompletion(false)}
          />
        )}
      </>
    )}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="truncate">
      <span className="text-smoke/60">{label}: </span>
      <span className="text-parchment">{value}</span>
    </div>
  );
}
