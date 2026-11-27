import { Link, useNavigate } from "react-router";
import { ArrowUpRight, Info } from "lucide-react";
import { Close as PopoverClose } from "@radix-ui/react-popover";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { DEMO_PRIMARY_ID } from "../../data/demoAnalyses";
import { BotdTicker } from "../home/BotdTicker";
import { PageStreaks } from "../atmosphere/PageStreaks";
import { HeroLibraryCarousel } from "../home/HeroLibraryCarousel";
import { motion } from "motion/react";
import {
  Upload,
  Flame,
  ScrollText,
  Network,
  Youtube,
} from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Tag } from "../common/Tag";
import { SectionHeading } from "../common/SectionHeading";

const FEATURES = [
  {
    icon: ScrollText,
    title: "Decode Every Bar",
    body: "Literal meaning, deeper read, technical craft, emotional impact, and why the line matters — line by line.",
  },
  {
    icon: Flame,
    title: "Find the Hottest Line",
    body: "Automatically surface the bar with the strongest mix of wordplay, weight, quotability, and replay value.",
  },
  {
    icon: Youtube,
    title: "Build the Video",
    body: "Turn analysis into hooks, talking points, thumbnails, B-roll ideas, NotebookLM packs, and full creator workflows.",
  },
];

const AUDIENCE = [
  "Rap analysts",
  "YouTube reactors",
  "Hip-hop essayists",
  "Music journalists",
  "Fan communities",
  "NotebookLM users",
  "Playlist curators",
  "Lyric researchers",
];

export function Home() {
  const navigate = useNavigate();
  return (
    <>
    {/* Skin-colored light streaks falling the full viewport, behind all content */}
    <PageStreaks />
    {/* Bar of the Day scrolling ticker — only shows when a bar has been promoted */}
    <BotdTicker />
    <div className="mx-auto max-w-[1400px] px-5">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="grid items-center gap-12 py-16 md:grid-cols-[1.05fr_1fr] md:py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="mb-5">
            <span className="ss-tagline-fx font-mono-meta text-[13px] uppercase tracking-[0.25em] text-gold">
              <span className="ss-tagline-fx__flicker">A forensic lab for lyrics</span>
            </span>
          </div>
          <h1 className="font-display text-6xl leading-[0.95] text-offwhite md:text-8xl">
            Song
            <br />
            Soliloquy
          </h1>
          <p className="mt-6 font-display text-2xl italic text-gold">
            "Where bars become evidence."
          </p>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-smoke">
            Upload a lyric breakdown and turn it into an interactive archive of meaning, rhyme
            craft, cultural references, emotional weight, and creator-ready video ideas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="gap-2" onClick={() => navigate("/upload")}>
              <Upload className="size-4" />
              Upload Breakdown File
            </Button>
          </div>
        </motion.div>

        <HeroLibraryCarousel />
      </section>

      {/* ── What It Does ─────────────────────────────────────── */}
      <section className="py-16">
        <SectionHeading eyebrow="What it does" title="From raw breakdown to broadcast." />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <Card className="group h-full gap-0 border-white/8 bg-card/60 p-6 backdrop-blur transition-colors hover:border-gold/40">
                <div className="mb-4 flex size-11 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
                  <f.icon className="size-5" />
                </div>
                <h3 className="font-display text-xl text-offwhite">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-smoke">{f.body}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Built for creators ───────────────────────────────── */}
      <section className="py-12">
        <SectionHeading
          eyebrow="Built for"
          title="The people who rewind the line."
          subtitle="Scholarly but never boring, street-aware but never exploitative, cinematic but never gimmicky."
        />
        <div className="mt-8 flex flex-wrap gap-2.5">
          {AUDIENCE.map((a) => (
            <Tag key={a} variant="theme" className="px-4 py-1.5 text-xs">
              {a}
            </Tag>
          ))}
        </div>
      </section>

      {/* ── Demo preview ─────────────────────────────────────── */}
      <section className="py-16">
        <SectionHeading
          eyebrow="Analysis preview"
          title="Everything the engine finds, in one reader."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3 lg:grid-cols-4">
          {READER_SECTIONS.map((item, i) => (
            <Popover key={item.label}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="group flex items-center gap-3 rounded-xl border border-white/8 bg-card/60 p-4 text-left backdrop-blur transition-colors hover:border-gold/45 hover:bg-card/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold data-[state=open]:border-gold/60"
                >
                  <span className="font-mono-meta text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1 text-sm text-offwhite">{item.label}</span>
                  <Info className="size-3.5 text-smoke/60 transition-colors group-hover:text-gold" aria-hidden />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="dark w-80 border-gold/30 bg-card/95 p-5 text-offwhite backdrop-blur-xl">
                <div className="font-mono-meta text-[10px] uppercase tracking-[0.2em] text-gold">
                  {String(i + 1).padStart(2, "0")} · Reader section
                </div>
                <h4 className="mt-1.5 font-display text-xl text-offwhite">{item.label}</h4>
                <p className="mt-2 text-sm leading-relaxed text-smoke">{item.body}</p>
                <PopoverClose asChild>
                  <Link
                    to={item.to}
                    className="mt-4 inline-flex items-center gap-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-gold hover:underline"
                  >
                    See it in the demo <ArrowUpRight className="size-3.5" />
                  </Link>
                </PopoverClose>
              </PopoverContent>
            </Popover>
          ))}
        </div>
      </section>
    </div>
    </>
  );
}

const demo = (hash: string) => `/song/${DEMO_PRIMARY_ID}${hash}`;

/** Home "Analysis preview" tiles — each opens a short description and links to that section in the demo. */
const READER_SECTIONS: { label: string; body: string; to: string }[] = [
  { label: "Song Context", to: demo("#context"), body: "Who made the track, when, and under what circumstances: artist, producer, project, release date, and the backstory that shapes how the verse lands." },
  { label: "Bar Analysis", to: demo("#bars"), body: "A line-by-line breakdown of the lyrics. Each bar gets its meaning, wordplay, rhyme craft, and why it hits, tied to the exact words in the song." },
  { label: "Raw Notes", to: demo("#notes"), body: "The analyst's working notes, kept as written: first impressions, open questions, and observations that didn't fit a neat category." },
  { label: "Key Bars", to: demo("#key-bars"), body: "The handful of lines that carry the song, with why each one matters and the theme it anchors." },
  { label: "Hottest Bar", to: demo("#hottest"), body: "The single strongest line, scored and spotlighted, with its surface meaning, hidden meaning, technical craft, and why it wins." },
  { label: "NotebookLM Pack", to: demo("#notebook"), body: "A ready-to-paste research pack (summary, cultural references, and discussion prompts) for building a NotebookLM notebook or podcast on the song." },
  { label: "YouTube Angle", to: demo("#youtube"), body: "Video ideas built from the analysis: suggested titles, hooks, thumbnail concepts, and the moments most likely to make viewers rewind." },
  { label: "Connection Web", to: `/song/${DEMO_PRIMARY_ID}/connections`, body: "An interactive map of how the song links to other tracks, artists, references, and themes in the Library." },
];
