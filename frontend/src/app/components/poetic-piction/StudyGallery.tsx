// Song Detail: list Poetic Piction studies for this song (creator-only).
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Copy, Pencil } from 'lucide-react';
import { getCanvas, getFormat } from '../../lib/poetic-piction/registry';
import { duplicateStudy } from '../../lib/poetic-piction/studyFactory';
import { studyStore } from '../../lib/poetic-piction/studyStore';
import type { PoeticPictionStudy } from '../../lib/poetic-piction/types';

export function StudyGallery({ slug, base }: { slug: string; base: string }) {
  const [studies, setStudies] = useState<PoeticPictionStudy[]>([]);
  const navigate = useNavigate();
  useEffect(() => { studyStore.list(slug).then(setStudies); }, [slug]);
  if (!studies.length) return null;

  const dup = async (s: PoeticPictionStudy) => {
    const copy = await studyStore.save(duplicateStudy(s));
    navigate(`${base}?study=${copy.id}`);
  };

  return (
    <div className="mt-6">
      <div className="mb-3 font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">Poetic Piction Studies</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {studies.map((s) => {
          const c = getCanvas(s.canvasId);
          return (
            <article key={s.id} className="rounded-xl border border-white/[0.08] bg-black/25 p-4">
              <div className="flex items-baseline justify-between font-mono-meta text-[10px] uppercase tracking-wider">
                <span className="text-gold">{s.episodeId} · {getFormat(s.formatId)?.name}</span>
                <span className="rounded border border-white/10 px-1.5 py-0.5 text-smoke">{s.state}</span>
              </div>
              <blockquote className="mt-2 line-clamp-2 border-l border-gold/40 pl-2.5 font-display text-sm text-offwhite">{s.exactExcerpt.join(' / ') || '—'}</blockquote>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-mono-meta text-[10px] uppercase text-smoke">{c.label} {c.ratio} · {s.treatmentId.replace('-', ' ')}</span>
                <span className="flex gap-1.5">
                  <Link to={`${base}?study=${s.id}`} className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2 py-1 font-mono-meta text-[10px] uppercase text-smoke hover:border-gold/40 hover:text-gold"><Pencil className="size-3" /> Edit</Link>
                  <button type="button" onClick={() => dup(s)} className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2 py-1 font-mono-meta text-[10px] uppercase text-smoke hover:border-gold/40 hover:text-gold"><Copy className="size-3" /> Duplicate</button>
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
