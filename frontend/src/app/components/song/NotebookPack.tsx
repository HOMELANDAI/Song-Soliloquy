import { type ReactNode } from "react";
import { Copy, Download, FileText, HelpCircle } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { SectionHeading } from "../common/SectionHeading";
import { cn } from "../ui/utils";
import { ChevronDown } from "lucide-react";
import { copyText, downloadFile } from "../../lib/clipboard";
import { toSourcePack, toNotebookQuestions } from "../../lib/serialize";
import { useState } from "react";
import type { NotebookQuestion, SongAnalysis } from "../../data/types";

const CATEGORY_ORDER: NotebookQuestion["category"][] = [
  "Meaning",
  "Craft",
  "Culture",
  "Creator Use",
];

export function NotebookPack({ song }: { song: SongAnalysis }) {
  const p = song.notebook_pack;
  // Presence reflects the stored record (see normalizeSongDetail): render an
  // intentional empty state rather than a blank accordion when the NotebookLM
  // material was never generated.
  const present = (song as any).analysisPresence?.notebooklm_source_pack ?? true;
  if (!present) {
    return (
      <section id="notebook" className="scroll-mt-24">
        <SectionHeading
          eyebrow="Research pack"
          title="NotebookLM Source Pack"
          subtitle="A structured source document for deeper AI-assisted research and podcast-style discussion."
        />
        <Card className="mt-6 gap-0 border-white/8 bg-card/70 p-6 backdrop-blur">
          <p className="text-sm italic text-smoke/60">
            NotebookLM material has not been generated.
          </p>
        </Card>
      </section>
    );
  }
  const sections: { title: string; body: ReactNode }[] = [
    { title: "Character / Narrator Profile", body: <p className="text-sm text-smoke">{p.character_narrator_profile}</p> },
    {
      title: "Main Themes",
      body: (
        <ul className="flex flex-wrap gap-1.5">
          {song.metadata.main_themes.map((t, i) => (
            <li key={`mt-${i}`} className="rounded-full border border-gold/25 bg-gold/5 px-2.5 py-0.5 font-mono-meta text-[11px] text-parchment">
              {t}
            </li>
          ))}
        </ul>
      ),
    },
    {
      title: "Vocabulary / Glossary",
      body: (
        <dl className="space-y-2">
          {p.vocabulary_glossary.map((g, i) => (
            <div key={`gl-${i}-${g.term}`}>
              <dt className="font-mono-meta text-xs text-gold">{g.term}</dt>
              <dd className="text-sm text-smoke">{g.definition}</dd>
            </div>
          ))}
        </dl>
      ),
    },
    {
      title: "Cultural References",
      body: (
        <ul className="list-inside list-disc space-y-1 text-sm text-smoke">
          {p.cultural_references.map((r, i) => (
            <li key={`cr-${i}`}>{r}</li>
          ))}
        </ul>
      ),
    },
    {
      title: "Similar Songs / Comparison Points",
      body: (
        <ul className="list-inside list-disc space-y-1 text-sm text-smoke">
          {p.similar_songs_or_comparison_points.map((r, i) => (
            <li key={`ss-${i}`}>{r}</li>
          ))}
        </ul>
      ),
    },
    {
      title: "Podcast Discussion Prompts",
      body: (
        <ul className="list-inside list-decimal space-y-1 text-sm text-smoke">
          {p.podcast_discussion_prompts.map((r, i) => (
            <li key={`pdp-${i}`}>{r}</li>
          ))}
        </ul>
      ),
    },
  ];

  return (
    <section id="notebook" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Research pack"
        title="NotebookLM Source Pack"
        subtitle="A structured source document for deeper AI-assisted research and podcast-style discussion."
        right={
          <div className="hidden gap-2 md:flex">
            <Button size="sm" variant="outline" className="gap-2 border-gold/25 text-parchment hover:bg-gold/10" onClick={() => copyText(toSourcePack(song), "Source pack copied")}>
              <Copy className="size-4" /> Copy Pack
            </Button>
            <Button size="sm" className="gap-2" onClick={() => downloadFile(`${song.id}-source-pack.md`, toSourcePack(song))}>
              <Download className="size-4" /> Download Markdown
            </Button>
          </div>
        }
      />

      <Card className="mt-6 gap-0 border-white/8 bg-card/70 p-2 backdrop-blur">
        {sections.map((s, i) => (
          <Accordion key={s.title} title={s.title} defaultOpen={i === 0}>
            {s.body}
          </Accordion>
        ))}
      </Card>

      {/* Questions */}
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-2xl text-offwhite">
            <HelpCircle className="size-5 text-gold" /> NotebookLM Questions
          </h3>
          <Button
            size="sm"
            variant="ghost"
            className="gap-2 text-smoke"
            onClick={() => copyText(toNotebookQuestions(song), "Questions copied")}
          >
            <Copy className="size-4" /> Copy Questions
          </Button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {CATEGORY_ORDER.map((cat) => {
            const qs = p.questions.filter((q) => q.category === cat);
            if (!qs.length) return null;
            return (
              <Card key={cat} className="gap-0 border-white/8 bg-card/60 p-4 backdrop-blur">
                <p className="mb-3 font-mono-meta text-[11px] uppercase tracking-wider text-gold">
                  {cat}
                </p>
                <ul className="space-y-2.5">
                  {qs.map((q) => (
                    <li key={q.question} className="flex items-start justify-between gap-2 text-sm text-offwhite">
                      <span>{q.question}</span>
                      <button
                        onClick={() => copyText(q.question, "Question copied")}
                        className="mt-0.5 shrink-0 text-smoke hover:text-gold"
                      >
                        <Copy className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Accordion({
  title,
  children,
  defaultOpen,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-b border-white/5 last:border-0">
      <CollapsibleTrigger className="flex w-full items-center justify-between px-3 py-3.5 text-left">
        <span className="flex items-center gap-2 text-sm text-offwhite">
          <FileText className="size-4 text-gold/60" /> {title}
        </span>
        <ChevronDown
          className={cn("size-4 text-smoke transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-3 pb-4 pt-1">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
