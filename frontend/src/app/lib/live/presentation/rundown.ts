import type { PoeticPictionStudy } from "../../poetic-piction/types";
import type { HallRecord } from "../../hall/types";
import {
  barAnalysis, contextCards, crossConnections, endingScreen, entendreCard, foodForThought, hallSpotlight, hottestBar, keyBar,
  notebookQuestion, pictionStudy, songContext, startingSoon, titleCard, viewerDiscussion,
} from "./payloads";
import type { OverlayPayload, RundownItem } from "./types";

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * The recommended show sequence, built from the song's existing analysis.
 * Steps without supporting material are skipped — never invented.
 */
export function buildRundown(song: any, opts: { studies?: PoeticPictionStudy[]; hall?: HallRecord[] } = {}): RundownItem[] {
  const studies = (opts.studies ?? []).filter((s) => s.state !== "rejected");
  const byFormat = (f: string) => studies.find((s) => s.formatId === f);
  const hb = song?.hottest_bar?.bar ? norm(song.hottest_bar.bar) : "";
  const bars: any[] = Array.isArray(song?.bar_analysis) ? song.bar_analysis : [];
  // Bar Anatomy: the analysis entry for the first key bar (or the hottest bar), else the first analyzed bar.
  const kb0 = song?.key_bars?.[0]?.bar ? norm(song.key_bars[0].bar) : "";
  let anatomyIdx = bars.findIndex((b) => b?.bar && (norm(b.bar) === kb0 || (kb0 && norm(b.bar).includes(kb0))));
  if (anatomyIdx < 0) anatomyIdx = bars.findIndex((b) => b?.bar && hb && hb.includes(norm(b.bar)));
  if (anatomyIdx < 0 && bars.length) anatomyIdx = 0;

  const steps: (OverlayPayload | null | undefined)[] = [
    startingSoon(song),
    titleCard(song),
    songContext(song),
    ...contextCards(song).slice(0, 1),
    keyBar(song, 0),
    byFormat("bar-anatomy") ? pictionStudy(song, byFormat("bar-anatomy")!) : anatomyIdx >= 0 ? barAnalysis(song, anatomyIdx) : null,
    byFormat("rhyme-map") ? pictionStudy(song, byFormat("rhyme-map")!) : null,
    byFormat("meaning-layers") ? pictionStudy(song, byFormat("meaning-layers")!) : entendreCard(song, 0),
    hottestBar(song),
    (() => {
      const s = studies.find((x) => !["bar-anatomy", "rhyme-map", "meaning-layers"].includes(x.formatId));
      return s ? pictionStudy(song, s) : null;
    })(),
    notebookQuestion(song, 0),
    crossConnections(song),
    ...(opts.hall ?? []).filter((r) => r.induction_status === "inducted").slice(0, 1).map(hallSpotlight),
    viewerDiscussion(song),
    foodForThought(song),
    endingScreen(song),
  ];
  const seen = new Set<string>();
  return steps
    .filter((p): p is OverlayPayload => !!p && !seen.has(p.id) && !!seen.add(p.id))
    .map((payload) => ({ id: `rd-${payload.id}`, label: payload.label, payload, done: false }));
}
