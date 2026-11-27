// Poetic Piction gallery registry. Presentation data stays separate from the
// canonical song-analysis JSON and from authoring studies.
import cueMap from "./midsommar.cue-map.json";
import midsommarArt from "../../../assets/poetic-piction/midsommar-art-reference.jpg";
import desolateOne from "../../../assets/poetic-piction/boards/ransom-the-desolate-one.webp";
import neoFreestyle from "../../../assets/poetic-piction/boards/ransom-neo-freestyle.webp";
import lateNights from "../../../assets/poetic-piction/boards/ransom-late-nights-early-mornings.webp";
import bomaye from "../../../assets/poetic-piction/boards/ransom-bomaye.webp";
import type { ArtZone, ArtworkRecord, PresentationCue, PresentationRecord } from "../../lib/poetic-piction/presentation/types";

/**
 * PP / 001 — the approved Midsommar reference fixture. Lyric text, cues and zones
 * come verbatim from poetic-piction-midsommar-cue-map.json (authoritative for this
 * fixture only); metadata from the approved demo's DATA.metadata record.
 */
export const MIDSOMMAR: PresentationRecord = {
  id: "pp-001-midsommar",
  number: "001",
  format: "Verse Atlas",
  status: "published",
  mode: "mapped",
  metadata: {
    artist: cueMap.artist,
    song: cueMap.song,
    producer: "Nicholas Craven",
    project: "Deleted Scenes",
    releaseDate: "2020-11-13",
  },
  art: { src: midsommarArt, width: 1536, height: 1024, alt: "Poetic Piction Midsommar conceptual artwork" },
  lines: cueMap.lyrics,
  cues: cueMap.cues as PresentationCue[],
  zones: cueMap.artZones as Record<string, ArtZone>,
  timing: { mode: "illustrative", cueMs: 2500 },
  source: {
    kind: "reference-fixture",
    note: "Approved Midsommar reference fixture; lyric text is authoritative for this fixture only.",
  },
};

/**
 * Gallery artwork. Lyrics are NOT stored here: each artwork resolves its own
 * canonical Library song (explicit link → saved link → unique exact
 * artist+title match) and plays that song's approved source lyrics.
 */
export const POETIC_PICTION_ARTWORKS: ArtworkRecord[] = [
  {
    id: "ransom-the-desolate-one",
    number: "002",
    format: "Verse Atlas",
    metadata: { artist: "Ransom", song: "The Desolate One" },
    art: { src: desolateOne, width: 1122, height: 1402, alt: "Verse Atlas artwork for The Desolate One by Ransom" },
  },
  {
    id: "ransom-neo-freestyle",
    number: "003",
    format: "Verse Atlas",
    metadata: { artist: "Ransom", song: "Neo (Freestyle)" },
    art: { src: neoFreestyle, width: 1122, height: 1402, alt: "Verse Atlas artwork for Neo (Freestyle) by Ransom" },
  },
  {
    id: "ransom-late-nights-early-mornings",
    number: "004",
    format: "Bar Anatomy",
    metadata: { artist: "Ransom", song: "Late Nights Early Mornings" },
    art: { src: lateNights, width: 1122, height: 1402, alt: "Bar Anatomy artwork for Late Nights Early Mornings by Ransom" },
  },
  {
    id: "ransom-bomaye",
    number: "005",
    format: "Verse Atlas",
    metadata: { artist: "Ransom", song: "Bomaye" },
    identityAliases: [
      { artist: "Ransom & Conductor Williams", song: "Bomaye", note: "Full credit printed in the artwork header (\u201cRansom & Conductor Williams\u201d)." },
    ],
    art: { src: bomaye, width: 1536, height: 1024, alt: "Verse Atlas artwork for Bomaye by Ransom & Conductor Williams" },
  },
];
