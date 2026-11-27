import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { cn } from "../../ui/utils";
import {
  normalizeIdentity,
  songIdOf,
  toCandidate,
  type LibrarySong,
  type SongCandidate,
} from "../../../lib/poetic-piction/presentation/resolveArtworkSong";
import type { ArtworkRecord } from "../../../lib/poetic-piction/presentation/types";

/**
 * Admin-only Library link picker. Lists every current Library song by
 * artist/title with approval state and lyric line count; saves exactly one
 * deliberate selection. Replacing an existing link asks for confirmation.
 * Artwork, studies and songs are never modified.
 */
export function ArtworkSongLinkPicker({
  artwork,
  songs,
  currentSongId,
  onLink,
  onUnlink,
  onClose,
}: {
  artwork: ArtworkRecord | null;
  songs: LibrarySong[];
  currentSongId?: string;
  onLink: (song: LibrarySong) => void;
  onUnlink: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const rows = useMemo(() => {
    const q = normalizeIdentity(query);
    const title = artwork ? normalizeIdentity(artwork.metadata.song) : "";
    return songs
      .filter((s) => !s.deletedAt && s.status !== "deleted" && songIdOf(s))
      .map((s) => ({ song: s, c: toCandidate(s) }))
      .filter(({ c }) => !q || normalizeIdentity(`${c.artist} ${c.song} ${c.project ?? ""}`).includes(q))
      // Same-title songs first as a convenience — never auto-selected.
      .sort((a, b) => Number(normalizeIdentity(b.c.song) === title) - Number(normalizeIdentity(a.c.song) === title) || a.c.artist.localeCompare(b.c.artist));
  }, [songs, query, artwork]);

  const selected = rows.find((r) => r.c.songId === chosen);
  const replacing = !!currentSongId && !!chosen && chosen !== currentSongId;

  const save = () => {
    if (!selected) return;
    if (replacing && !confirming) return setConfirming(true);
    onLink(selected.song);
    onClose();
  };

  return (
    <Dialog open={!!artwork} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] grid-rows-[auto_auto_minmax(0,1fr)_auto] border-gold/30 bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Link lyrics</DialogTitle>
          <DialogDescription>
            {artwork ? (
              <>
                Artwork “{artwork.metadata.song}” — {artwork.metadata.artist}. Choose the Library song whose approved lyrics this artwork plays.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search artist or title" aria-label="Search Library songs" />
        <ul className="min-h-0 space-y-1 overflow-y-auto pr-1" role="listbox" aria-label="Library songs">
          {rows.map(({ c }) => (
            <li key={c.songId}>
              <CandidateRow c={c} active={chosen === c.songId} current={currentSongId === c.songId} onSelect={() => { setChosen(c.songId); setConfirming(false); }} />
            </li>
          ))}
          {!rows.length && <li className="py-6 text-center text-sm text-smoke">No Library songs match.</li>}
        </ul>
        {confirming && selected && (
          <p role="alert" className="rounded-md border border-gold/40 bg-gold/10 p-3 text-sm text-parchment">
            Replace the current link with “{selected.c.song}” — {selected.c.artist}? The artwork and any saved studies are kept.
          </p>
        )}
        <DialogFooter className="gap-2 sm:justify-between">
          {currentSongId ? (
            <Button variant="ghost" onClick={() => { onUnlink(); onClose(); }}>
              Remove link
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!selected || chosen === currentSongId} onClick={save}>
              {confirming ? "Confirm replace" : replacing ? "Replace linked song" : "Link song"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CandidateRow({ c, active, current, onSelect }: { c: SongCandidate; active: boolean; current: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors",
        active ? "border-gold/70 bg-gold/15" : "border-white/8 hover:bg-white/5",
      )}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm text-offwhite">{c.song}</span>
        <span className="block truncate font-mono-meta text-[11px] text-smoke">
          {c.artist}
          {c.project ? ` · ${c.project}` : ""}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 font-mono-meta text-[10px] uppercase tracking-wider">
        <span className={c.approved ? "text-emerald-400" : "text-gold"}>{c.approved ? "Approved" : "Not approved"}</span>
        <span className="text-smoke">{c.lineCount} lines{current ? " · linked" : ""}</span>
      </span>
    </button>
  );
}
