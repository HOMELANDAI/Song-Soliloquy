import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { resolveSongAnalysis } from "../../lib/songResolver";
import { studyStore } from "../../lib/poetic-piction/studyStore";
import { hottestBar, keyBar, lowerThird, pictionStudy, titleCard } from "../../lib/live/presentation/payloads";
import { toBroadcast } from "../../lib/live/presentation/payloads";
import type { OverlayPayload } from "../../lib/live/presentation/types";
import { OverlayCanvas, PresentationOverlay, useTransparentPage } from "../overlays/PresentationOverlay";

const dim = (v: string | null, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 100 && n <= 8000 ? Math.round(n) : d;
};

/**
 * /overlay/song/:slug[/hottest-bar|key-bars|poetic-piction|lower-third] — fixed,
 * read-only song overlays. The song resolves locally, else from the Song
 * Soliloquy API (Browser Sources do not share the creator's local library).
 */
export function OverlaySongPage() {
  useTransparentPage();
  const { slug = "", variant = "" } = useParams();
  const [search] = useSearchParams();
  const w = dim(search.get("w"), 1920);
  const h = dim(search.get("h"), 1080);
  const [payload, setPayload] = useState<OverlayPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let song: any = resolveSongAnalysis(slug);
      if (!song) {
        try {
          const { getSong } = await import("../../lib/api");
          song = await getSong(slug);
        } catch {
          song = null;
        }
      }
      if (!song || cancelled) return;
      const i = Math.max(0, Number(search.get("i") ?? 0) || 0);
      let p: OverlayPayload | null = null;
      if (variant === "hottest-bar") p = hottestBar(song);
      else if (variant === "key-bars") p = keyBar(song, i);
      else if (variant === "lower-third") p = lowerThird(song);
      else if (variant === "poetic-piction") {
        const studies = await studyStore.list(song.canonicalSlug || song.id).catch(() => []);
        const s = studies.filter((x) => x.state !== "rejected")[i];
        p = s ? pictionStudy(song, s) : null;
      } else p = titleCard(song);
      if (!cancelled) setPayload(toBroadcast(p));
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, variant, search]);

  return (
    <OverlayCanvas w={w} h={h}>
      <PresentationOverlay payload={payload} w={w} h={h} />
    </OverlayCanvas>
  );
}
