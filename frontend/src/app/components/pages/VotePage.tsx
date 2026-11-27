import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getOpenBallot, castVote, getLiveTally, getMyVote } from "../../lib/botd/botdStore";
import type { Ballot } from "../../lib/botd/botdTypes";
import { cn } from "../ui/utils";

export function VotePage() {
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [voted, setVoted] = useState(false);

  const load = () => {
    const b = getOpenBallot();
    if (!b) { setBallot(null); return; }
    const tally = getLiveTally(b.id) ?? b;
    setBallot(tally);
    const mv = getMyVote(b.id);
    setMyVote(mv);
    setVoted(!!mv);
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);

  const vote = (candidateId: string) => {
    if (!ballot || voted) return;
    const updated = castVote(ballot.id, candidateId);
    if (updated) {
      setBallot(updated);
      setMyVote(candidateId);
      setVoted(true);
    }
  };

  if (!ballot) {
    return (
      <div className="mx-auto max-w-xl px-5 py-32 text-center">
        <p className="font-display text-3xl text-offwhite mb-3">No active vote</p>
        <p className="text-sm text-smoke">Check back soon — the next Bar of the Day ballot will open shortly.</p>
        <Link to="/" className="mt-6 inline-block font-mono-meta text-[11px] text-gold hover:underline">← Home</Link>
      </div>
    );
  }

  const total = ballot.candidates.reduce((s, c) => s + c.votes, 0);

  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <div className="mb-10 text-center">
        <p className="font-mono-meta text-[11px] uppercase tracking-[0.25em] text-gold mb-2">Bar of the Day</p>
        <h1 className="font-display text-4xl text-offwhite">Vote for Today's Bar</h1>
        <p className="mt-2 text-sm text-smoke">Choose the bar that hits hardest today.</p>
      </div>

      <div className="space-y-5">
        {ballot.candidates.map((c) => {
          const pct = total > 0 ? Math.round((c.votes / total) * 100) : 0;
          const isPick = myVote === c.id;
          return (
            <div key={c.id} className={cn(
              "rounded-2xl border p-6 transition-colors",
              isPick ? "border-gold/50 bg-gold/8" : "border-white/8 bg-card/60 backdrop-blur"
            )}>
              <blockquote className="font-display text-2xl italic leading-snug text-offwhite mb-3">
                "{c.quote}"
              </blockquote>
              <p className="font-mono-meta text-[11px] text-gold mb-1">{c.artist} — {c.songTitle}</p>
              {c.whyItHits && <p className="text-sm text-smoke mb-4">{c.whyItHits}</p>}

              {voted ? (
                <div>
                  <div className="flex justify-between font-mono-meta text-[10px] text-smoke mb-1.5">
                    <span className="flex items-center gap-1.5">
                      {isPick && <span className="text-gold">✓ Your pick</span>}
                      {!isPick && <span>{c.votes} vote{c.votes !== 1 ? "s" : ""}</span>}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                    <div
                      className={cn("h-full rounded-full transition-all", isPick ? "bg-gold" : "bg-white/20")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {isPick && <p className="mt-1 font-mono-meta text-[10px] text-gold/70">{c.votes} vote{c.votes !== 1 ? "s" : ""}</p>}
                </div>
              ) : (
                <button
                  onClick={() => vote(c.id)}
                  className="mt-2 w-full rounded-lg border border-gold/30 bg-gold/10 py-2.5 font-mono-meta text-[12px] uppercase tracking-wider text-gold hover:bg-gold/20 transition-colors"
                >
                  Vote for this bar
                </button>
              )}
            </div>
          );
        })}
      </div>

      {voted && (
        <p className="mt-6 text-center font-mono-meta text-[10px] text-smoke/60">
          {total} total vote{total !== 1 ? "s" : ""} · Results update every 10 seconds.
          Votes are one-per-browser; determined users can vote more than once.
        </p>
      )}
    </div>
  );
}
