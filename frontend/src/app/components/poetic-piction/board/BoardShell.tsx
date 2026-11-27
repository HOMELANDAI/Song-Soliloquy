// Shared board chrome: series identity top, source credit bottom.
import type { CSSProperties, ReactNode } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';
import { publicSeriesTitle, sourceCredit } from '../../../lib/poetic-piction/naming';
import { brandDisplay } from '../../../lib/poetic-piction/branding';
import type { PoeticPictionStudy } from '../../../lib/poetic-piction/types';

export const mono: CSSProperties = { fontFamily: 'var(--font-mono)', letterSpacing: '0.18em', textTransform: 'uppercase' };

export function BoardShell({
  study,
  children,
  showCredit = true,
  padding = 84,
  rightMeta,
}: {
  study: PoeticPictionStudy;
  children: ReactNode;
  showCredit?: boolean;
  padding?: number;
  rightMeta?: ReactNode;
}) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding, display: 'flex', flexDirection: 'column', background: PP.bg, color: PP.lyric, fontFamily: 'var(--font-sans)' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 70% at 15% 0%, rgba(233,184,93,0.06), transparent 60%), radial-gradient(90% 60% at 100% 100%, rgba(184,156,244,0.05), transparent 60%)', pointerEvents: 'none' }} />
      <header style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', ...mono, fontSize: 22, color: PP.secondary }}>
        <span><span style={{ color: PP.figurative }}>{study.episodeId}</span>&nbsp;&nbsp;{brandDisplay(publicSeriesTitle(study.formatId))}</span>
        {rightMeta}
      </header>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
      <DraftStamp study={study} />
      {showCredit && (
        <footer data-credit style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 18, ...mono, fontSize: 22, color: PP.secondary }}>
          <span style={{ height: 2, width: 48, background: PP.figurative }} />
          {sourceCredit(study.artist, study.song)}
        </footer>
      )}
    </div>
  );
}

/** Draft status travels with every frame: unaccepted study or unapproved candidates. */
export function draftStatus(study: PoeticPictionStudy): string | null {
  const drafts = (study.entendreCandidates ?? []).filter((c) => c.state === 'candidate' || c.state === 'unresolved').length;
  const parts: string[] = [];
  if (study.state !== 'accepted') parts.push(`Draft · study ${study.state}`);
  if (drafts) parts.push(`${drafts} unapproved candidate${drafts > 1 ? 's' : ''}`);
  return parts.length ? parts.join(' · ') : null;
}

function DraftStamp({ study }: { study: PoeticPictionStudy }) {
  const text = draftStatus(study);
  if (!text) return null;
  return (
    <div data-draft style={{ position: 'absolute', top: 24, right: 24, ...mono, letterSpacing: '0.14em', fontSize: 17, padding: '6px 12px', border: `2px dashed ${PP.figurative}`, borderRadius: 6, color: PP.figurative, background: `${PP.bg}cc`, zIndex: 2 }}>
      {text}
    </div>
  );
}

export function BoardEmpty({ children }: { children: ReactNode }) {
  return (
    <div style={{ border: `2px dashed ${PP.secondary}55`, borderRadius: 14, padding: '28px 32px', fontFamily: 'var(--font-mono)', fontSize: 24, color: PP.secondary, letterSpacing: '0.04em' }}>
      {children}
    </div>
  );
}

export function Chip({ children, color, solid }: { children: ReactNode; color: string; solid?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...mono, letterSpacing: '0.12em', fontSize: 20, fontWeight: 600, padding: '6px 14px', borderRadius: 6, border: `2px solid ${color}`, background: solid ? color : 'transparent', color: solid ? PP.bg : color }}>
      {children}
    </span>
  );
}

/** An image slot. Missing images show the prompt/label as a hatched placeholder. */
export function ImageSlot({ url, label, prompt, style }: { url?: string; label?: string; prompt?: string; style?: CSSProperties }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 10, background: '#13212a', border: `1px solid ${PP.secondary}33`, ...style }}>
      {url ? (
        <img src={url} alt={label || prompt || 'Visual interpretation'} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(0.85) contrast(1.05)' }} />
      ) : (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', backgroundImage: `repeating-linear-gradient(135deg, transparent 0 14px, ${PP.secondary}14 14px 15px)`, ...mono, fontSize: 18, color: PP.secondary }}>
          {prompt || 'No image attached'}
        </div>
      )}
    </div>
  );
}

/** Picture-first lead frame for non-Guess formats: visuals + editorial question, no lyric. */
export function PictureLead({ study, question }: { study: PoeticPictionStudy; question: string }) {
  const imgs = study.imageModules.filter((m) => m.state !== 'rejected');
  return (
    <BoardShell study={study} showCredit={false}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 40, paddingBlock: 48 }}>
        {imgs.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: imgs.length > 1 ? '1fr 1fr' : '1fr', gap: 24, flex: 1, minHeight: 0 }}>
            {imgs.slice(0, 2).map((m) => <ImageSlot key={m.id} url={m.imageUrl} label={m.label} prompt={m.imagePrompt} style={{ height: '100%' }} />)}
          </div>
        ) : (
          <BoardEmpty>No image modules attached yet.</BoardEmpty>
        )}
        <p style={{ margin: 0, fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: 52, color: PP.lyric }}>{question}</p>
      </div>
    </BoardShell>
  );
}
