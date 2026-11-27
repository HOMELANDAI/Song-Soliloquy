import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { DiagnosticsRun } from "../../lib/diagnostics/types";
import { Pill } from "./primitives";

/** Server verdict, kept separate from the model's output (spec §11.3). */
export function ValidationPanel({ run }: { run: DiagnosticsRun }) {
  const { validation, diagnostics } = run;
  const [showAll, setShowAll] = useState(false);
  const complete = diagnostics.export_status === "complete";
  const issues = [...validation.errors.map((e) => ({ ...e, level: "error" as const })), ...validation.warnings.map((w) => ({ ...w, level: "warning" as const }))];
  const shown = showAll ? issues : issues.slice(0, 6);

  return (
    <div className="rounded-xl border border-white/8 bg-black/30 p-5">
      <div className="flex flex-wrap items-center gap-3">
        {complete ? <CheckCircle2 className="size-5 text-emerald-300" /> : <AlertTriangle className="size-5 text-amber-200" />}
        <span className="font-display text-xl text-offwhite">{complete ? "Complete and verified against the source" : "Incomplete — published with its limitations"}</span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Pill tone={validation.coverage.reviewed === validation.coverage.total ? "ok" : "warn"}>
            Coverage {validation.coverage.reviewed}/{validation.coverage.total}
          </Pill>
          <Pill tone={validation.errors.length ? "bad" : "ok"}>{validation.errors.length} errors</Pill>
          <Pill tone={validation.warnings.length ? "warn" : "muted"}>{validation.warnings.length} warnings</Pill>
        </span>
      </div>

      {diagnostics.missing_required_fields.length > 0 && (
        <p className="mt-3 text-sm text-smoke">
          Missing or failed: <span className="font-mono-meta text-xs text-parchment">{diagnostics.missing_required_fields.join(", ")}</span>
        </p>
      )}

      {diagnostics.limitations.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {diagnostics.limitations.map((l, i) => (
            <li key={i} className="flex gap-2 text-sm text-parchment/90">
              <Info className="mt-0.5 size-4 shrink-0 text-gold/70" /> {l}
            </li>
          ))}
        </ul>
      )}

      {issues.length > 0 && (
        <div className="mt-4 border-t border-white/8 pt-4">
          <ul className="space-y-1.5 font-mono-meta text-[11px]">
            {shown.map((issue, i) => (
              <li key={i} className="grid grid-cols-[auto_1fr] gap-x-3">
                <span className={issue.level === "error" ? "text-[#f0a3a3]" : "text-amber-200"}>{issue.code}</span>
                <span className="text-smoke">
                  <span className="text-parchment/70">{issue.path}</span> — {issue.message}
                </span>
              </li>
            ))}
          </ul>
          {issues.length > shown.length || showAll ? (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 font-mono-meta text-[10px] uppercase tracking-wider text-gold hover:underline">
              {showAll ? "Show fewer" : `Show all ${issues.length}`}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
