/**
 * Admin modals — built without the shadcn Dialog to avoid the
 * DialogOverlay / forwardRef warning from Radix's SlotClone.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { AlertTriangle, Archive, Trash2, RotateCcw } from "lucide-react";
import { Z } from "../../lib/zIndex";
import type { StoredSong } from "../../lib/songTypes";

// ── Shared overlay shell ──────────────────────────────────────────────────────

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(6px)", zIndex: Z.modalBackdrop }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-white/10 bg-card p-6 shadow-2xl overflow-y-auto"
        style={{ zIndex: Z.modal, position: "relative", maxHeight: "90vh" }}
      >
        {children}
      </div>
    </div>
  );
}

// ── Archive confirmation ───────────────────────────────────────────────────────

export function ArchiveModal({
  song, open, onConfirm, onCancel,
}: { song: StoredSong | null; open: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal open={open} onClose={onCancel}>
      <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
        <Archive className="size-5" />
      </div>
      <h2 className="font-display text-2xl text-offwhite mb-2">Archive this song?</h2>
      <p className="text-sm text-smoke mb-4">
        Archived songs are removed from the public Library but can be restored later.
        The public song URL remains intact.
      </p>
      {song && (
        <div className="mb-5 rounded-md border border-white/8 bg-black/30 px-4 py-3">
          <p className="font-display text-base text-offwhite">{song.title || song.metadata?.song}</p>
          <p className="font-mono-meta text-[11px] text-smoke">{song.artist || song.metadata?.artist}</p>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" className="text-smoke" onClick={onCancel}>Cancel</Button>
        <Button
          className="gap-2 border border-gold/30 bg-gold/15 text-gold hover:bg-gold/25"
          onClick={onConfirm}
        >
          <Archive className="size-4" /> Archive Song
        </Button>
      </div>
    </Modal>
  );
}

// ── Soft delete / Move to Trash ───────────────────────────────────────────────
// Does NOT require typing confirmation — just a simple confirm.

export function SoftDeleteModal({
  song, open, onConfirm, onCancel,
}: { song: StoredSong | null; open: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal open={open} onClose={onCancel}>
      <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-blood/40 bg-blood/15 text-[#e08585]">
        <Trash2 className="size-5" />
      </div>
      <h2 className="font-display text-2xl text-offwhite mb-2">Move to Trash?</h2>
      <p className="text-sm text-smoke mb-4">
        The song will be removed from the public Library and moved to Trash.
        You can restore or permanently delete it from the Admin Library.
      </p>
      {song && (
        <div className="mb-5 rounded-md border border-blood/20 bg-blood/10 px-4 py-3">
          <p className="font-display text-base text-offwhite">{song.title || song.metadata?.song}</p>
          <p className="font-mono-meta text-[11px] text-smoke">{song.canonicalSlug}</p>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" className="text-smoke" onClick={onCancel}>Cancel</Button>
        <Button
          className="gap-2 border border-blood/40 bg-blood/15 text-[#e08585] hover:bg-blood/30"
          onClick={onConfirm}
        >
          <Trash2 className="size-4" /> Move to Trash
        </Button>
      </div>
    </Modal>
  );
}

// ── Permanent delete ──────────────────────────────────────────────────────────
// Requires typing "DELETE" (case-insensitive, trimmed) to enable the button.

export function PermanentDeleteModal({
  song, open, onConfirm, onCancel,
}: { song: StoredSong | null; open: boolean; onConfirm: () => void; onCancel: () => void }) {
  const [confirmText, setConfirmText] = useState("");

  // Reset every time the modal opens or closes.
  useEffect(() => { setConfirmText(""); }, [open]);

  // Requirement: normalise with trim + toUpperCase
  const canDelete = confirmText.trim().toUpperCase() === "DELETE";

  const handleConfirm = () => {
    if (!canDelete) return;
    setConfirmText("");
    onConfirm();
  };

  const handleCancel = () => {
    setConfirmText("");
    onCancel();
  };

  return (
    <Modal open={open} onClose={handleCancel}>
      <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-blood/40 bg-blood/15 text-[#e08585]">
        <Trash2 className="size-5" />
      </div>
      <h2 className="font-display text-2xl text-offwhite mb-2">Permanently delete this song?</h2>
      <p className="text-sm text-smoke mb-4">
        This removes the song record, parsed content, and all admin data from the local preview store.{" "}
        <strong className="text-[#e08585]">This cannot be undone.</strong>{" "}
        The same file can be re-uploaded afterwards.
      </p>
      {song && (
        <div className="mb-4 rounded-md border border-blood/20 bg-blood/10 px-4 py-3">
          <p className="font-display text-base text-offwhite">{song.title || song.metadata?.song}</p>
          <p className="font-mono-meta text-[11px] text-smoke">{song.canonicalSlug}</p>
          {song.isDemo && (
            <p className="mt-1 font-mono-meta text-[10px] text-gold">Demo songs cannot be permanently deleted.</p>
          )}
        </div>
      )}

      {!song?.isDemo && (
        <div className="mb-5">
          <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-[#e08585]">
            Type DELETE to confirm
          </p>
          <Input
            autoFocus
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && canDelete) handleConfirm(); }}
            placeholder="DELETE"
            className="border-blood/30 bg-black/30 font-mono-meta tracking-widest text-[#e08585] placeholder:text-[#e08585]/30"
          />
          <p className="mt-1.5 font-mono-meta text-[10px] text-smoke/50">
            Lowercase, uppercase, and leading/trailing spaces all work.
          </p>
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="ghost" className="text-smoke" onClick={handleCancel}>
          Cancel
        </Button>
        <Button
          disabled={song?.isDemo || !canDelete}
          className="gap-2 border border-blood/50 bg-blood/20 text-[#e08585] hover:bg-blood/35 disabled:opacity-40 disabled:cursor-not-allowed"
          onClick={handleConfirm}
        >
          <Trash2 className="size-4" /> Permanently Delete
        </Button>
      </div>
    </Modal>
  );
}

// ── Replace analysis conflict ─────────────────────────────────────────────────

export function ReplaceModal({
  existing, incoming, open, onReplace, onSaveNew, onCancel, onPermanentDeleteThenImport,
}: {
  existing: StoredSong; incoming: StoredSong; open: boolean;
  onReplace: () => void; onSaveNew: () => void; onCancel: () => void;
  /** Only provided when existing is in Trash — permanently removes it then saves the new upload. */
  onPermanentDeleteThenImport?: () => void;
}) {
  const existingIsDeleted = existing.status === "deleted";
  return (
    <Modal open={open} onClose={onCancel}>
      <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-gold/30 bg-gold/10">
        <AlertTriangle className="size-5 text-gold" />
      </div>
      <h2 className="font-display text-2xl text-offwhite mb-2">
        {existingIsDeleted ? "Deleted song found" : "Existing song found"}
      </h2>
      <p className="text-sm text-smoke mb-4">
        {existingIsDeleted
          ? "A soft-deleted song with the same slug or artist + title exists in Trash."
          : "An uploaded song with the same slug or artist + title already exists in the Library."}
      </p>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className={`rounded-md border p-3 ${existingIsDeleted ? "border-blood/30 bg-blood/10" : "border-white/8 bg-black/30"}`}>
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke mb-1">
            {existingIsDeleted ? "In Trash" : "Existing"}
          </p>
          <p className="font-display text-sm text-offwhite">{existing.title}</p>
          <p className="font-mono-meta text-[10px] text-smoke">{existing.artist}</p>
          <p className="mt-1 font-mono-meta text-[9px] text-smoke/60">{existing.canonicalSlug}</p>
          <p className="font-mono-meta text-[9px] text-smoke/60">
            Updated {existing.updatedAt?.slice(0, 10) ?? "—"}
          </p>
        </div>
        <div className="rounded-md border border-gold/20 bg-gold/5 p-3">
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-1">New upload</p>
          <p className="font-display text-sm text-offwhite">{incoming.title}</p>
          <p className="font-mono-meta text-[10px] text-smoke">{incoming.artist}</p>
          <p className="mt-1 font-mono-meta text-[9px] text-smoke/60">{incoming.canonicalSlug}</p>
          {(incoming.parserWarnings?.length ?? 0) > 0 && (
            <p className="mt-1 font-mono-meta text-[9px] text-[#e08585]">
              {incoming.parserWarnings!.length} parser warning(s)
            </p>
          )}
        </div>
      </div>

      {/* Action buttons — stacked so they're always fully visible */}
      <div className="flex flex-col gap-2">
        {existingIsDeleted ? (
          <>
            <Button className="gap-2 w-full" onClick={onReplace}>
              <RotateCcw className="size-4" /> Restore from Trash &amp; Replace Analysis
            </Button>
            {onPermanentDeleteThenImport && (
              <Button
                variant="outline"
                className="gap-2 w-full border-blood/40 text-[#e08585] hover:bg-blood/15"
                onClick={onPermanentDeleteThenImport}
              >
                <Trash2 className="size-4" /> Clear Trash Record &amp; Import Fresh
              </Button>
            )}
            <Button
              variant="outline"
              className="gap-2 w-full border-white/15 text-smoke hover:text-offwhite"
              onClick={onSaveNew}
            >
              Save as New Separate Song
            </Button>
          </>
        ) : (
          <>
            <Button className="gap-2 w-full" onClick={onReplace}>
              Replace Existing Analysis
            </Button>
            <Button
              variant="outline"
              className="gap-2 w-full border-white/15 text-smoke hover:text-offwhite"
              onClick={onSaveNew}
            >
              Save as New Separate Song
            </Button>
          </>
        )}
        <Button variant="ghost" className="w-full text-smoke" onClick={onCancel}>Cancel</Button>
      </div>
    </Modal>
  );
}
