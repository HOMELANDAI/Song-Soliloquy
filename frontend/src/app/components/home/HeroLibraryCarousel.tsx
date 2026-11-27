import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Flame, Quote, Sparkles, Upload, Youtube } from "lucide-react";
import { Card } from "../ui/card";
import { Tag } from "../common/Tag";
import { WaveStrip } from "../common/WaveStrip";
import { cn } from "../ui/utils";
import { useAnalyses } from "../../store/AnalysisStore";
import { isInPublicLibrary } from "../../lib/songLifecycle";
import { normalizeSongDetail } from "../../lib/normalizeSongDetail";
import { getSongDetailHref } from "../../lib/songLinks";
import { HOT_BAR_THRESHOLD, heatTier, isEliteScore } from "../../lib/hotBar";
import { HeatSmoke } from "../common/HeatSmoke";
import type { StoredSong } from "../../lib/songTypes";

/** Each song holds the stage this long before the carousel rotates. */
const HOLD_SECONDS = 45;

const ANNOTATION_SLOTS: CSSProperties[] = [
  { top: "6%", left: "-6%" },
  { top: "40%", right: "-8%" },
  { bottom: "16%", left: "-4%" },
];

type Slide = {
  key: string;
  href: string;
  title: string;
  artist: string;
  score: number;
  bar: string;
  deeperRead: string;
  technical: string;
  tags: string[];
  youtubeTitle: string;
  annotations: string[];
  seed: number;
};

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function seedFrom(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 9) + 1;
}

/** Build a slide from a library song, or null when it has no lyric to feature. */
function toSlide(raw: StoredSong): Slide | null {
  const song = normalizeSongDetail(raw);
  const hottest = song.hottest_bar;
  const bars = song.bar_analysis ?? [];
  const firstLyric = song.lyrics?.flatMap((s) => s.lines ?? []).find((l) => text(l.text))?.text;

  const bar = text(hottest?.bar) || text(bars[0]?.bar) || text(firstLyric);
  if (!bar) return null;

  const key = squash(bar);
  const match =
    bars.find((b) => squash(b.bar ?? "") === key) ??
    bars.find((b) => {
      const k = squash(b.bar ?? "");
      return k.length > 0 && (k.includes(key) || key.includes(k));
    });

  const annotations = [...(match?.bar_type ?? []), ...(match?.tags ?? [])]
    .map(text)
    .filter((v, i, all) => v && all.indexOf(v) === i)
    .slice(0, ANNOTATION_SLOTS.length);

  const s = song as StoredSong;
  return {
    key: s.id || s.canonicalSlug || bar,
    href: getSongDetailHref({ canonicalSlug: s.canonicalSlug || "", slug: s.slug || "", id: s.id || "" }),
    title: text(song.metadata?.song) || text(s.title) || "Untitled",
    artist: text(song.metadata?.artist) || text(s.artist),
    score: Math.round(Number(hottest?.score) || 0),
    bar,
    deeperRead:
      text(hottest?.hidden_meaning) || text(match?.deeper_read) || text(hottest?.surface_meaning) || text(hottest?.why_it_wins),
    technical: text(hottest?.technical_craft) || text(match?.technical_notes),
    tags: (match?.tags?.length ? match.tags : song.metadata?.main_themes ?? []).map(text).filter(Boolean).slice(0, 3),
    youtubeTitle: text(song.youtube_angle?.best_youtube_title),
    annotations,
    seed: seedFrom(s.id || bar),
  };
}

/**
 * Front-page hero card: a slow carousel of songs currently in the public
 * Library (same membership and default order as the Library page), featuring
 * each song's hottest bar. Holds each song for 45s; hovering pauses the hold.
 */
export function HeroLibraryCarousel() {
  const { analyses } = useAnalyses();

  const slides = useMemo(() => {
    const library = analyses
      .filter((a) => isInPublicLibrary(a))
      .sort((a, b) => {
        if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
        return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      });
    return library.map(toSlide).filter((s): s is Slide => s !== null);
  }, [analyses]);

  const [index, setIndex] = useState(0);
  // Library can shrink (deletes/unpublish) — keep the index in range.
  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  const next = useCallback(() => setIndex((i) => (slides.length ? (i + 1) % slides.length : 0)), [slides.length]);
  const slide = slides[Math.min(index, Math.max(slides.length - 1, 0))];
  const inferno = !!slide && heatTier(slide.score) === "inferno";

  return (
    <motion.div
      className="ss-carousel relative"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.15 }}
    >
      <div
        className="absolute -inset-6 -z-10 rounded-3xl opacity-60 blur-2xl"
        style={{ background: "radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--ss-fx-glow) 35%, transparent), transparent 65%)" }}
      />
      {/* 99+: red ambient light flashing behind the card, crossfading with the rotation. */}
      <AnimatePresence>
        {inferno && (
          <motion.div
            key="inferno"
            className="absolute -inset-4 -z-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1 }}
            aria-hidden
          >
            <span className="ss-inferno-glow" />
          </motion.div>
        )}
      </AnimatePresence>
      <Card className="border-gold/20 bg-card/80 p-0 backdrop-blur-xl">
        {slide ? (
          // Slides stay clipped to the card, except a notch above the rating badge so its smoke can escape.
          <div
            className="grid"
            style={{
              clipPath:
                "polygon(0 0, calc(100% - 190px) 0, calc(100% - 190px) -96px, calc(100% + 48px) -96px, calc(100% + 48px) 100%, 0 100%)",
            }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={slide.key}
                className="[grid-area:1/1]"
                initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
                transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              >
                <SlideBody slide={slide} />
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <EmptyLibrary />
        )}

        {slides.length > 1 && (
          <div className="flex items-center gap-3 border-t border-white/8 px-5 py-3">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Library songs">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Show ${s.title}`}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-500",
                    i === index ? "w-5 bg-gold" : "w-1.5 bg-white/20 hover:bg-white/40",
                  )}
                />
              ))}
            </div>
            <div className="relative h-px flex-1 overflow-hidden bg-white/10">
              {/* Drives rotation: when this 45s fill completes, advance. Pauses on hover. */}
              <span
                key={`${slide?.key}-${index}`}
                className="ss-carousel-progress absolute inset-y-0 left-0 bg-gold/60"
                style={{ animationDuration: `${HOLD_SECONDS}s` }}
                onAnimationEnd={next}
              />
            </div>
          </div>
        )}
      </Card>

      <AnimatePresence initial={false}>
        {slide?.annotations.map((label, i) => (
          <motion.div
            key={`${slide.key}-${label}`}
            className="absolute z-20 hidden items-center gap-1.5 rounded-full border border-gold/40 bg-black/80 px-3 py-1 font-mono-meta text-[10px] text-gold backdrop-blur lg:flex"
            style={ANNOTATION_SLOTS[i]}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, y: [0, -5, 0] }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.8, delay: 0.3 + i * 0.15 },
              y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <span className="size-1.5 rounded-full bg-gold shadow-[0_0_8px_var(--ss-gold)]" />
            {label}
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

function SlideBody({ slide }: { slide: Slide }) {
  const isHot = isEliteScore(slide.score);
  const heat = heatTier(slide.score);
  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-white/8 px-5 py-3">
        <Link
          to={slide.href}
          className="truncate font-mono-meta text-[11px] uppercase tracking-wider text-smoke transition-colors hover:text-gold"
        >
          {slide.title}
          {slide.artist && ` — ${slide.artist}`}
        </Link>
        {slide.score > 0 && (
          <span
            className={cn(
              "relative flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono-meta text-[10px]",
              isHot ? "ss-hot-pulse" : "border-gold/40 bg-gold/10 text-gold",
            )}
            title={isHot ? `Hottest bar rated ${slide.score} — elite (${HOT_BAR_THRESHOLD}+)` : undefined}
          >
            {heat && <HeatSmoke tier={heat} />}
            <Flame className="size-3" /> Hottest {slide.score}
          </span>
        )}
      </div>

      <div className="space-y-4 p-5">
        <blockquote className="line-clamp-3 border-l-2 border-gold pl-4 font-display text-xl leading-snug text-offwhite">
          “{slide.bar}”
        </blockquote>

        {(slide.deeperRead || slide.technical) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {slide.deeperRead && (
              <MiniPanel icon={Sparkles} title="Deeper Read">
                {slide.deeperRead}
              </MiniPanel>
            )}
            {slide.technical && (
              <MiniPanel icon={Quote} title="Technical Notes">
                {slide.technical}
              </MiniPanel>
            )}
          </div>
        )}

        {slide.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {slide.tags.map((t) => (
              <Tag key={t} variant="mood">
                {t}
              </Tag>
            ))}
          </div>
        )}

        {slide.youtubeTitle && (
          <div className="rounded-lg border border-white/8 bg-black/30 p-3">
            <div className="mb-2 flex items-center gap-2 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
              <Youtube className="size-3.5" /> YouTube Angle
            </div>
            <p className="line-clamp-2 text-sm text-parchment">“{slide.youtubeTitle}”</p>
          </div>
        )}

        <div className="text-gold/50">
          <WaveStrip seed={slide.seed} />
        </div>
      </div>
    </>
  );
}

function EmptyLibrary() {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <span className="font-mono-meta text-[10px] uppercase tracking-[0.25em] text-gold">Library</span>
      <p className="max-w-xs font-display text-2xl leading-snug text-offwhite">No songs in the library yet.</p>
      <Link
        to="/upload"
        className="inline-flex items-center gap-2 rounded-md border border-gold/30 px-3 py-2 text-sm text-parchment transition-colors hover:bg-gold/10"
      >
        <Upload className="size-4" /> Upload a breakdown
      </Link>
    </div>
  );
}

function MiniPanel({ icon: Icon, title, children }: { icon: typeof Sparkles; title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-white/8 bg-black/30 p-3">
      <div className="mb-1.5 flex items-center gap-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
        <Icon className="size-3.5" /> {title}
      </div>
      <p className="line-clamp-4 text-xs leading-relaxed text-smoke">{children}</p>
    </div>
  );
}
