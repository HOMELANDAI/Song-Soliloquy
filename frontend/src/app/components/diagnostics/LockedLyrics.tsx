import { useMemo } from "react";
import { cn } from "../ui/utils";
import { anchorRange, segmentLine, type Mark } from "../../lib/diagnostics/anchorText";
import type { Anchor, Device, LockedSource, LyricDiagnostics, RhymeSpan } from "../../lib/diagnostics/types";
import { familyColor } from "./primitives";

export type LyricsMode = "devices" | "rhyme" | "selections";

type DeviceMark = { kind: "device"; device: Device };
type RhymeMark = { kind: "rhyme"; span: RhymeSpan; position: "end" | "internal" };
type SelectionMark = { kind: "selection"; role: "hottest" | "key" | "quote" };
type AnyMark = DeviceMark | RhymeMark | SelectionMark;

const SELECTION_STYLE: Record<SelectionMark["role"], string> = {
  hottest: "var(--ss-fx-glow)",
  key: "var(--ss-gold)",
  quote: "#B9C7D9",
};

function addMarks(into: Map<string, Mark<AnyMark>[]>, anchors: Anchor[], lineText: (id: string) => string | undefined, data: AnyMark) {
  for (const anchor of anchors) {
    const text = lineText(anchor.line_id);
    const range = text === undefined ? null : anchorRange(anchor, text);
    if (!range) continue;
    const list = into.get(anchor.line_id) ?? [];
    list.push({ start: range[0], end: range[1], data });
    into.set(anchor.line_id, list);
  }
}

/**
 * The locked source with stable line IDs and one annotation layer at a time —
 * semantic findings, rhyme families, or editorial selections are never mixed,
 * and overlapping findings split the text without altering it.
 */
export function LockedLyrics({
  source,
  diagnostics,
  mode,
  selectedDeviceId,
  onSelectDevice,
}: {
  source: LockedSource;
  diagnostics: LyricDiagnostics;
  mode: LyricsMode;
  selectedDeviceId: string | null;
  onSelectDevice: (id: string) => void;
}) {
  const marks = useMemo(() => {
    const byLine = new Map<string, Mark<AnyMark>[]>();
    const texts = new Map(source.sections.flatMap((s) => s.lines.map((l) => [l.line_id, l.text] as const)));
    const lineText = (id: string) => texts.get(id);
    if (mode === "devices") {
      for (const device of diagnostics.devices) addMarks(byLine, device.anchors, lineText, { kind: "device", device });
    } else if (mode === "rhyme") {
      for (const map of diagnostics.rhyme_maps) {
        for (const row of map.lines) {
          if (row.end_span) addMarks(byLine, [row.end_span.anchor], lineText, { kind: "rhyme", span: row.end_span, position: "end" });
          for (const span of row.internal_spans) addMarks(byLine, [span.anchor], lineText, { kind: "rhyme", span, position: "internal" });
        }
      }
    } else {
      for (const kb of diagnostics.key_bars) addMarks(byLine, kb.anchors, lineText, { kind: "selection", role: "key" });
      for (const q of diagnostics.quotables) addMarks(byLine, q.anchors, lineText, { kind: "selection", role: "quote" });
      if (diagnostics.hottest_bar) addMarks(byLine, diagnostics.hottest_bar.anchors, lineText, { kind: "selection", role: "hottest" });
    }
    return byLine;
  }, [source, diagnostics, mode]);

  const schemes = useMemo(() => new Map(diagnostics.rhyme_maps.map((m) => [m.section_id, m.end_scheme])), [diagnostics.rhyme_maps]);

  return (
    <div className="space-y-6">
      {source.sections.map((section) => (
        <div key={section.section_id}>
          <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono-meta text-[11px] font-semibold tracking-wider text-gold">{section.section_id}</span>
            <span className="text-sm text-smoke">{section.label}</span>
            {mode === "rhyme" && schemes.get(section.section_id) && (
              <span className="font-mono-meta text-[10px] tracking-[0.2em] text-parchment/70">{schemes.get(section.section_id)}</span>
            )}
          </div>
          <ol className="space-y-1">
            {section.lines.map((line) => (
              <li key={line.line_id} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-3">
                <span className="font-mono-meta text-[10px] text-smoke/45">{line.line_id}</span>
                <span className="text-[15px] leading-relaxed text-offwhite">
                  {segmentLine(line.text, marks.get(line.line_id) ?? []).map((seg, i) =>
                    seg.marks.length ? (
                      <Segment key={i} text={seg.text} marks={seg.marks.map((m) => m.data)} selectedDeviceId={selectedDeviceId} onSelectDevice={onSelectDevice} />
                    ) : (
                      <span key={i}>{seg.text}</span>
                    ),
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function Segment({
  text,
  marks,
  selectedDeviceId,
  onSelectDevice,
}: {
  text: string;
  marks: AnyMark[];
  selectedDeviceId: string | null;
  onSelectDevice: (id: string) => void;
}) {
  const devices = marks.filter((m): m is DeviceMark => m.kind === "device").map((m) => m.device);
  if (devices.length) {
    const selected = devices.find((d) => d.id === selectedDeviceId);
    const lead = selected ?? devices[0];
    const dashed = devices.every((d) => d.support_status !== "supported");
    return (
      <button
        type="button"
        onClick={() => {
          // Repeated clicks cycle through overlapping findings on the same words.
          const i = devices.findIndex((d) => d.id === selectedDeviceId);
          onSelectDevice(devices[(i + 1) % devices.length].id);
        }}
        title={devices.map((d) => `${d.id} · ${d.types.join(", ")}`).join("\n")}
        className={cn(
          "rounded-sm px-0.5 underline decoration-2 underline-offset-4 transition-colors",
          dashed ? "decoration-dashed" : "decoration-solid",
          selected ? "bg-gold/25 text-offwhite decoration-gold" : "decoration-gold/70 hover:bg-gold/10",
          devices.length > 1 && "decoration-[3px]",
          lead.support_status === "unresolved" && "decoration-white/40",
        )}
      >
        {text}
      </button>
    );
  }

  const rhymes = marks.filter((m): m is RhymeMark => m.kind === "rhyme");
  if (rhymes.length) {
    const end = rhymes.find((r) => r.position === "end");
    const internal = rhymes.find((r) => r.position === "internal");
    const endColor = end ? familyColor(end.span.family) : undefined;
    const internalColor = internal ? familyColor(internal.span.family) : undefined;
    return (
      <span
        title={rhymes.map((r) => `${r.span.family} · ${r.span.rhyme_type} (${r.position})`).join("\n")}
        className="rounded-sm px-0.5"
        style={{
          background: endColor ? `color-mix(in srgb, ${endColor} 24%, transparent)` : undefined,
          textDecorationLine: internalColor ? "underline" : undefined,
          textDecorationColor: internalColor,
          textDecorationThickness: internalColor ? "2px" : undefined,
          textUnderlineOffset: "4px",
          color: endColor ? "var(--ss-text-primary, #fff)" : undefined,
        }}
      >
        {text}
      </span>
    );
  }

  const roles = new Set(marks.filter((m): m is SelectionMark => m.kind === "selection").map((m) => m.role));
  const role = roles.has("hottest") ? "hottest" : roles.has("key") ? "key" : "quote";
  const color = SELECTION_STYLE[role];
  return (
    <span
      title={[...roles].map((r) => (r === "hottest" ? "Hottest bar" : r === "key" ? "Key bar" : "Quotable")).join(" · ")}
      className="rounded-sm px-0.5"
      style={{ background: `color-mix(in srgb, ${color} 20%, transparent)`, boxShadow: role === "hottest" ? `0 0 12px color-mix(in srgb, ${color} 45%, transparent)` : undefined }}
    >
      {text}
    </span>
  );
}
