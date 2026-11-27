/** The Hall of Bars — score chambers. 96 is recognition only; permanent induction begins at 97. */
export const INDUCTION_MINIMUM = 97;
export const RECOGNITION_SCORE = 96;
export const RUBRIC_VERSION = "hall-rubric/1.0";

export type ChamberScore = 96 | 97 | 98 | 99 | 100;

export interface Chamber {
  score: ChamberScore;
  slug: string;
  name: string;
  recognition: string;
  description: string;
  calibration: { title: string; body: string };
  /** Permanent collection chamber (97+) vs recognition (96). */
  permanent: boolean;
}

export const CHAMBERS: Chamber[] = [
  {
    score: 96,
    slug: "the-threshold",
    name: "The Threshold",
    recognition: "Exceptional distinction",
    description: "Writing recognized for exceptional qualities. The Threshold honors the work at the door of the permanent collection; recognition here is not permanent induction.",
    calibration: { title: "Exceptional", body: "Outstanding writing with exceptional qualities and identifiable room for improvement." },
    permanent: false,
  },
  {
    score: 97,
    slug: "hall-of-distinction",
    name: "Hall of Distinction",
    recognition: "Permanent enshrinement",
    description: "The first chamber of the permanent collection. Exceptional writing that satisfies the admission standard following curatorial review.",
    calibration: { title: "Distinction", body: "Exceptional writing that satisfies the permanent collection's admission standard following review." },
    permanent: true,
  },
  {
    score: 98,
    slug: "the-inner-sanctum",
    name: "The Inner Sanctum",
    recognition: "Rare lyrical achievement",
    description: "An uncommon convergence of originality, craftsmanship, depth and impact.",
    calibration: { title: "Rare Achievement", body: "An uncommon convergence of originality, craftsmanship, depth and impact." },
    permanent: true,
  },
  {
    score: 99,
    slug: "the-pinnacle",
    name: "The Pinnacle",
    recognition: "Extraordinary achievement",
    description: "Near-flawless writing that withstands heightened comparative and editorial scrutiny, including an independent review.",
    calibration: { title: "Extraordinary", body: "Near-flawless writing that withstands heightened comparative and editorial scrutiny." },
    permanent: true,
  },
  {
    score: 100,
    slug: "the-monument",
    name: "The Monument",
    recognition: "Maximum distinction",
    description: "A defensible maximum across every established scoring dimension, confirmed by independent review and documented comparative justification.",
    calibration: { title: "The Maximum Standard", body: "A defensible maximum across all established scoring dimensions." },
    permanent: true,
  },
];

export const chamberFor = (score: number | null | undefined): Chamber | undefined =>
  typeof score === "number" ? CHAMBERS.find((c) => c.score === Math.floor(score)) : undefined;

export const chamberBySlugOrScore = (key: string): Chamber | undefined =>
  CHAMBERS.find((c) => c.slug === key || String(c.score) === key);

/** Proposed 100-point rubric (editorial evaluation, not a universal measurement). */
export const RUBRIC: { criterion: string; max: number; detail: string }[] = [
  { criterion: "Wordplay and layered meaning", max: 20, detail: "Double meanings, puns, misdirection and how many readings the line supports without strain." },
  { criterion: "Originality and creative economy", max: 20, detail: "Fresh images and ideas, said with nothing wasted." },
  { criterion: "Technical construction", max: 15, detail: "Rhyme density, internal and multisyllabic patterns, rhythm and structure." },
  { criterion: "Emotional and philosophical force", max: 15, detail: "The weight of the feeling or idea, and how precisely it lands." },
  { criterion: "Quotability", max: 10, detail: "How naturally the line travels beyond the song." },
  { criterion: "Delivery potential", max: 10, detail: "How the writing is built to be performed: cadence, emphasis, pocket." },
  { criterion: "Representation of the song", max: 10, detail: "How fully the line carries the song's themes and voice." },
];
