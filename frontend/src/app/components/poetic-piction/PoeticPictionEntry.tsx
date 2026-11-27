import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { StudyGallery } from './StudyGallery';

/** Creator-facing Song Detail entry point + study gallery. */
export function PoeticPictionEntry({ slug }: { slug: string }) {
  const base = `/song/${slug}/poetic-piction`;
  return (
    <section id="poetic-piction" className="scroll-mt-24">
      <Link to={base} className="group flex items-center justify-between gap-4 rounded-xl border border-gold/25 bg-[linear-gradient(110deg,rgba(201,164,76,0.10),transparent_60%)] px-5 py-4 transition-colors hover:border-gold/50">
        <div>
          <div className="font-mono-meta text-[10px] uppercase tracking-[0.24em] text-gold">Creator</div>
          <div className="font-display text-xl text-offwhite">Poetic Piction</div>
          <div className="text-sm text-smoke">See this analysis visually</div>
        </div>
        <ArrowUpRight className="size-5 text-gold transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
      <StudyGallery slug={slug} base={base} />
    </section>
  );
}
