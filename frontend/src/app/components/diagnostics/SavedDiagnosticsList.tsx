import { Flame, Trash2 } from "lucide-react";
import { cn } from "../ui/utils";
import type { SavedDiagnostics } from "../../lib/diagnostics/diagnosticsStore";
import { Pill } from "./primitives";

export function SavedDiagnosticsList({
  items,
  activeId,
  onOpen,
  onRemove,
}: {
  items: SavedDiagnostics[];
  activeId: string | null;
  onOpen: (item: SavedDiagnostics) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-white/8 bg-card/60 p-5 backdrop-blur">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-display text-xl text-offwhite">Saved analyses</h3>
        <span className="font-mono-meta text-[11px] text-smoke">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-smoke">Reviewed results you save appear here. They stay separate from the Library.</p>
      ) : (
        <ul className="-mx-2 max-h-80 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className={cn("group flex items-center gap-2 rounded-lg px-2 py-2", activeId === item.id ? "bg-gold/10" : "hover:bg-white/5")}>
              <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm text-offwhite">{item.title}</span>
                <span className="mt-0.5 flex items-center gap-2 font-mono-meta text-[10px] text-smoke">
                  {new Date(item.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  <Pill tone={item.run.diagnostics.export_status === "complete" ? "ok" : "warn"} className="px-1.5 py-0 text-[9px]">
                    {item.run.diagnostics.export_status}
                  </Pill>
                  {item.run.diagnostics.hottest_bar && (
                    <span className="inline-flex items-center gap-0.5">
                      <Flame className="size-3 text-gold" /> {item.run.diagnostics.hottest_bar.score}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.title}`}
                className="rounded p-1.5 text-smoke opacity-0 transition-opacity hover:text-[#f0a3a3] focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
