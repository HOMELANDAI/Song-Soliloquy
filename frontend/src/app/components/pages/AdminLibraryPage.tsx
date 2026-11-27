import { useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { Link } from "react-router";
import { Pin, RefreshCw, AlertTriangle, Archive, Trash2, Download, FlaskConical, PenLine } from "lucide-react";
import { toast } from "sonner";
import { SectionHeading } from "../common/SectionHeading";
import { SongCardMenu } from "../library/SongCardMenu";
import { ArchiveModal, SoftDeleteModal, PermanentDeleteModal } from "../admin/AdminModals";
import { UnifiedDeleteModal } from "../admin/UnifiedDeleteModal";
import { ParserWarningBadge } from "../common/ParserWarningBadge";
import { LyricsCompletionDialog } from "../admin/LyricsCompletionDialog";
import { downloadLibraryZip } from "../../lib/zipExport";
import { BallotBuilder } from "../admin/BallotBuilder";
import { ManageAccessPanel } from "../admin/ManageAccessPanel";
import { getBotdHistory } from "../../lib/botd/botdStore";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { cn } from "../ui/utils";
import { getAllSongAnalyses } from "../../lib/songResolver";
import {
  archiveSong, restoreSong, softDeleteSong, permanentDeleteSong,
  pinSong, unpinSong, moveSong,
} from "../../lib/adminSongStore";
import { STATUS_LABEL, STATUS_STYLE } from "../../lib/songLifecycle";
import type { StoredSong } from "../../lib/songTypes";

// ── Filter tabs ───────────────────────────────────────────────────────────────

type FilterTab =
  | "all" | "published" | "drafts" | "archived" | "trash"
  | "pinned" | "needs_review" | "parser_warnings" | "duplicate_warnings";

const TABS: { id: FilterTab; label: string; icon?: React.ElementType }[] = [
  { id: "all",               label: "All Songs" },
  { id: "published",         label: "Published" },
  { id: "drafts",            label: "Drafts" },
  { id: "archived",          label: "Archived",         icon: Archive },
  { id: "trash",             label: "Trash",             icon: Trash2 },
  { id: "pinned",            label: "Pinned",            icon: Pin },
  { id: "needs_review",      label: "Needs Review",      icon: AlertTriangle },
  { id: "parser_warnings",   label: "Parser Warnings",   icon: AlertTriangle },
];

// ── Sort options ──────────────────────────────────────────────────────────────

type SortKey = "newest" | "oldest" | "artist" | "title" | "status" | "updated";
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest",  label: "Newest first" },
  { value: "oldest",  label: "Oldest first" },
  { value: "artist",  label: "By artist" },
  { value: "title",   label: "By title" },
  { value: "status",  label: "By status" },
  { value: "updated", label: "Last updated" },
];

function sortSongs(songs: StoredSong[], key: SortKey, pinnedFirst: boolean): StoredSong[] {
  const sorted = [...songs].sort((a, b) => {
    if (pinnedFirst && a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    switch (key) {
      case "newest":  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      case "oldest":  return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
      case "artist":  return (a.artist ?? "").localeCompare(b.artist ?? "");
      case "title":   return (a.title ?? "").localeCompare(b.title ?? "");
      case "updated": return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      case "status":  return (a.status ?? "").localeCompare(b.status ?? "");
      default:        return 0;
    }
  });
  return sorted;
}

function filterSongs(songs: StoredSong[], tab: FilterTab): StoredSong[] {
  switch (tab) {
    case "published":       return songs.filter((s) => s.status === "published");
    case "drafts":          return songs.filter((s) => s.status === "draft");
    case "archived":        return songs.filter((s) => s.status === "archived");
    case "trash":           return songs.filter((s) => s.status === "deleted");
    case "pinned":          return songs.filter((s) => s.isPinned && s.status !== "deleted");
    case "needs_review":    return songs.filter((s) => s.parseStatus === "partial" || s.parseStatus === "failed");
    case "parser_warnings": return songs.filter((s) => (s.parserWarnings?.length ?? 0) > 0);
    default:                return songs.filter((s) => s.status !== "deleted");
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const LYRICS_DRAFT_KEY = (id: string) => `ss.lyrics.completion.${id}`;

function hasSavedDraft(id: string): boolean {
  try { return !!localStorage.getItem(LYRICS_DRAFT_KEY(id)); } catch { return false; }
}

function isLyricsIncomplete(song: StoredSong): boolean {
  return (
    (song as any).export_status === "incomplete" ||
    ((song as any).missing_required_fields ?? []).some((f: string) =>
      f.toLowerCase().includes("lyric")
    )
  );
}

// ── Admin Song Row ────────────────────────────────────────────────────────────

function AdminRow({
  song, idx,
  onArchive, onRestore, onSoftDelete, onPermanentDelete,
  onPin, onUnpin, onMoveUp, onMoveDown,
  onSongCompleted,
}: {
  song: StoredSong; idx: number;
  onArchive: () => void; onRestore: () => void;
  onSoftDelete: () => void; onPermanentDelete: () => void;
  onPin: () => void; onUnpin: () => void;
  onMoveUp: () => void; onMoveDown: () => void;
  onSongCompleted: (updated: StoredSong) => void;
}) {
  const [showCompletion, setShowCompletion] = useState(false);
  const [draftSaved, setDraftSaved] = useState(() => hasSavedDraft(song.id));

  const incomplete = isLyricsIncomplete(song);
  const slug = song.canonicalSlug || song.id;
  const status = song.status ?? "published";
  const songTitle = song.title || song.metadata?.song || "Untitled";

  const handleDialogClose = () => {
    setShowCompletion(false);
    // If draft was saved during this session, show the indicator
    if (hasSavedDraft(song.id)) setDraftSaved(true);
  };

  const handleComplete = (updated: StoredSong) => {
    setShowCompletion(false);
    setDraftSaved(false);
    onSongCompleted(updated);
    toast.success(`"${songTitle}" — lyrics completed, file marked complete.`);
  };

  return (
    <>
      <div className={cn(
        "group flex items-center gap-4 rounded-xl border border-white/8 bg-card/60 px-4 py-3 backdrop-blur transition-colors hover:border-white/15",
        song.isPinned && "border-gold/20"
      )}>
        <span className="font-mono-meta text-[11px] text-smoke/40 w-6 text-right shrink-0">{idx + 1}</span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            {song.isPinned && <Pin className="size-3 text-gold shrink-0" />}
            <Link
              to={`/song/${slug}`}
              className="font-display text-base text-offwhite hover:text-gold truncate"
            >
              {songTitle}
            </Link>
            {draftSaved && (
              <span className="flex items-center gap-1 rounded-full border border-gold/30 bg-gold/8 px-2 py-0.5 font-mono-meta text-[9px] text-gold">
                <PenLine className="size-2.5" /> Draft saved
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono-meta text-[10px] text-smoke">
            <span>{song.artist || song.metadata?.artist || "—"}</span>
            <span className="text-smoke/40">·</span>
            <span>{song.canonicalSlug}</span>
            {(song.parserWarnings?.length ?? 0) > 0 && (
              <span className="text-[#e08585] flex items-center gap-1">
                <AlertTriangle className="size-3" />
                {song.parserWarnings!.length} warning(s)
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className={cn("rounded border px-2 py-0.5 font-mono-meta text-[9px] uppercase tracking-wider", STATUS_STYLE[status])}>
            {STATUS_LABEL[status]}
          </span>
          {(song.parserWarnings?.length ?? 0) > 0 && (
            <ParserWarningBadge
              warnings={song.parserWarnings!}
              parseStatus={song.parseStatus}
              lyricsLines={(song.lyrics ?? []).flatMap((s) => s.lines).length}
              barCards={(song.bar_analysis ?? []).length}
              keyBars={(song.key_bars ?? []).length}
              hasHottest={!!song.hottest_bar?.bar}
            />
          )}
          <span className="hidden font-mono-meta text-[10px] text-smoke/40 md:block">
            {song.updatedAt?.slice(0, 10) ?? "—"}
          </span>
          <SongCardMenu
            song={song}
            onArchive={onArchive}
            onRestore={onRestore}
            onSoftDelete={onSoftDelete}
            onPermanentDelete={onPermanentDelete}
            onPin={onPin}
            onUnpin={onUnpin}
            onMoveUp={onMoveUp}
            onMoveDown={onMoveDown}
            onReplaceFile={() => {}}
            onEditMetadata={() => {}}
            onCompleteLyrics={incomplete ? () => setShowCompletion(true) : undefined}
          />
        </div>
      </div>

      {showCompletion && (
        <LyricsCompletionDialog
          song={song as any}
          onClose={handleDialogClose}
          onComplete={handleComplete}
        />
      )}
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function AdminLibraryPage() {
  const currentRole = getCurrentRole();
  // Lyrics Contributor can only access the lyrics completion dialog, not this page
  const navigate = useNavigate();
  if (!canAccessAdmin(currentRole)) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <p className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold mb-4">Access restricted</p>
        <h1 className="font-display text-3xl text-offwhite mb-3">Admin Library is off-limits</h1>
        {currentRole === "lyrics_contributor" ? (
          <p className="text-sm text-smoke mb-6 leading-relaxed">
            Your role (<strong className="text-parchment">Lyrics Contributor</strong>) is scoped to completing
            lyrics on incomplete songs. This Admin area isn't part of that role.{" "}
            <a href="/library" className="text-gold hover:underline">Open the Library</a> to
            find incomplete songs with a "Complete with lyrics" action.
          </p>
        ) : (
          <p className="text-sm text-smoke mb-6">
            Your current role does not grant access to the Admin Library.
          </p>
        )}
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            onClick={() => navigate(-1)}
            className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 font-mono-meta text-[12px] text-smoke hover:bg-white/10 hover:text-offwhite transition-colors"
          >
            ← Return to previous page
          </button>
          <a
            href="/library"
            className="rounded-lg border border-gold/30 bg-gold/10 px-5 py-2.5 font-mono-meta text-[12px] text-gold hover:bg-gold/20 transition-colors"
          >
            Go to Library
          </a>
        </div>
      </div>
    );
  }
  const [tab, setTab] = useState<FilterTab>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [pinnedFirst, setPinnedFirst] = useState(true);
  const [songs, setSongs] = useState<StoredSong[]>(() => getAllSongAnalyses());
  const [archiveTarget,     setArchiveTarget]     = useState<StoredSong | null>(null);
  const [softDeleteTarget,  setSoftDeleteTarget]  = useState<StoredSong | null>(null);
  const [permDeleteTarget,  setPermDeleteTarget]  = useState<StoredSong | null>(null);

  const refresh = useCallback(() => setSongs(getAllSongAnalyses()), []);

  // ── Action handlers with toast feedback ──────────────────────────────────────

  const doArchive = () => {
    if (!archiveTarget) return;
    const ok = archiveSong(archiveTarget.id);
    if (ok) {
      toast.success("Song archived.");
      setArchiveTarget(null);
      refresh();
    } else {
      toast.error("Could not archive song.");
    }
  };

  const doSoftDelete = () => {
    if (!softDeleteTarget) return;
    const ok = softDeleteSong(softDeleteTarget.id);
    if (ok) {
      toast.success("Song moved to Trash.");
      setSoftDeleteTarget(null);
      refresh();
    } else {
      toast.error("Could not move song to Trash.");
    }
  };

  const doPermanentDelete = () => {
    if (!permDeleteTarget) return;
    const ok = permanentDeleteSong(permDeleteTarget.id);
    if (ok) {
      toast.success("Song permanently deleted.");
      setPermDeleteTarget(null);
      refresh();
    } else {
      toast.error(
        permDeleteTarget.isDemo
          ? "Demo songs cannot be permanently deleted."
          : "Could not delete song — check the console."
      );
      // Keep modal open on failure so the user can see the error
    }
  };

  const handle = (fn: () => boolean | void) => {
    fn();
    refresh();
  };

  const filtered = sortSongs(filterSongs(songs, tab), sort, pinnedFirst);

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12">
      <SectionHeading
        eyebrow="Admin"
        title="Library Management"
        subtitle="Manage song lifecycle, visibility, archive, replace, and sort order."
        right={
          <div className="flex items-center gap-3">
            <Link to="/admin/parser-test" className="flex items-center gap-1.5 rounded border border-white/12 px-2.5 py-1.5 font-mono-meta text-[10px] text-smoke hover:border-gold/30 hover:text-parchment">
              <FlaskConical className="size-3" /> Parser Tests
            </Link>
            <button
              onClick={() => {
                const all = getAllSongAnalyses();
                if (all.length === 0) { toast.error("No songs to export."); return; }
                downloadLibraryZip(all as any);
                toast.success(`Exporting ${all.length} song(s) as ZIP.`);
              }}
              className="flex items-center gap-1.5 rounded border border-white/12 px-2.5 py-1.5 font-mono-meta text-[10px] text-smoke hover:border-gold/30 hover:text-parchment"
            >
              <Download className="size-3" /> Export Library
            </button>
            <Link to="/library" className="font-mono-meta text-[11px] text-smoke hover:text-gold">
              ← Public Library
            </Link>
          </div>
        }
      />

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-1.5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-meta text-[11px] transition-colors",
              tab === id
                ? "border-gold bg-gold text-[#0a0a0a]"
                : "border-white/12 text-smoke hover:border-gold/40 hover:text-parchment"
            )}
          >
            {Icon && <Icon className="size-3" />}
            {label}
            <span className={cn(
              "ml-1 rounded-full px-1 text-[9px]",
              tab === id ? "bg-black/20" : "bg-white/10"
            )}>
              {filterSongs(songs, id).length}
            </span>
          </button>
        ))}
      </div>

      {/* Sort + pinned toggle */}
      <div className="mt-4 flex items-center gap-4">
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-md border border-white/10 bg-black/30 px-3 py-1.5 font-mono-meta text-[11px] text-smoke"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 font-mono-meta text-[11px] text-smoke">
          <input
            type="checkbox"
            checked={pinnedFirst}
            onChange={(e) => setPinnedFirst(e.target.checked)}
            className="accent-gold"
          />
          Pinned first
        </label>
        <span className="ml-auto font-mono-meta text-[11px] text-smoke/50">
          {filtered.length} song{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Song rows */}
      <div className="mt-5 space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-12 text-center">
            <p className="font-display text-lg text-offwhite">No songs in this view.</p>
          </div>
        ) : (
          filtered.map((song, i) => (
            <AdminRow
              key={song.id}
              song={song}
              idx={i}
              onArchive={() => setArchiveTarget(song)}
              onRestore={() => {
                const ok = restoreSong(song.id);
                if (ok) { toast.success("Song restored."); refresh(); }
                else toast.error("Could not restore song.");
              }}
              onSoftDelete={() => setSoftDeleteTarget(song)}
              onPermanentDelete={() => setPermDeleteTarget(song)}
              onPin={() => handle(() => pinSong(song.id))}
              onUnpin={() => handle(() => unpinSong(song.id))}
              onMoveUp={() => handle(() => moveSong(song.id, "up"))}
              onMoveDown={() => handle(() => moveSong(song.id, "down"))}
              onSongCompleted={(updated) =>
                setSongs((prev) => prev.map((s) => s.id === updated.id ? updated : s))
              }
            />
          ))
        )}
      </div>

      {/* Modals — each using the correct modal type */}
      <ArchiveModal
        song={archiveTarget}
        open={!!archiveTarget}
        onConfirm={doArchive}
        onCancel={() => setArchiveTarget(null)}
      />
      <SoftDeleteModal
        song={softDeleteTarget}
        open={!!softDeleteTarget}
        onConfirm={doSoftDelete}
        onCancel={() => setSoftDeleteTarget(null)}
      />
      <PermanentDeleteModal
        song={permDeleteTarget}
        open={!!permDeleteTarget}
        onConfirm={doPermanentDelete}
        onCancel={() => setPermDeleteTarget(null)}
      />

      {/* ── Bar of the Day admin ─────────────────────────────────────────── */}
      <div className="mt-12 border-t border-white/8 pt-10">
        <BallotBuilder onRefresh={refresh} />
      </div>

      {/* BOTD history */}
      {getBotdHistory().length > 0 && (
        <div className="mt-10">
          <h3 className="font-display text-xl text-offwhite mb-4">Bar of the Day History</h3>
          <div className="overflow-x-auto rounded-xl border border-white/8">
            <table className="w-full text-[12px]">
              <thead className="border-b border-white/8 bg-black/30">
                <tr>
                  {["Date", "Bar", "Artist / Song", "Votes"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {getBotdHistory().map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2.5 font-mono-meta text-[11px] text-smoke">{b.date}</td>
                    <td className="px-4 py-2.5 text-offwhite italic max-w-[280px]">"{b.quote.slice(0,70)}{b.quote.length>70?"…":""}"</td>
                    <td className="px-4 py-2.5 text-smoke">{b.artist} — {b.songTitle}</td>
                    <td className="px-4 py-2.5 font-mono-meta text-gold">{b.votes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manage Access */}
      <div className="mt-12 border-t border-white/8 pt-10">
        <ManageAccessPanel currentRole={currentRole} />
      </div>
    </div>
  );
}
