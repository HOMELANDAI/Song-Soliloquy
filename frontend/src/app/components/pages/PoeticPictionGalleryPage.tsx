import { useCallback, useRef, useState } from "react";
import { POETIC_PICTION_ARTWORKS } from "../../data/poetic-piction/gallery";
import { usePoeticPictionGalleryData } from "../../lib/poetic-piction/presentation/usePoeticPictionGalleryData";
import type { GalleryEntry, PresentationRecord } from "../../lib/poetic-piction/presentation/types";
import { getCurrentRole } from "../../lib/permissions/permissionsStore";
import { canAccessAdmin } from "../../lib/permissions/permissionsTypes";
import { PoeticPictionViewer, READINESS_LABEL } from "../poetic-piction/presentation/PoeticPictionViewer";
import { ArtworkSongLinkPicker } from "../poetic-piction/presentation/ArtworkSongLinkPicker";
import "../poetic-piction/presentation/PoeticPictionViewer.css";

const METHOD_LABEL = { explicit: "Explicit link", "unique-metadata": "Exact artist + title", "admin-confirmed": "Admin-confirmed" } as const;

function LaunchIcon() {
  return (
    <span className="ppx-launch-icon" aria-hidden>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path d="M7 12h10m0 0-5-5m5 5-5 5" stroke="#f3dbad" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Poetic Piction — gallery of finished studies; a tile expands into the synchronized theater. */
export function PoeticPictionGalleryPage() {
  const { entries, resolutions, songs, link, unlink } = usePoeticPictionGalleryData();
  const isAdmin = canAccessAdmin(getCurrentRole());
  // The featured study is the mapped reference; every other artwork resolves independently.
  const featured = entries.find((e): e is PresentationRecord => e.status === "published" && e.mode === "mapped") ?? null;
  const more = entries.filter((e) => e !== featured);
  const playable = more.filter((e) => e.status === "published").length;
  const [linking, setLinking] = useState<string | null>(null);
  const linkingArtwork = POETIC_PICTION_ARTWORKS.find((a) => a.id === linking) ?? null;
  const linkingResolution = resolutions.find((r) => r.artworkId === linking);

  const [active, setActive] = useState<GalleryEntry | null>(null);
  const [open, setOpen] = useState(false);
  const tiles = useRef(new Map<string, HTMLButtonElement>());

  const getOrigin = useCallback(() => (active ? tiles.current.get(active.id)?.getBoundingClientRect() ?? null : null), [active]);
  const launch = (entry: GalleryEntry) => {
    setActive(entry);
    setOpen(true);
  };
  const close = useCallback(() => {
    setOpen(false);
    if (active) tiles.current.get(active.id)?.focus({ preventScroll: true });
  }, [active]);
  const requestLink = useCallback((artworkId: string) => {
    setOpen(false);
    setLinking(artworkId);
  }, []);
  const tileRef = (id: string) => (el: HTMLButtonElement | null) => {
    if (el) tiles.current.set(id, el);
    else tiles.current.delete(id);
  };

  return (
    <div className="ppx ppx-page">
      <main className="ppx-gallery" aria-hidden={open || undefined}>
        <div className="ppx-eyebrow">THE POETIC PICTION COLLECTION</div>
        <div className="ppx-intro">
          <h1>
            When the words
            <br />
            <em>come into focus.</em>
          </h1>
          <p>
            Open the artwork. Follow every lyric. As each phrase illuminates, the corresponding part of the image answers—one visual
            thought at a time.
          </p>
        </div>

        {featured && (
          <>
            <div className="ppx-gallery-head">
              <h2>FEATURED STUDY</h2>
              <span>01 STUDY &nbsp; · &nbsp; {featured.format.toUpperCase()}</span>
            </div>
            <div className="ppx-gallery-body">
              <button
                ref={tileRef(featured.id)}
                className="ppx-study-tile"
                type="button"
                aria-label={`Open Poetic Piction: ${featured.metadata.song} by ${featured.metadata.artist.replace(/&/g, "and")}`}
                onClick={() => launch(featured)}
              >
                <img src={featured.art.src} alt={featured.art.alt} />
                <span className="ppx-tile-shade" />
                <span className="ppx-tile-top">
                  <span>
                    PP / {featured.number} &nbsp;–&nbsp; {featured.format.toUpperCase()}
                  </span>
                  <span className="ppx-tile-count">{featured.lines.length} LYRIC LINES</span>
                </span>
                <span className="ppx-tile-bottom">
                  <span>
                    <span className="ppx-tile-artist">{featured.metadata.artist}</span>
                    <span className="ppx-tile-title">{featured.metadata.song}</span>
                    <span className="ppx-tile-foot">
                      {featured.metadata.project ? <>{featured.metadata.project.toUpperCase()} &nbsp; / &nbsp; </> : null}
                      OPEN INTERACTIVE ART
                    </span>
                  </span>
                  <LaunchIcon />
                </span>
              </button>
              <aside className="ppx-explain" aria-label="How this experience works">
                <span className="ppx-eyebrow" style={{ fontSize: 9, letterSpacing: ".22em" }}>
                  THE EXPERIENCE
                </span>
                <h3>
                  Picture and verse,
                  <br />
                  in conversation.
                </h3>
                <ol>
                  {[
                    ["The gallery tile opens.", "Artwork glides toward you in a slow cinematic expansion."],
                    ["Lyrics appear opposite.", "The original verse remains readable and source-locked."],
                    ["Words illuminate in order.", "Each highlighted phrase activates its matching location in the art."],
                    ["The whole verse completes.", "Replay, scrub, jump to any line, or follow the automatic sequence."],
                  ].map(([title, body], i) => (
                    <li key={title}>
                      <span className="ppx-num">{String(i + 1).padStart(2, "0")}</span>
                      <div>
                        <strong>{title}</strong>
                        <small>{body}</small>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="ppx-note">
                  Playback uses illustrative timing; it does not claim synchronization to the artist’s recorded performance.
                </div>
              </aside>
            </div>
          </>
        )}

        {more.length > 0 && (
          <section className="ppx-more" aria-labelledby="ppx-more-title">
            <div className="ppx-gallery-head">
              <h2 id="ppx-more-title">MORE STUDIES</h2>
              <span>
                {String(playable).padStart(2, "0")} PLAYABLE &nbsp; · &nbsp; {String(more.length - playable).padStart(2, "0")} NEED ATTENTION
              </span>
            </div>
            <div className="ppx-more-grid">
              {more.map((entry) => (
                <StudyTile key={entry.id} entry={entry} tileRef={tileRef(entry.id)} onOpen={() => launch(entry)} />
              ))}
            </div>
          </section>
        )}

        {isAdmin && (
          <section className="ppx-more ppx-links" aria-labelledby="ppx-links-title">
            <div className="ppx-gallery-head">
              <h2 id="ppx-links-title">LIBRARY LINKS</h2>
              <span>ADMIN &nbsp; · &nbsp; ARTWORK → APPROVED LYRICS</span>
            </div>
            <ul className="ppx-link-list">
              {resolutions.map((r) => {
                const art = POETIC_PICTION_ARTWORKS.find((a) => a.id === r.artworkId)!;
                const ready = r.readiness === "ready-source";
                return (
                  <li key={r.artworkId} className="ppx-link-row" data-readiness={r.readiness}>
                    <img src={art.art.src} alt="" />
                    <div className="ppx-link-main">
                      <strong>{art.metadata.song}</strong>
                      <small>
                        {art.metadata.artist} · <code>{r.artworkId}</code>
                      </small>
                      <small>
                        {r.song ? <>Song: {r.song.metadata?.song || r.song.title} — {r.song.metadata?.artist || r.song.artist} · <code>{r.songId}</code></> : r.songId ? <>Song id <code>{r.songId}</code></> : "No song linked"}
                        {r.method ? <> · {METHOD_LABEL[r.method]}</> : null}
                      </small>
                      {!ready && <small className="ppx-link-reason">{r.reason}</small>}
                    </div>
                    <span className={`ppx-status ${ready ? "ok" : "warn"}`}>{ready ? "LINKED & READY" : READINESS_LABEL[r.readiness]}</span>
                    <button type="button" className="ppx-link-action" onClick={() => setLinking(r.artworkId)}>
                      {r.songId ? "Replace" : "Link lyrics"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
      <PoeticPictionViewer entry={active} open={open} getOrigin={getOrigin} onClose={close} onRequestLink={isAdmin ? requestLink : undefined} />
      <ArtworkSongLinkPicker
        key={linking ?? "none"}
        artwork={linkingArtwork}
        songs={songs}
        currentSongId={linkingResolution?.songId}
        onLink={(song) => linking && link(linking, song)}
        onUnlink={() => linking && unlink(linking)}
        onClose={() => setLinking(null)}
      />
    </div>
  );
}

function StudyTile({ entry, tileRef, onOpen }: { entry: GalleryEntry; tileRef: (el: HTMLButtonElement | null) => void; onOpen: () => void }) {
  const ready = entry.status === "published";
  return (
    <button
      ref={tileRef}
      className={`ppx-study-tile ppx-preview${ready ? " ppx-ready" : ""}`}
      type="button"
      aria-label={
        ready
          ? `Open Poetic Piction: ${entry.metadata.song} by ${entry.metadata.artist}`
          : `Preview Poetic Piction: ${entry.metadata.song} by ${entry.metadata.artist} (${READINESS_LABEL[entry.readiness].toLowerCase()})`
      }
      data-artwork-id={entry.id}
      onClick={onOpen}
    >
      <img src={entry.art.src} alt={entry.art.alt} />
      <span className="ppx-tile-shade" />
      <span className="ppx-tile-top">
        <span>PP / {entry.number}</span>
        <span className={`ppx-preview-badge${ready ? " ok" : ""}`}>{ready ? READINESS_LABEL["ready-source"] : READINESS_LABEL[entry.readiness]}</span>
      </span>
      <span className="ppx-tile-bottom">
        <span>
          <span className="ppx-tile-artist">{entry.metadata.artist}</span>
          <span className="ppx-tile-title">{entry.metadata.song}</span>
          <span className="ppx-tile-foot">
            {entry.format.toUpperCase()} &nbsp; / &nbsp; {ready ? <>{entry.lines.length} LINES</> : "VIEW ARTWORK"}
          </span>
        </span>
        {ready && <LaunchIcon />}
      </span>
    </button>
  );
}
