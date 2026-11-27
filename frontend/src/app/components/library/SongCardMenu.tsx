import { useCallback, useRef, useState } from "react";
import { Link } from "react-router";
import {
  MoreVertical, ExternalLink, Radio, PencilLine, RefreshCw,
  Archive, Trash2, Pin, PinOff, ArrowUp, ArrowDown, RotateCcw, PenLine,
} from "lucide-react";
import { FloatingMenu } from "../ui/FloatingMenu";
import { cn } from "../ui/utils";
import type { StoredSong } from "../../lib/songTypes";

interface Props {
  song: StoredSong;
  onArchive: () => void;
  onRestore?: () => void;
  onSoftDelete: () => void;
  onPermanentDelete: () => void;
  onPin: () => void;
  onUnpin: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onReplaceFile: () => void;
  onEditMetadata: () => void;
  /** Only provided (and item only shown) when the row song has incomplete lyrics. */
  onCompleteLyrics?: () => void;
}

// ── Menu item helpers ─────────────────────────────────────────────────────────

const BASE =
  "flex w-full items-center gap-2.5 px-3 py-2 text-sm transition-colors outline-none text-left";

function Item({
  icon: Icon, label, onClick, variant = "default",
}: {
  icon: typeof Archive;
  label: string;
  onClick: () => void;
  variant?: "default" | "warning" | "danger";
}) {
  const color: Record<string, string> = {
    default: "text-[color:var(--ss-text-muted,#9a9a9a)] hover:bg-white/5 hover:text-[color:var(--ss-text-primary,#f2eee7)]",
    warning: "text-[color:var(--ss-accent-primary,#c9a44c)] hover:bg-[color:var(--ss-glow-primary,rgba(201,164,76,0.12))]",
    danger:  "text-[#e08585] hover:bg-[color:var(--ss-glow-secondary,rgba(122,31,31,0.15))]",
  };
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={cn(BASE, color[variant])}
    >
      <Icon className="size-3.5 shrink-0 opacity-80" />
      {label}
    </button>
  );
}

function Divider() {
  return <div className="my-1 border-t border-[color:var(--ss-border-subtle,rgba(201,164,76,0.14))]" />;
}

function LinkItem({
  icon: Icon, label, to,
}: {
  icon: typeof ExternalLink;
  label: string;
  to: string;
}) {
  return (
    <Link
      role="menuitem"
      to={to}
      className={cn(
        BASE,
        "text-[color:var(--ss-text-muted,#9a9a9a)] hover:bg-white/5 hover:text-[color:var(--ss-text-primary,#f2eee7)]"
      )}
    >
      <Icon className="size-3.5 shrink-0 opacity-80" />
      {label}
    </Link>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SongCardMenu(props: Props) {
  const { song } = props;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const act = (fn: () => void) => () => { fn(); close(); };

  const slug = song.canonicalSlug || song.id;
  const isArchived = song.status === "archived";
  const isDeleted  = song.status === "deleted";

  return (
    <>
      <button
        ref={triggerRef}
        aria-label="Song actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={cn(
          "flex size-7 items-center justify-center rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1",
          open
            ? "bg-white/10 text-[color:var(--ss-text-primary,#f2eee7)]"
            : "text-[color:var(--ss-text-muted,#9a9a9a)] hover:bg-white/8 hover:text-[color:var(--ss-text-primary,#f2eee7)]"
        )}
      >
        <MoreVertical className="size-4" />
      </button>

      <FloatingMenu
        triggerRef={triggerRef}
        open={open}
        onClose={close}
        menuWidth={220}
      >
        <LinkItem icon={ExternalLink} label="Open Song Page"       to={`/song/${slug}`} />
        <LinkItem icon={Radio}        label="Open in Live Studio"   to={`/song/${slug}/live`} />
        <Item icon={PencilLine} label="Edit Metadata"        onClick={act(props.onEditMetadata)} />
        <Item icon={RefreshCw}  label="Replace Analysis File" onClick={act(props.onReplaceFile)} />
        {props.onCompleteLyrics && (
          <Item icon={PenLine} label="Complete Lyrics" onClick={act(props.onCompleteLyrics)} variant="warning" />
        )}

        <Divider />

        {song.isPinned
          ? <Item icon={PinOff} label="Unpin"          onClick={act(props.onUnpin)} />
          : <Item icon={Pin}    label="Pin to Top"     onClick={act(props.onPin)} />}
        <Item icon={ArrowUp}   label="Move Up"         onClick={act(props.onMoveUp)} />
        <Item icon={ArrowDown} label="Move Down"       onClick={act(props.onMoveDown)} />

        <Divider />

        {isArchived || isDeleted
          ? <Item icon={RotateCcw} label="Restore"      onClick={act(props.onRestore ?? (() => {}))} variant="warning" />
          : <Item icon={Archive}   label="Archive"       onClick={act(props.onArchive)}               variant="warning" />}

        <Item icon={Trash2} label="Delete"              onClick={act(props.onSoftDelete)}       variant="danger" />
        <Item icon={Trash2} label="Permanently Delete"  onClick={act(props.onPermanentDelete)}  variant="danger" />
      </FloatingMenu>
    </>
  );
}
