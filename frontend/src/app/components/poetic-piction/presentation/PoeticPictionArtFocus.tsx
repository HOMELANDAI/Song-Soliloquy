import type { CSSProperties, Ref } from "react";
import type { ArtZone, PresentationArt } from "../../../lib/poetic-piction/presentation/types";

/**
 * Artwork with the live focus: radial reveal through a dim layer, gold halo
 * (re-keyed per cue so its 880ms reveal replays), dashed ambient ring, bright
 * focus dot, scanline, slow breathing, and scene variants. Zone coordinates are
 * percentages of the artwork's intrinsic content box.
 */
export function PoeticPictionArtFocus({
  art,
  zone,
  cueKey,
  artRef,
  sourceOnly = false,
}: {
  art: PresentationArt;
  zone: ArtZone | null;
  cueKey: string | number;
  artRef?: Ref<HTMLDivElement>;
  /** No reviewed art map: neutral full-artwork light per cue — never a pointed location. */
  sourceOnly?: boolean;
}) {
  const style = {
    "--ar": `${art.width} / ${art.height}`,
    ...(zone ? { "--fx": `${zone.x}%`, "--fy": `${zone.y}%` } : {}),
  } as CSSProperties;
  return (
    <div ref={artRef} className={`ppx-art${zone ? ` scene-${zone.scene}` : ""}${sourceOnly ? " mode-source" : ""}`} style={style}>
      <img src={art.src} alt={art.alt} draggable={false} />
      {sourceOnly && (
        <>
          <div className="ppx-scanline" aria-hidden />
          <div key={cueKey} className="ppx-global-light" aria-hidden />
        </>
      )}
      {zone && (
        <>
          <div className="ppx-art-dim" aria-hidden />
          <div className="ppx-scanline" aria-hidden />
          <div className="ppx-street-flash" aria-hidden />
          <div key={cueKey} className="ppx-focus-halo" aria-hidden>
            <span className="ppx-focus-dot" />
          </div>
        </>
      )}
    </div>
  );
}
