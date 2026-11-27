/**
 * Single shared confirmation modal for both soft-delete and permanent-delete.
 * Confirm button enables when the user types (case-insensitive) the required phrase.
 */
import { useEffect, useState } from "react";
import { Trash2, Archive } from "lucide-react";
import { Z } from "../../lib/zIndex";
import type { StoredSong } from "../../lib/songTypes";

export type DeleteMode = "soft" | "permanent";

const CONFIG = {
  soft: {
    title:     "Move to Trash?",
    body:      "The song will be removed from the public Library and moved to Trash. You can restore it later.",
    phrase:    "TRASH",
    btnLabel:  "Move to Trash",
    Icon:      Archive,
    btnClass:  "border-gold/40 bg-gold/15 text-gold hover:bg-gold/25",
    iconClass: "border-gold/30 bg-gold/10 text-gold",
  },
  permanent: {
    title:     "Permanently delete this song?",
    body:      "This removes the record from the local preview store. The same file can be re-uploaded afterwards.",
    phrase:    "DELETE",
    btnLabel:  "Permanently Delete",
    Icon:      Trash2,
    btnClass:  "border-blood/50 bg-blood/20 text-[#e08585] hover:bg-blood/35",
    iconClass: "border-blood/40 bg-blood/15 text-[#e08585]",
  },
} as const;

interface Props {
  song: StoredSong | null;
  open: boolean;
  mode: DeleteMode;
  onConfirm: () => void;
  onCancel: () => void;
  /** Optional error from the last attempt */
  error?: string | null;
}

export function UnifiedDeleteModal({ song, open, mode, onConfirm, onCancel, error }: Props) {
  const [text, setText] = useState("");

  // Reset on every open/close change
  useEffect(() => { setText(""); }, [open]);

  const cfg = CONFIG[mode];
  const canConfirm = text.trim().toUpperCase() === cfg.phrase;

  const handleConfirm = () => { if (canConfirm) { setText(""); onConfirm(); } };
  const handleCancel  = () => { setText(""); onCancel(); };

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") handleCancel(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open]); // eslint-disable-line

  if (!open) return null;

  const { Icon } = cfg;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(6px)", zIndex: Z.modalBackdrop }}
      onClick={(e) => { if (e.target === e.currentTarget) handleCancel(); }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/10 bg-card p-6 shadow-2xl"
        style={{ zIndex: Z.modal, position: "relative" }}
      >
        <div className={`mb-4 flex size-10 items-center justify-center rounded-lg border ${cfg.iconClass}`}>
          <Icon className="size-5" />
        </div>
        <h2 className="font-display text-2xl text-offwhite mb-2">{cfg.title}</h2>
        <p className="text-sm text-smoke mb-4">{cfg.body}</p>

        {song && (
          <div className="mb-4 rounded-md border border-white/8 bg-black/30 px-4 py-3">
            <p className="font-display text-base text-offwhite">{song.title || song.metadata?.song}</p>
            <p className="font-mono-meta text-[11px] text-smoke">{song.canonicalSlug}</p>
            {song.isDemo && (
              <p className="mt-1 font-mono-meta text-[10px] text-gold">Demo songs cannot be permanently deleted.</p>
            )}
          </div>
        )}

        <div className="mb-5">
          <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-smoke/70">
            Type <strong className="text-offwhite">{cfg.phrase}</strong> to confirm
            <span className="ml-1 text-smoke/50">(case-insensitive)</span>
          </p>
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && canConfirm) handleConfirm(); }}
            placeholder={cfg.phrase}
            className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono-meta tracking-widest text-offwhite placeholder:text-smoke/30 focus:outline-none focus:border-gold/40"
          />
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-blood/30 bg-blood/10 px-3 py-2 font-mono-meta text-[11px] text-[#e08585]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            onClick={handleCancel}
            className="rounded-md border border-white/10 px-4 py-2 font-mono-meta text-[11px] text-smoke hover:text-offwhite"
          >
            Cancel
          </button>
          <button
            disabled={song?.isDemo || !canConfirm}
            onClick={handleConfirm}
            className={`flex items-center gap-2 rounded-md border px-4 py-2 font-mono-meta text-[11px] disabled:opacity-40 disabled:cursor-not-allowed ${cfg.btnClass}`}
          >
            <Icon className="size-4" /> {cfg.btnLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
