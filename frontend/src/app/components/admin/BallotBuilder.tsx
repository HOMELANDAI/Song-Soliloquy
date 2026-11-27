import { useState, useMemo } from "react";
import { Search, Plus, X, Sparkles, Play, Square, Trophy, AlertTriangle } from "lucide-react";
import { cn } from "../ui/utils";
import { getAllSongAnalyses } from "../../lib/songResolver";
import {
  createBallot, openBallot, closeBallot, promoteBallot,
  getBallots, getLiveTally, getRecentBotdSongIds, getBotdHistory,
} from "../../lib/botd/botdStore";
import type { BallotCandidate, Ballot } from "../../lib/botd/botdTypes";

// ── Candidate picker ─────────────────────────────────────────────────────────

function CandidatePicker({ onAdd }: { onAdd: (c: BallotCandidate) => void }) {
  const [q, setQ] = useState("");
  const songs = getAllSongAnalyses();
  const filtered = useMemo(() => {
    if (!q.trim()) return [];
    const l = q.toLowerCase();
    return songs.filter((s) =>
      (s.metadata?.song ?? "").toLowerCase().includes(l) ||
      (s.metadata?.artist ?? "").toLowerCase().includes(l)
    ).slice(0, 8);
  }, [q, songs]);

  const addBar = (song: (typeof songs)[0], bar: { bar: string; why_it_wins?: string; why_important?: string }) => {
    onAdd({
      id: `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      songId: song.id,
      quote: bar.bar,
      artist: song.metadata?.artist ?? "",
      songTitle: song.metadata?.song ?? "",
      whyItHits: bar.why_it_wins ?? bar.why_important ?? "",
    });
    setQ("");
  };

  return (
    <div className="rounded-xl border border-white/8 bg-black/30 p-4">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-smoke" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search songs to pick bars…"
          className="h-10 w-full rounded-md border border-white/10 bg-white/[0.03] pl-9 text-sm text-offwhite placeholder:text-smoke/50"
        />
      </div>
      {filtered.map((song) => (
        <div key={song.id} className="mb-3 rounded-md border border-white/8 bg-black/20 p-3">
          <p className="mb-2 font-display text-sm text-offwhite">{song.metadata?.song} — {song.metadata?.artist}</p>
          {song.hottest_bar?.bar && (
            <button
              onClick={() => addBar(song, { bar: song.hottest_bar!.bar, why_it_wins: song.hottest_bar!.why_it_wins })}
              className="mb-1.5 flex w-full items-start gap-2 rounded border border-gold/20 bg-gold/5 px-3 py-2 text-left text-xs hover:bg-gold/10"
            >
              <span className="mt-0.5 shrink-0 rounded bg-gold/20 px-1 py-0.5 font-mono-meta text-[9px] text-gold">HOT</span>
              <span className="text-parchment italic">"{song.hottest_bar.bar.slice(0, 80)}"</span>
              <Plus className="ml-auto size-3.5 shrink-0 text-gold" />
            </button>
          )}
          {song.key_bars?.slice(0, 3).map((kb) => (
            <button
              key={kb.id}
              onClick={() => addBar(song, { bar: kb.bar, why_important: kb.why_important })}
              className="mb-1 flex w-full items-start gap-2 rounded border border-white/8 px-3 py-1.5 text-left text-xs hover:border-white/20"
            >
              <span className="mt-0.5 shrink-0 rounded bg-white/8 px-1 py-0.5 font-mono-meta text-[9px] text-smoke">KEY</span>
              <span className="text-smoke italic">"{kb.bar.slice(0, 80)}"</span>
              <Plus className="ml-auto size-3.5 shrink-0 text-smoke" />
            </button>
          ))}
        </div>
      ))}
      {q && filtered.length === 0 && (
        <p className="text-center text-xs text-smoke/60 py-4">No songs match "{q}"</p>
      )}
    </div>
  );
}

// ── Main ballot builder ───────────────────────────────────────────────────────

export function BallotBuilder({ onRefresh }: { onRefresh: () => void }) {
  const [candidates, setCandidates] = useState<BallotCandidate[]>([]);
  const [activeBallot, setActiveBallot] = useState<Ballot | null>(null);
  const [error, setError] = useState("");
  const [winner, setWinner] = useState<string>("");

  const songs = getAllSongAnalyses();
  const recentIds = getRecentBotdSongIds(14);

  const suggest = () => {
    const top = songs
      .filter((s) => s.hottest_bar?.bar && !recentIds.has(s.id))
      .sort((a, b) => (b.hottest_bar?.score ?? 0) - (a.hottest_bar?.score ?? 0))
      .slice(0, 5);
    setCandidates(
      top.map((s) => ({
        id: `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        songId: s.id,
        quote: s.hottest_bar!.bar,
        artist: s.metadata?.artist ?? "",
        songTitle: s.metadata?.song ?? "",
        whyItHits: s.hottest_bar!.why_it_wins ?? "",
      }))
    );
  };

  const remove = (id: string) => setCandidates((p) => p.filter((c) => c.id !== id));

  const create = () => {
    if (candidates.length < 3) { setError("Add at least 3 candidates."); return; }
    if (candidates.length > 5) { setError("Maximum 5 candidates."); return; }
    const b = createBallot(candidates);
    setActiveBallot(b);
    setCandidates([]);
    setError("");
    onRefresh();
  };

  const doOpen = () => {
    if (!activeBallot) return;
    const ok = openBallot(activeBallot.id);
    if (!ok) { setError("Another ballot is already open."); return; }
    setActiveBallot({ ...activeBallot, status: "open" });
    onRefresh();
  };

  const doClose = () => {
    if (!activeBallot) return;
    const updated = closeBallot(activeBallot.id);
    if (updated) { setActiveBallot(updated); setWinner(updated.winnerId ?? ""); }
    onRefresh();
  };

  const doPromote = () => {
    if (!activeBallot) return;
    promoteBallot(activeBallot.id, winner || undefined);
    setActiveBallot(null);
    onRefresh();
  };

  const live = activeBallot?.status === "open" || activeBallot?.status === "closed"
    ? getLiveTally(activeBallot.id)
    : activeBallot;
  const totalVotes = live?.candidates.reduce((s, c) => s + c.votes, 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl text-offwhite">Bar of the Day — Ballot Builder</h3>
        {!activeBallot && (
          <button onClick={suggest} className="flex items-center gap-1.5 rounded border border-gold/30 bg-gold/10 px-3 py-1.5 font-mono-meta text-[11px] text-gold hover:bg-gold/20">
            <Sparkles className="size-3.5" /> Suggest for me
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-blood/30 bg-blood/10 px-3 py-2 text-sm text-[#e08585]">
          <AlertTriangle className="size-4 shrink-0" /> {error}
        </div>
      )}

      {/* Draft stage */}
      {!activeBallot && (
        <>
          <div className="space-y-2">
            {candidates.map((c, i) => (
              <div key={c.id} className="flex items-start gap-3 rounded-lg border border-white/8 bg-card/50 p-3">
                <span className="font-mono-meta text-[11px] text-gold/60 mt-0.5">{String(i+1).padStart(2,"0")}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-display text-sm text-offwhite italic">"{c.quote.slice(0,100)}"</p>
                  <p className="font-mono-meta text-[10px] text-smoke">{c.artist} — {c.songTitle}</p>
                </div>
                <button onClick={() => remove(c.id)} className="shrink-0 text-smoke hover:text-[#e08585]">
                  <X className="size-4" />
                </button>
              </div>
            ))}
            {candidates.length === 0 && (
              <p className="text-center text-sm text-smoke/50 py-4">No candidates yet — search or use "Suggest for me".</p>
            )}
          </div>
          <CandidatePicker onAdd={(c) => {
            if (candidates.length >= 5) { setError("Maximum 5 candidates."); return; }
            if (candidates.some((x) => x.quote === c.quote)) { setError("That bar is already in the ballot."); return; }
            setError(""); setCandidates((p) => [...p, c]);
          }} />
          {candidates.length >= 3 && (
            <button onClick={create} className="w-full rounded-lg border border-gold/30 bg-gold/15 py-2.5 font-mono-meta text-[12px] uppercase tracking-wider text-gold hover:bg-gold/25">
              Create Ballot Draft ({candidates.length} candidates)
            </button>
          )}
        </>
      )}

      {/* Active ballot controls */}
      {activeBallot && (
        <div className="rounded-xl border border-white/8 bg-card/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <span className={cn("rounded-full border px-2.5 py-0.5 font-mono-meta text-[10px] uppercase tracking-wider",
              activeBallot.status === "open"   ? "border-emerald-500/50 text-emerald-400 bg-emerald-500/10" :
              activeBallot.status === "closed" ? "border-gold/40 text-gold bg-gold/10" :
              activeBallot.status === "promoted" ? "border-parchment/40 text-parchment bg-parchment/10" :
              "border-smoke/40 text-smoke bg-smoke/10"
            )}>{activeBallot.status}</span>
            <div className="flex gap-2">
              {activeBallot.status === "draft"  && <button onClick={doOpen}    className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono-meta text-[11px] text-emerald-400 hover:bg-emerald-500/20"><Play className="size-3.5"/>Open Ballot</button>}
              {activeBallot.status === "open"   && <button onClick={doClose}   className="flex items-center gap-1.5 rounded border border-gold/30 bg-gold/10 px-3 py-1.5 font-mono-meta text-[11px] text-gold hover:bg-gold/20"><Square className="size-3.5"/>Close Ballot</button>}
              {activeBallot.status === "closed" && <button onClick={doPromote} className="flex items-center gap-1.5 rounded border border-parchment/40 bg-parchment/10 px-3 py-1.5 font-mono-meta text-[11px] text-parchment hover:bg-parchment/20"><Trophy className="size-3.5"/>Promote Winner</button>}
              {activeBallot.status === "promoted" && <button onClick={() => setActiveBallot(null)} className="font-mono-meta text-[11px] text-smoke hover:text-offwhite">New Ballot</button>}
            </div>
          </div>

          <div className="space-y-3">
            {(live?.candidates ?? activeBallot.candidates).map((c) => {
              const pct = totalVotes > 0 ? Math.round((c.votes / totalVotes) * 100) : 0;
              const isWinner = (live?.winnerId ?? activeBallot.winnerId) === c.id;
              return (
                <div key={c.id} className={cn("rounded-lg border p-3", isWinner ? "border-gold/40 bg-gold/5" : "border-white/8 bg-black/20")}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="font-display text-sm text-offwhite italic">"{c.quote.slice(0,80)}"</p>
                    {isWinner && <Trophy className="size-4 shrink-0 text-gold" />}
                  </div>
                  <p className="font-mono-meta text-[10px] text-smoke mb-2">{c.artist} — {c.songTitle}</p>
                  {(activeBallot.status === "open" || activeBallot.status === "closed") && (
                    <div>
                      <div className="flex justify-between font-mono-meta text-[10px] text-smoke mb-1">
                        <span>{c.votes} vote{c.votes !== 1 ? "s" : ""}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}
                  {activeBallot.status === "closed" && (
                    <label className="mt-2 flex items-center gap-2 font-mono-meta text-[10px] text-smoke cursor-pointer">
                      <input type="radio" name="winner-override" value={c.id} checked={winner === c.id}
                        onChange={() => setWinner(c.id)} className="accent-gold" />
                      Set as winner
                    </label>
                  )}
                </div>
              );
            })}
          </div>
          {totalVotes > 0 && (
            <p className="mt-3 font-mono-meta text-[10px] text-smoke/60 text-center">
              {totalVotes} total vote{totalVotes !== 1 ? "s" : ""} · Votes are one-per-browser; determined users can vote more than once.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
