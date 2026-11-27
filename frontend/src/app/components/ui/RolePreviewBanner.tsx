/**
 * Persistent dev banner that appears on EVERY route when role-preview is active.
 * This is the sole entry/exit point for role preview — no other silent switching.
 */
import { X } from "lucide-react";
import {
  isPreviewMode, getCurrentRole, exitPreview,
} from "../../lib/permissions/permissionsStore";
import { ROLE_LABELS } from "../../lib/permissions/permissionsTypes";

export function RolePreviewBanner() {
  if (!isPreviewMode()) return null;
  const role = getCurrentRole();

  const handleExit = () => {
    exitPreview();
    window.location.reload();
  };

  return (
    <div
      className="flex items-center justify-between gap-3 px-4 py-2 text-center"
      style={{
        background: "repeating-linear-gradient(45deg,rgba(201,164,76,0.18),rgba(201,164,76,0.18) 6px,rgba(0,0,0,0.45) 6px,rgba(0,0,0,0.45) 12px)",
        borderBottom: "1px solid rgba(201,164,76,0.35)",
      }}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono-meta text-[10px] uppercase tracking-[0.18em] text-gold">
          Preview mode
        </span>
        <span className="font-mono-meta text-[11px] text-offwhite">
          Viewing as: <strong className="text-gold">{ROLE_LABELS[role]}</strong>
        </span>
        <span className="font-mono-meta text-[10px] text-smoke/60">
          ({role}@preview) · This is a dev tool — not visible to real users
        </span>
      </div>
      <button
        onClick={handleExit}
        className="flex shrink-0 items-center gap-1.5 rounded border border-gold/40 bg-gold/15 px-2.5 py-1 font-mono-meta text-[10px] uppercase tracking-wider text-gold hover:bg-gold/25 transition-colors"
      >
        <X className="size-3" /> Exit preview
      </button>
    </div>
  );
}
