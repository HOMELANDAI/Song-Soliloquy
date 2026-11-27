// ─────────────────────────────────────────────────────────────────────────────
// SongDetailContent is lazy-loaded DIRECTLY from routes.tsx as a single
// dynamic import.  All dependencies — section components, ui/ primitives,
// shared utilities — are imported at this one level so the browser can fetch
// every file in ONE parallel round-trip instead of a cascading waterfall.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Radio, Monitor, Copy } from "lucide-react";
import { ENABLE_LIVE_STUDIO } from "../../lib/obs/obsFeatureFlags";
import { LayoutDashboard, AlignLeft, KeyRound, Flame, Download, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "../ui/utils";
import { useAnalyses } from "../../store/AnalysisStore";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { normalizeSongDetail } from "../../lib/normalizeSongDetail";
import type { PublicationStatus, SongAnalysis } from "../../data/types";

// ── Section components (Round 2 batch) ───────────────────────────────────────
import { DetailSidebar } from "./DetailSidebar";
import { SongHeader } from "./SongHeader";
import { QuickStats } from "./QuickStats";
import { SongContext } from "./SongContext";
import { LyricsSection } from "./LyricsSection";
import { BarAnalysisSection } from "./BarAnalysis";
import { LanguageAnalysisSection } from "./LanguageAnalysisSection";
import { KeyBars } from "./KeyBars";
import { HottestBar } from "./HottestBar";
import { RawNotes } from "./RawNotes";
import { NotebookPack } from "./NotebookPack";
import { YoutubeAngle } from "./YoutubeAngle";
import { SimilarSongs } from "./SimilarSongs";
import { EntertainmentLayersSection } from "./EntertainmentLayers";
import { ExportModal, ShareModal, EditMetadataModal } from "../modals/Modals";
import { PoeticPictionEntry } from "../poetic-piction/PoeticPictionEntry";

// ── Cache-warm: pre-fetch transitive deps so section files find them cached ───
// Without these, the browser would need a 3rd round-trip to get ui/ and
// common/ files after section files are parsed.  Importing them here moves
// them into the same parallel Round 2 batch.
import "../ui/card";
import "../ui/sheet";
import "../ui/collapsible";
import "../ui/dialog";
import "../ui/checkbox";
import "../ui/label";
import "../ui/input";
import "../ui/badge";
import "../ui/separator";
import "../common/Meter";
import "../common/Tag";
import "../common/WaveStrip";
import "../common/SectionHeading";
import "../../lib/clipboard";
import "../../lib/serialize";
import "./EntertainmentLayers";

type NavItem = { id: string; label: string };

const NAV: NavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "lyrics", label: "Lyrics" },
  { id: "context", label: "Song Context" },
  { id: "bars", label: "Bar Analysis" },
  { id: "language", label: "Language Analysis" },
  { id: "key-bars", label: "Key Bars" },
  { id: "hottest", label: "Hottest Bar" },
  { id: "notes", label: "Raw Notes" },
  { id: "notebook", label: "NotebookLM Pack" },
  { id: "youtube", label: "YouTube Angle" },
  { id: "similar", label: "Similar Songs" },
  { id: "layers", label: "Entertainment Layers" },
];

const MOBILE_NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "bars", label: "Bars", icon: AlignLeft },
  { id: "key-bars", label: "Key", icon: KeyRound },
  { id: "hottest", label: "Hot", icon: Flame },
];

const STATUS_META: Record<
  PublicationStatus,
  { label: string; color: string; next?: PublicationStatus; nextLabel?: string }
> = {
  draft:        { label: "Draft",        color: "border-smoke/40 text-smoke bg-smoke/10",               next: "needs_review", nextLabel: "Submit for Review" },
  needs_review: { label: "Needs Review", color: "border-gold/50 text-gold bg-gold/10",                  next: "published",    nextLabel: "Publish" },
  approved:     { label: "Approved",     color: "border-parchment/50 text-parchment bg-parchment/10",   next: "published",    nextLabel: "Publish" },
  published:    { label: "Published",    color: "border-emerald-500/60 text-emerald-400 bg-emerald-500/10", next: "archived", nextLabel: "Archive" },
  archived:     { label: "Archived",     color: "border-smoke/30 text-smoke/60 bg-smoke/5" },
};

function Fallback() {
  return <div className="h-32 animate-pulse rounded-xl border border-white/5 bg-white/[0.02]" />;
}

// ── Content Debug Panel ──────────────────────────────────────────────────────
// Only renders when query param ?debug=1 is present.

function ContentDebugPanel({ song }: { song: any }) {
  if (typeof window === "undefined") return null;
  if (!new URLSearchParams(window.location.search).has("debug")) return null;

  const s = song;
  const firstLines = (s.lyrics ?? [])
    .flatMap((sec: any) => sec.lines ?? [])
    .slice(0, 5)
    .map((l: any) => l.text);
  const firstBars = (s.bar_analysis ?? []).slice(0, 3).map((b: any) => b.bar);

  return (
    <div className="mt-8 rounded-xl border border-white/10 bg-black/40 p-5 font-mono-meta text-[11px]">
      <p className="mb-3 text-gold uppercase tracking-wider">Content Debug</p>
      <dl className="space-y-1.5 text-smoke">
        {[
          ["canonicalSlug", s.canonicalSlug || s.id],
          ["sourceFilename", s.sourceFilename || "—"],
          ["isDemo", String(s.isDemo ?? false)],
          ["parseStatus", s.parseStatus || "unknown"],
          ["rawMarkdownHash", s.rawMarkdownHash || "—"],
          ["lyricsHash", s.lyricsHash || "—"],
          ["barAnalysisHash", s.barAnalysisHash || "—"],
          ["contentHash", s.contentHash || "—"],
          ["lyricsCount", String(s.lyrics?.length ?? 0)],
          ["barCount", String(s.bar_analysis?.length ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="grid grid-cols-[180px_1fr] gap-2">
            <span className="text-smoke/60">{k}</span>
            <span className="text-offwhite break-all">{v}</span>
          </div>
        ))}
        {(s.parserWarnings ?? []).length > 0 && (
          <div className="mt-3">
            <span className="text-[#e08585]">Parser Warnings</span>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {(s.parserWarnings as string[]).map((w: string, i: number) => (
                <li key={i} className="text-[#e08585]/80">{w}</li>
              ))}
            </ul>
          </div>
        )}
        {firstLines.length > 0 && (
          <div className="mt-3">
            <span className="text-parchment">First 5 lyric lines</span>
            <ol className="mt-1 list-decimal pl-4 space-y-0.5">
              {firstLines.map((l: string, i: number) => <li key={i}>{l}</li>)}
            </ol>
          </div>
        )}
        {firstBars.length > 0 && (
          <div className="mt-3">
            <span className="text-parchment">First 3 bars</span>
            <ol className="mt-1 list-decimal pl-4 space-y-0.5">
              {firstBars.map((b: string, i: number) => <li key={i} className="italic">"{b}"</li>)}
            </ol>
          </div>
        )}
      </dl>
    </div>
  );
}

// ── Live Presentation card (right sidebar) ────────────────────────────────────

function LivePresentationCard({ song }: { song: SongAnalysis }) {
  if (!ENABLE_LIVE_STUDIO) return null;
  const slug = (song as any).canonicalSlug || song.id;
  const overlayUrl = `${window.location.origin}/overlay/song/${slug}`;
  return (
    <div className="rounded-xl border border-[rgba(224,80,80,0.25)] bg-[rgba(224,80,80,0.05)] p-4">
      <div className="mb-3 flex items-center gap-2">
        <Radio className="size-4 text-[#e05050]" />
        <span className="font-mono-meta text-[11px] uppercase tracking-wider text-[#e05050]">
          Live Presentation
        </span>
      </div>
      <p className="mb-4 text-xs text-smoke leading-relaxed">
        Use this song in OBS, Twitch, YouTube, or screen-share presentation mode.
      </p>
      <div className="space-y-2">
        <Link
          to={`/song/${slug}/live`}
          className="flex items-center gap-2 rounded-md border border-[rgba(224,80,80,0.35)] bg-[rgba(224,80,80,0.12)] px-3 py-2 font-mono-meta text-[11px] text-[#e05050] transition-colors hover:bg-[rgba(224,80,80,0.2)]"
        >
          <Radio className="size-3.5" /> Open Live Studio
        </Link>
        <Link
          to={`/overlay/song/${slug}`}
          target="_blank"
          rel="noopener"
          className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/30 hover:text-parchment"
        >
          <Monitor className="size-3.5" /> Preview Overlay
        </Link>
        <button
          onClick={() => copyText(overlayUrl, "OBS Browser Source URL copied")}
          className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/30 hover:text-parchment"
        >
          <Copy className="size-3.5" /> Copy OBS Browser Source URL
        </button>
      </div>
    </div>
  );
}

export function SongDetailContent({ song: initialSong }: { song: SongAnalysis & { publication_status?: PublicationStatus } }) {
  const { setStatus } = useAnalyses();
  // Guarantee every canonical container exists before any section renders, so
  // legacy/demo/partial records show empty states instead of crashing the route.
  const [song, setSong] = useState(() => normalizeSongDetail(initialSong));
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [active, setActive] = useState("overview");
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Reset all song-specific state when the canonical slug changes.
  const slug = (initialSong as any).canonicalSlug || initialSong.id;
  useEffect(() => {
    setSong(normalizeSongDetail(initialSong));
    setActive("overview");
    setExportOpen(false);
    setShareOpen(false);
    setEditOpen(false);
  }, [slug]); // eslint-disable-line

  // ── Per-song SEO: update document title and meta tags ─────────────────────
  useEffect(() => {
    const seo = (initialSong as any).seo as Record<string, string> | undefined;
    const songTitle = seo?.title || initialSong.metadata?.song || "";
    const artist    = initialSong.metadata?.artist || "";
    const desc      = seo?.description || initialSong.metadata?.overall_mood || "";

    document.title = songTitle && artist
      ? `${songTitle} — ${artist} | Song Soliloquy`
      : "Song Soliloquy";

    const setMeta = (name: string, content: string, prop = false) => {
      const sel = prop ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let el = document.querySelector(sel) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        if (prop) el.setAttribute("property", name); else el.setAttribute("name", name);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    if (desc) {
      setMeta("description", desc.slice(0, 160));
      setMeta("og:description", desc.slice(0, 160), true);
    }
    if (songTitle) {
      setMeta("og:title", `${songTitle} — ${artist} | Song Soliloquy`, true);
      setMeta("og:type", "article", true);
    }
    if (seo?.slug) {
      const canonical = document.querySelector("link[rel='canonical']") || document.createElement("link");
      (canonical as HTMLLinkElement).rel = "canonical";
      (canonical as HTMLLinkElement).href = `${window.location.origin}/song/${seo.slug}`;
      document.head.appendChild(canonical);
    }

    return () => {
      document.title = "Song Soliloquy";
    };
  }, [slug]); // eslint-disable-line

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    NAV.forEach(({ id: navId }) => {
      const el = document.getElementById(navId);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [song]);

  const handleStatusAdvance = async () => {
    if (!song) return;
    const status = (song.publication_status ?? "draft") as PublicationStatus;
    const meta = STATUS_META[status];
    if (!meta.next) return;
    setLoadingStatus(true);
    try {
      await setStatus(song.id, meta.next);
      setSong((prev) => prev ? { ...prev, publication_status: meta.next } : prev);
    } finally {
      setLoadingStatus(false);
    }
  };

  if (!song) {
    // Still loading from Supabase — show a skeleton rather than a hard error.
    return (
      <div className="mx-auto max-w-[1400px] px-5 pt-8">
        <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)_300px]">
          <div className="hidden w-52 space-y-2 lg:block">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-7 animate-pulse rounded-md bg-white/[0.03]" />
            ))}
          </div>
          <div className="space-y-6">
            <div className="h-56 animate-pulse rounded-2xl border border-gold/10 bg-card/40" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl border border-white/5 bg-white/[0.02]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const status = (song.publication_status ?? "draft") as PublicationStatus;
  const statusMeta = STATUS_META[status];
  // Admin/editor context — gates anchor-review warnings (§7). Read-only otherwise.
  const isAdmin = canAccessAdmin(getCurrentRole());

  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-28 pt-8 lg:pb-16">
      <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)_300px]">
        {/* left nav */}
        <DetailSidebar items={NAV} active={active} onExport={() => setExportOpen(true)} />

        {/* center */}
        <div className="min-w-0 space-y-16">
          <div id="overview" className="scroll-mt-24">
            <SongHeader
              song={song}
              onExport={() => setExportOpen(true)}
              onShare={() => setShareOpen(true)}
              onEdit={() => setEditOpen(true)}
            />

            {/* Publication status */}
            <div className="mt-3 flex items-center gap-3">
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-3 py-1 font-mono-meta text-[11px] uppercase tracking-wider",
                  statusMeta.color
                )}
              >
                ● {statusMeta.label}
              </span>
              {statusMeta.next && (
                <button
                  onClick={handleStatusAdvance}
                  disabled={loadingStatus}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/40 hover:text-parchment disabled:opacity-50"
                >
                  {loadingStatus
                    ? <Loader2 className="size-3 animate-spin" />
                    : <ChevronRight className="size-3" />}
                  {statusMeta.nextLabel}
                </button>
              )}
              <span className="font-mono-meta text-[11px] text-smoke/50">Saved to Supabase</span>
            </div>

            <div className="mt-6 xl:hidden">
              <QuickStats song={song} />
            </div>
          </div>

          {/* section keys force full remount on slug change — prevents stale content */}
          <LyricsSection       key={`${slug}:lyrics`}   song={song} />
          <SongContext         key={`${slug}:context`}  song={song} />
          <BarAnalysisSection  key={`${slug}:bars`}     song={song} />
          <LanguageAnalysisSection key={`${slug}:language`} song={song} isAdmin={isAdmin} />
          <KeyBars             key={`${slug}:keybars`}  song={song} />
          <HottestBar          key={`${slug}:hottest`}  song={song} />
          {isAdmin && <PoeticPictionEntry key={`${slug}:poetic-piction`} slug={slug} />}
          <RawNotes            key={`${slug}:notes`}    song={song} />
          <NotebookPack        key={`${slug}:notebook`} song={song} />
          <YoutubeAngle        key={`${slug}:youtube`}  song={song} />
          <SimilarSongs        key={`${slug}:similar`}  song={song} />
          {song.entertainment_layers && (
            <EntertainmentLayersSection key={`${slug}:layers`} layers={song.entertainment_layers} />
          )}
          <ContentDebugPanel song={song as any} />
        </div>

        {/* right stats + Live Presentation card */}
        <aside className="hidden xl:block">
          <div className="sticky top-24 space-y-4">
            <QuickStats song={song} />
            <LivePresentationCard song={song} />
          </div>
        </aside>
      </div>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/80 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
          {MOBILE_NAV.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-md px-3 py-1.5 font-mono-meta text-[10px] transition-colors",
                active === m.id ? "text-gold" : "text-smoke"
              )}
            >
              <m.icon className="size-5" />
              {m.label}
            </a>
          ))}
          <button
            onClick={() => setExportOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-md px-3 py-1.5 font-mono-meta text-[10px] text-smoke"
          >
            <Download className="size-5" />
            Export
          </button>
        </div>
      </nav>

      {exportOpen && (
        <ExportModal song={song} open={exportOpen} onOpenChange={setExportOpen} />
      )}
      {shareOpen && (
        <ShareModal song={song} open={shareOpen} onOpenChange={setShareOpen} />
      )}
      {editOpen && (
        <EditMetadataModal song={song} open={editOpen} onOpenChange={setEditOpen} />
      )}
    </div>
  );
}
