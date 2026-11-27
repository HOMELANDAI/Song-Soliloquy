import { useState } from "react";
import { CheckCircle2, XCircle, Loader2, Play } from "lucide-react";
import { parseAnalysisFile } from "../../lib/parseAnalysis";
import { EngineConnectionTest } from "./EngineConnectionTest";
import { PARSER_FIXTURES, type ParserFixture } from "../../lib/parserFixtures";
import { cn } from "../ui/utils";

interface TestResult {
  fixture: ParserFixture;
  lyricsLines: number;
  barCards: number;
  keyBars: number;
  hasHottestBar: boolean;
  parseStatus: string;
  rejectedCount: number;
  warnings: string[];
  pass: boolean;
  failReasons: string[];
  durationMs: number;
}

function evaluate(fixture: ParserFixture, r: Awaited<ReturnType<typeof parseAnalysisFile>>): { pass: boolean; failReasons: string[] } {
  const exp = fixture.expected;
  const actual = {
    lyricsLines:  r.lyricsLinesDetected,
    barCards:     r.barAnalysisCardsDetected,
    keyBars:      r.keyBarsDetected,
    hasHottestBar:r.hottestBarDetected,
    parseStatus:  r.song.parseStatus ?? "unknown",
  };
  const fails: string[] = [];

  if (actual.lyricsLines < exp.lyricsLinesAtLeast)
    fails.push(`lyricsLines: got ${actual.lyricsLines}, need ≥ ${exp.lyricsLinesAtLeast}`);
  if (actual.barCards < exp.barCardsAtLeast)
    fails.push(`barCards: got ${actual.barCards}, need ≥ ${exp.barCardsAtLeast}`);
  if (actual.keyBars < exp.keyBarsAtLeast)
    fails.push(`keyBars: got ${actual.keyBars}, need ≥ ${exp.keyBarsAtLeast}`);
  if (actual.hasHottestBar !== exp.hasHottestBar)
    fails.push(`hottestBar: got ${actual.hasHottestBar}, expected ${exp.hasHottestBar}`);
  if (actual.parseStatus !== exp.parseStatus)
    fails.push(`parseStatus: got "${actual.parseStatus}", expected "${exp.parseStatus}"`);
  if (exp.rejectsShouldBeZero && r.rejectedLyricCandidates.length > 0)
    fails.push(`rejected ${r.rejectedLyricCandidates.length} lyric lines — expected 0`);

  return { pass: fails.length === 0, failReasons: fails };
}

export function ParserTestBench() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setResults([]);
    const out: TestResult[] = [];

    for (const fixture of PARSER_FIXTURES) {
      const t0 = performance.now();
      const file = new File([fixture.content], fixture.filename, { type: "text/plain" });
      try {
        const r = await parseAnalysisFile(file);
        const { pass, failReasons } = evaluate(fixture, r);
        out.push({
          fixture, pass, failReasons,
          lyricsLines:   r.lyricsLinesDetected,
          barCards:      r.barAnalysisCardsDetected,
          keyBars:       r.keyBarsDetected,
          hasHottestBar: r.hottestBarDetected,
          parseStatus:   r.song.parseStatus ?? "unknown",
          rejectedCount: r.rejectedLyricCandidates.length,
          warnings:      r.song.parserWarnings ?? [],
          durationMs:    Math.round(performance.now() - t0),
        });
      } catch (e) {
        out.push({
          fixture, pass: false,
          failReasons: [`Parser threw: ${e instanceof Error ? e.message : String(e)}`],
          lyricsLines: 0, barCards: 0, keyBars: 0, hasHottestBar: false,
          parseStatus: "error", rejectedCount: 0, warnings: [],
          durationMs: Math.round(performance.now() - t0),
        });
      }
      setResults([...out]); // live update
    }

    setRunning(false);
  };

  const passed = results.filter((r) => r.pass).length;
  const total  = PARSER_FIXTURES.length;

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12">
      <EngineConnectionTest />
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-offwhite">Parser Test Bench</h1>
          <p className="mt-1 text-sm text-smoke">
            {results.length > 0
              ? `${passed} / ${total} fixtures passing`
              : `${total} fixtures ready`}
          </p>
        </div>
        <button
          onClick={run}
          disabled={running}
          className="flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-5 py-2.5 font-mono-meta text-[12px] uppercase tracking-wider text-gold hover:bg-gold/20 disabled:opacity-50"
        >
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {running ? "Running…" : "Run Parser Tests"}
        </button>
      </div>

      {results.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/8">
          <table className="w-full text-[12px]">
            <thead className="border-b border-white/8 bg-black/30">
              <tr>
                {["", "Fixture", "Lyrics", "Bars", "Key Bars", "Hottest", "Status", "Rejected", "ms", "Failures"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {results.map((r) => (
                <tr key={r.fixture.id} className={r.pass ? "" : "bg-blood/5"}>
                  <td className="px-3 py-2.5">
                    {r.pass
                      ? <CheckCircle2 className="size-4 text-emerald-400" />
                      : <XCircle className="size-4 text-[#e08585]" />}
                  </td>
                  <td className="px-3 py-2.5 text-offwhite max-w-[220px]">
                    <div className="truncate">{r.fixture.label}</div>
                    <div className="font-mono-meta text-[10px] text-smoke/60">{r.fixture.filename}</div>
                  </td>
                  <td className={cn("px-3 py-2.5 font-mono-meta", r.lyricsLines >= r.fixture.expected.lyricsLinesAtLeast ? "text-emerald-400" : "text-[#e08585]")}>
                    {r.lyricsLines} <span className="text-smoke/40">/ ≥{r.fixture.expected.lyricsLinesAtLeast}</span>
                  </td>
                  <td className={cn("px-3 py-2.5 font-mono-meta", r.barCards >= r.fixture.expected.barCardsAtLeast ? "text-emerald-400" : "text-[#e08585]")}>
                    {r.barCards} <span className="text-smoke/40">/ ≥{r.fixture.expected.barCardsAtLeast}</span>
                  </td>
                  <td className={cn("px-3 py-2.5 font-mono-meta", r.keyBars >= r.fixture.expected.keyBarsAtLeast ? "text-emerald-400" : "text-[#e08585]")}>
                    {r.keyBars} <span className="text-smoke/40">/ ≥{r.fixture.expected.keyBarsAtLeast}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    {r.hasHottestBar === r.fixture.expected.hasHottestBar
                      ? <span className="text-emerald-400">{r.hasHottestBar ? "✓" : "—"}</span>
                      : <span className="text-[#e08585]">{r.hasHottestBar ? "✓" : "—"}</span>}
                  </td>
                  <td className={cn("px-3 py-2.5 font-mono-meta text-[10px]", r.parseStatus === r.fixture.expected.parseStatus ? "text-parchment" : "text-[#e08585]")}>
                    {r.parseStatus}
                  </td>
                  <td className={cn("px-3 py-2.5 font-mono-meta", r.fixture.expected.rejectsShouldBeZero && r.rejectedCount > 0 ? "text-[#e08585]" : "text-smoke")}>
                    {r.rejectedCount}
                  </td>
                  <td className="px-3 py-2.5 font-mono-meta text-smoke/50">{r.durationMs}</td>
                  <td className="px-3 py-2.5 max-w-[260px]">
                    {r.failReasons.map((f, i) => (
                      <div key={i} className="text-[#e08585] text-[10px]">{f}</div>
                    ))}
                    {r.warnings.slice(0, 2).map((w, i) => (
                      <div key={i} className="text-gold/60 text-[10px] italic">{w.slice(0, 60)}…</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
