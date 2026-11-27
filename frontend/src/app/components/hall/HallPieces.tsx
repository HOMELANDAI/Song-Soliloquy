import type { ReactNode } from "react";
import { Link } from "react-router";
import { chamberFor } from "../../lib/hall/chambers";
import { exhibitCode } from "../../lib/hall/registry";
import type { HallRecord } from "../../lib/hall/types";

export const EMPTY_CHAMBER = "The standard remains. Its place awaits the writing worthy of it.";
export const EMPTY_COLLECTION = "The founding collection is awaiting curatorial approval.";
export const EMPTY_QUEUE = "No eligible candidates currently await review.";

export function HallEmpty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="hall-empty" role="status">
      <p>{text}</p>
      {children ? <div style={{ marginTop: 22 }}>{children}</div> : null}
    </div>
  );
}

export const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
};

/** Exhibition plaque — the exact lyric first, then attribution and distinction. */
export function ExhibitPlaque({ record }: { record: HallRecord }) {
  const chamber = chamberFor(record.approved_score);
  return (
    <Link to={`/the-hall/exhibits/${record.exhibit_id}`} className="hall-plaque" data-chamber={record.chamber ?? undefined} aria-label={`Exhibit ${exhibitCode(record)}: ${record.song} by ${record.artist}`}>
      <span className="hall-inscription" style={{ fontSize: 9 }}>
        {chamber?.name ?? "Unassigned"}
        {record.induction_status === "recognized" ? " · Recognition" : ""}
      </span>
      <span className="lyric">“{record.lyric_excerpt}”</span>
      <span className="meta">
        <strong>{record.artist}</strong>
        <span>
          {record.song}
          {record.project ? ` · ${record.project}` : ""}
        </span>
      </span>
      <span className="foot">
        <span>
          <span className="code">{exhibitCode(record)}</span>
          <span className="hall-muted" style={{ display: "block", fontSize: 11, marginTop: 4 }}>
            {record.induction_status === "recognized" ? "Recognized" : "Inducted"} {formatDate(record.induction_date)}
          </span>
        </span>
        <span className="score" aria-label={`Score ${record.approved_score}`}>
          {record.approved_score}
        </span>
      </span>
    </Link>
  );
}
