// /song/:id/poetic-piction — resolves the canonical song once and hands it to the
// workspace. No second analysis is fetched or generated.
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { resolveSongAnalysis } from '../../lib/songResolver';
import { getSongDetailHref } from '../../lib/songLinks';
import { normalizeSongDetail } from '../../lib/normalizeSongDetail';
import { PoeticPictionWorkspace } from '../poetic-piction/PoeticPictionWorkspace';

export function PoeticPictionPage() {
  const { id = '' } = useParams();
  const resolved = useMemo(() => (id ? resolveSongAnalysis(id) : undefined), [id]);
  const song = useMemo(() => (resolved ? normalizeSongDetail(resolved) : null), [resolved]);

  if (!resolved || !song) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <p className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">Poetic Piction</p>
        <h1 className="mt-3 font-display text-2xl text-offwhite">Song not found</h1>
        <p className="mt-2 text-sm text-smoke">No canonical analysis matched <code>{id}</code>.</p>
        <Link to="/library" className="mt-6 inline-block font-mono-meta text-[11px] uppercase tracking-wider text-gold hover:underline">Return to Library</Link>
      </div>
    );
  }
  return <PoeticPictionWorkspace key={resolved.canonicalSlug || resolved.id} song={song} songHref={getSongDetailHref(resolved)} />;
}
