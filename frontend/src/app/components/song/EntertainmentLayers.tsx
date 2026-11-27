import { useState } from "react";
import { Copy, ChevronDown, ShieldCheck, AlertTriangle, HelpCircle, Lightbulb, Music2, TrendingUp, Mic2, BookOpen, RotateCcw, Users } from "lucide-react";
import { Card } from "../ui/card";
import { SectionHeading } from "../common/SectionHeading";
import { cn } from "../ui/utils";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import type {
  EntertainmentLayers as EL,
  VerificationStatus,
  ContextCard,
  ReferenceItem,
  RewindMoment,
} from "../../data/types";

// ── Verification badge ────────────────────────────────────────────────────────

const STATUS_STYLE: Record<VerificationStatus, string> = {
  verified:      "border-emerald-500/50 text-emerald-400 bg-emerald-500/10",
  likely:        "border-gold/40 text-gold bg-gold/10",
  interpretive:  "border-parchment/40 text-parchment bg-parchment/10",
  needs_review:  "border-smoke/40 text-smoke bg-smoke/10",
  unverified:    "border-blood/40 text-[#e08585] bg-blood/10",
};
const STATUS_ICON: Record<VerificationStatus, typeof ShieldCheck> = {
  verified:      ShieldCheck,
  likely:        ShieldCheck,
  interpretive:  HelpCircle,
  needs_review:  AlertTriangle,
  unverified:    AlertTriangle,
};

function VerBadge({ status }: { status: VerificationStatus }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-meta text-[9px] uppercase tracking-wider", STATUS_STYLE[status])}>
      <Icon className="size-2.5" />
      {status.replace("_", " ")}
    </span>
  );
}

// ── Collapsible sub-section ───────────────────────────────────────────────────

function SubSection({
  icon: Icon,
  title,
  children,
  defaultOpen = false,
}: {
  icon: typeof Music2;
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-white/8 bg-card/50 overflow-hidden">
      <button
        className="flex w-full items-center justify-between px-5 py-4 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-3">
          <Icon className="size-4 text-gold/70" />
          <span className="font-display text-lg text-offwhite">{title}</span>
        </div>
        <ChevronDown className={cn("size-4 text-smoke transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="border-t border-white/8 px-5 pb-5 pt-4">{children}</div>}
    </div>
  );
}

// ── Context Cards ─────────────────────────────────────────────────────────────

function ContextCardItem({ card }: { card: ContextCard }) {
  return (
    <div className="rounded-lg border border-white/8 bg-black/30 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{card.category}</p>
          <h4 className="mt-1 font-display text-lg text-offwhite">{card.title}</h4>
        </div>
        <VerBadge status={card.verification_status} />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-parchment">{card.summary}</p>
      {card.why_it_matters && (
        <div className="mt-3 border-t border-white/8 pt-3">
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Why It Matters</p>
          <p className="mt-1 text-sm text-smoke">{card.why_it_matters}</p>
        </div>
      )}
      {card.viewer_value && (
        <p className="mt-2 text-xs text-smoke/70 italic">{card.viewer_value}</p>
      )}
    </div>
  );
}

// ── Reference Ledger ──────────────────────────────────────────────────────────

function RefItem({ item }: { item: ReferenceItem }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-3 py-3 border-b border-white/5 last:border-0">
      <VerBadge status={item.verification_status} />
      <div>
        <p className="text-sm font-medium text-offwhite">{item.label}</p>
        <p className="mt-0.5 text-xs text-smoke">{item.explanation}</p>
        {item.related_bar_quote && (
          <blockquote className="mt-1.5 border-l-2 border-gold/40 pl-2.5 font-display text-xs italic text-parchment">
            "{item.related_bar_quote}"
          </blockquote>
        )}
        {item.source_label && (
          <p className="mt-1 font-mono-meta text-[10px] text-smoke/60">Source: {item.source_label}</p>
        )}
      </div>
    </div>
  );
}

// ── Rewind Moments ────────────────────────────────────────────────────────────

function RewindItem({ moment, i }: { moment: RewindMoment; i: number }) {
  return (
    <div className="rounded-lg border border-gold/15 bg-gold/5 p-4">
      <div className="flex items-start gap-3">
        <span className="font-display text-3xl leading-none text-gold/30">{String(i + 1).padStart(2, "0")}</span>
        <div className="flex-1">
          <blockquote className="font-display text-base italic text-offwhite">"{moment.bar_quote}"</blockquote>
          <p className="mt-2 text-sm text-smoke">{moment.reason}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Use:</span>
            <span className="font-mono-meta text-[10px] text-parchment">{moment.video_use}</span>
            <button
              className="ml-auto text-smoke hover:text-gold"
              onClick={() => copyText(moment.bar_quote, "Rewind moment copied")}
            >
              <Copy className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Viewer Engagement ─────────────────────────────────────────────────────────

function EngagementPanel({ ve }: { ve: NonNullable<EL["viewer_engagement"]> }) {
  const items = [
    { label: "Comment Prompt", value: ve.comment_prompt },
    { label: "Poll Question", value: ve.poll_question },
    { label: "Quiz Question", value: ve.quiz_question },
    { label: "Quiz Answer", value: ve.quiz_answer },
    { label: "Community Post", value: ve.community_post_prompt },
  ].filter((x) => x.value);

  return (
    <div className="space-y-3">
      {items.map(({ label, value }) => (
        <div key={label} className="rounded-lg border border-white/8 bg-black/30 p-4">
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{label}</p>
          <p className="mt-1.5 text-sm text-offwhite">{value}</p>
          <button
            className="mt-2 flex items-center gap-1.5 font-mono-meta text-[10px] text-smoke hover:text-parchment"
            onClick={() => copyText(value, `${label} copied`)}
          >
            <Copy className="size-3" /> Copy
          </button>
        </div>
      ))}
      {ve.poll_options.length > 0 && (
        <div className="rounded-lg border border-white/8 bg-black/30 p-4">
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">Poll Options</p>
          <ul className="space-y-1.5">
            {ve.poll_options.map((opt, i) => (
              <li key={i} className="text-sm text-parchment">
                <span className="font-mono-meta text-[10px] text-gold mr-2">{String.fromCharCode(65 + i)}.</span>
                {opt}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function EntertainmentLayersSection({ layers }: { layers: EL }) {
  const {
    context_cards,
    what_you_might_have_missed,
    production_lens,
    emotional_arc,
    performance_notes,
    reference_ledger,
    rewind_moments,
    first_listen_vs_deep_listen,
    artist_continuity,
    viewer_engagement,
  } = layers;

  const hasContent =
    context_cards?.length > 0 ||
    what_you_might_have_missed?.length > 0 ||
    reference_ledger?.length > 0 ||
    rewind_moments?.length > 0 ||
    production_lens ||
    emotional_arc ||
    performance_notes ||
    first_listen_vs_deep_listen ||
    artist_continuity ||
    viewer_engagement;

  if (!hasContent) return null;

  return (
    <section id="layers" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Viewer-value enrichment"
        title="Entertainment Layers"
        subtitle="Context cards, production notes, rewind moments, and audience engagement tools — only included when they change how you hear the song."
      />

      <div className="mt-6 space-y-4">
        {/* 1. Reference Ledger */}
        {reference_ledger?.length > 0 && (
          <SubSection icon={ShieldCheck} title="Reference Ledger" defaultOpen>
            <div className="text-xs text-smoke/70 mb-3 font-mono-meta">
              Only items marked <span className="text-emerald-400">verified</span> or <span className="text-parchment">interpretive</span> are displayed publicly.
            </div>
            {reference_ledger.filter((r) => r.verification_status !== "unverified").map((item) => (
              <RefItem key={item.ref_id} item={item} />
            ))}
          </SubSection>
        )}

        {/* 2. What You Might Have Missed */}
        {what_you_might_have_missed?.length > 0 && (
          <SubSection icon={Lightbulb} title="What You Might Have Missed" defaultOpen>
            <ul className="space-y-3">
              {what_you_might_have_missed.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-parchment leading-relaxed">
                  <span className="mt-1 shrink-0 size-1.5 rounded-full bg-gold" />
                  {item}
                </li>
              ))}
            </ul>
          </SubSection>
        )}

        {/* 3. Context Cards */}
        {context_cards?.filter((c) => c.public_display).length > 0 && (
          <SubSection icon={BookOpen} title="Did You Know · Context Cards">
            <div className="space-y-4">
              {context_cards.filter((c) => c.public_display).map((card) => (
                <ContextCardItem key={card.card_id} card={card} />
              ))}
            </div>
          </SubSection>
        )}

        {/* 4. Production Lens */}
        {production_lens && (
          <SubSection icon={Music2} title="Production Lens">
            <div className="mb-3 flex items-center gap-2">
              <VerBadge status={production_lens.confidence} />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["Beat Mood", production_lens.beat_mood],
                ["Tempo Feel", production_lens.tempo_feel],
                ["Sonic Space", production_lens.sonic_space],
                ["Drum Texture", production_lens.drum_texture],
                ["Sample / Loop", production_lens.sample_or_loop_notes],
                ["Producer Notes", production_lens.producer_notes],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-white/8 bg-black/30 p-3">
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{k}</p>
                  <p className="mt-1 text-sm text-smoke">{v}</p>
                </div>
              ))}
            </div>
            {production_lens.how_production_supports_lyrics && (
              <div className="mt-4 rounded-lg border border-gold/20 bg-gold/5 p-4">
                <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-1.5">How Production Supports the Lyrics</p>
                <p className="text-sm text-parchment">{production_lens.how_production_supports_lyrics}</p>
              </div>
            )}
          </SubSection>
        )}

        {/* 5. Rewind Moments */}
        {rewind_moments?.length > 0 && (
          <SubSection icon={RotateCcw} title="Listener Rewind Moments">
            <div className="space-y-4">
              {rewind_moments.map((m, i) => (
                <RewindItem key={i} moment={m} i={i} />
              ))}
            </div>
          </SubSection>
        )}

        {/* 6. Performance Notes */}
        {performance_notes && (
          <SubSection icon={Mic2} title="Performance & Delivery Notes">
            <div className="space-y-4">
              {[
                ["Delivery Style", performance_notes.delivery_style],
                ["Cadence", performance_notes.cadence_summary],
                ["Pocket", performance_notes.pocket],
                ["Performance Impact", performance_notes.performance_impact],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k}>
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{k}</p>
                  <p className="mt-0.5 text-sm text-smoke">{v}</p>
                </div>
              ))}
              {performance_notes.emphasis_points?.length > 0 && (
                <div>
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">Emphasis Points</p>
                  <ul className="space-y-1.5">
                    {performance_notes.emphasis_points.map((p, i) => (
                      <li key={i} className="flex gap-2 text-sm text-parchment">
                        <span className="text-gold/40">→</span>{p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </SubSection>
        )}

        {/* 7. Emotional Arc */}
        {emotional_arc && (
          <SubSection icon={TrendingUp} title="Emotional Arc · Scene Map">
            <div className="mb-4 grid grid-cols-3 gap-3">
              {[
                { label: "Opening", value: emotional_arc.opening_state },
                { label: "Middle Shift", value: emotional_arc.middle_shift },
                { label: "Closing", value: emotional_arc.closing_state },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg border border-white/8 bg-black/30 p-3">
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{label}</p>
                  <p className="mt-1 text-sm text-smoke">{value}</p>
                </div>
              ))}
            </div>
            {emotional_arc.arc_summary && (
              <p className="text-sm leading-relaxed text-parchment">{emotional_arc.arc_summary}</p>
            )}
            {emotional_arc.emotional_turning_points?.length > 0 && (
              <div className="mt-3">
                <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">Turning Points</p>
                <ul className="space-y-1.5">
                  {emotional_arc.emotional_turning_points.map((pt, i) => (
                    <li key={i} className="flex gap-2 text-sm text-parchment">
                      <span className="text-gold/40 font-display">{i + 1}.</span>{pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SubSection>
        )}

        {/* 8. First Listen vs Deep Listen */}
        {first_listen_vs_deep_listen && (
          <SubSection icon={BookOpen} title="First Listen vs Deep Listen">
            <div className="grid gap-4 md:grid-cols-2">
              {[
                { label: "First Listen", value: first_listen_vs_deep_listen.first_listen_impression },
                { label: "Deep Listen", value: first_listen_vs_deep_listen.deep_listen_reveal },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg border border-white/8 bg-black/30 p-4">
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{label}</p>
                  <p className="mt-1 text-sm text-smoke">{value}</p>
                </div>
              ))}
            </div>
            {first_listen_vs_deep_listen.changed_interpretation && (
              <div className="mt-3 rounded-lg border border-gold/20 bg-gold/5 p-4">
                <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-1">Changed Interpretation</p>
                <p className="text-sm text-parchment">{first_listen_vs_deep_listen.changed_interpretation}</p>
              </div>
            )}
          </SubSection>
        )}

        {/* 9. Artist Continuity */}
        {artist_continuity && (
          <SubSection icon={BookOpen} title="Artist Continuity · Catalog Callback">
            <div className="space-y-3">
              {artist_continuity.persona_or_worldview_notes && (
                <p className="text-sm text-parchment">{artist_continuity.persona_or_worldview_notes}</p>
              )}
              {artist_continuity.recurring_artist_themes?.length > 0 && (
                <div>
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-2">Recurring Themes</p>
                  <div className="flex flex-wrap gap-2">
                    {artist_continuity.recurring_artist_themes.map((t) => (
                      <span key={t} className="rounded-full border border-gold/25 bg-gold/5 px-2.5 py-0.5 font-mono-meta text-[11px] text-parchment">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {artist_continuity.catalog_position_note && (
                <p className="text-sm text-smoke italic">{artist_continuity.catalog_position_note}</p>
              )}
            </div>
          </SubSection>
        )}

        {/* 10. Viewer Engagement */}
        {viewer_engagement && (
          <SubSection icon={Users} title="Viewer Engagement Prompts">
            <EngagementPanel ve={viewer_engagement} />
          </SubSection>
        )}
      </div>
    </section>
  );
}
