/**
 * Song-detail modals — built without the shadcn Dialog to avoid the
 * DialogOverlay / forwardRef warning from Radix's SlotClone.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Copy, Download, Link2, Check } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";
import { cn } from "../ui/utils";
import { copyText, downloadFile } from "../../lib/clipboard";
import { toSourcePack, toYoutubeOutline } from "../../lib/serialize";
import { Z } from "../../lib/zIndex";
import type { SongAnalysis } from "../../data/types";

// ── Shared overlay shell ──────────────────────────────────────────────────────

function Modal({
  open,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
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
        className={cn(
          "w-full rounded-xl border border-gold/20 bg-card p-6 shadow-2xl overflow-y-auto",
          wide ? "sm:max-w-xl max-h-[85vh]" : "sm:max-w-lg max-h-[90vh]"
        )}
        style={{ zIndex: Z.modal, position: "relative" }}
      >
        {children}
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const FORMATS   = ["Full analysis page","NotebookLM source pack","YouTube outline","Key bars only","Hottest bar card","Raw notes"];
const FILE_TYPES = ["Markdown","PDF","JSON","TXT","DOCX"];
const INCLUDES  = ["Lyrics","Metadata","Bar analysis","Raw notes","YouTube angle","NotebookLM questions","Cultural references","Similar-song connections"];

// ── Export modal ──────────────────────────────────────────────────────────────

export function ExportModal({
  song, open, onOpenChange,
}: { song: SongAnalysis; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [format,   setFormat]   = useState(FORMATS[1]);
  const [fileType, setFileType] = useState("Markdown");
  const [includes, setIncludes] = useState<Set<string>>(new Set(INCLUDES));

  const toggle = (v: string) => setIncludes((prev) => {
    const next = new Set(prev);
    next.has(v) ? next.delete(v) : next.add(v);
    return next;
  });

  const build = () => format === "YouTube outline" ? toYoutubeOutline(song) : toSourcePack(song);

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} wide>
      <h2 className="font-display text-2xl text-offwhite mb-1">Export Analysis</h2>
      <p className="text-sm text-smoke mb-5">
        Package this breakdown for NotebookLM, a video outline, or an archive.
      </p>

      <div className="space-y-5 mb-6">
        <PillGroup label="What to export" options={FORMATS}    value={format}   onChange={setFormat} />
        <PillGroup label="File type"       options={FILE_TYPES} value={fileType} onChange={setFileType} />

        <div>
          <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold">Include</p>
          <div className="grid grid-cols-2 gap-2">
            {INCLUDES.map((inc) => (
              <label
                key={inc}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-white/8 px-3 py-2 text-sm text-offwhite hover:border-gold/30"
              >
                <Checkbox checked={includes.has(inc)} onCheckedChange={() => toggle(inc)} />
                {inc}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" className="text-smoke" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button
          variant="outline"
          className="gap-2 border-gold/30 text-parchment hover:bg-gold/10"
          onClick={() => copyText(build(), "Export copied to clipboard")}
        >
          <Copy className="size-4" /> Copy to Clipboard
        </Button>
        <Button
          className="gap-2"
          onClick={() => { downloadFile(`${song.id}.md`, build()); onOpenChange(false); }}
        >
          <Download className="size-4" /> Export
        </Button>
      </div>
    </Modal>
  );
}

// ── Share modal ───────────────────────────────────────────────────────────────

export function ShareModal({
  song, open, onOpenChange,
}: { song: SongAnalysis; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [copied, setCopied] = useState(false);
  const url = `https://songsoliloquy.app/song/${song.id}`;
  return (
    <Modal open={open} onClose={() => onOpenChange(false)}>
      <h2 className="font-display text-2xl text-offwhite mb-1">Share Analysis</h2>
      <p className="text-sm text-smoke mb-4">Send a read-only link to "{song.metadata.song}".</p>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono-meta text-xs text-parchment">
          <Link2 className="size-4 text-gold" />
          <span className="truncate">{url}</span>
        </div>
        <Button
          className="gap-2"
          onClick={() => { copyText(url, "Share link copied"); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </Modal>
  );
}

// ── Edit metadata modal ───────────────────────────────────────────────────────

export function EditMetadataModal({
  song, open, onOpenChange,
}: { song: SongAnalysis; open: boolean; onOpenChange: (v: boolean) => void }) {
  const m = song.metadata;
  const fields = [
    { key: "artist",       label: "Artist",           value: m.artist },
    { key: "song",         label: "Song",             value: m.song },
    { key: "producer",     label: "Producer",         value: m.producer },
    { key: "project",      label: "Project / Album",  value: m.project },
    { key: "release_date", label: "Release date",     value: m.release_date },
    { key: "track_number", label: "Track number",     value: m.track_number },
  ];
  return (
    <Modal open={open} onClose={() => onOpenChange(false)}>
      <h2 className="font-display text-2xl text-offwhite mb-1">Edit Metadata</h2>
      <p className="text-sm text-smoke mb-5">Confirm the details parsed from your breakdown file.</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">
              {f.label}
            </Label>
            <Input defaultValue={f.value} className="border-white/10 bg-black/30 text-offwhite" />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" className="text-smoke" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button onClick={() => onOpenChange(false)}>Save changes</Button>
      </div>
    </Modal>
  );
}

// ── Pill group ────────────────────────────────────────────────────────────────

function PillGroup({
  label, options, value, onChange,
}: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-2 font-mono-meta text-[11px] uppercase tracking-wider text-gold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              value === o
                ? "border-gold bg-gold text-primary-foreground"
                : "border-white/12 text-smoke hover:border-gold/40 hover:text-parchment"
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
