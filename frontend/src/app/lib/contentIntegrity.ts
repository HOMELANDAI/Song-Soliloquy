/**
 * Content Integrity utilities for Song Soliloquy.
 * Guards against demo-content fallback leaking into uploaded song records.
 */
import type { LyricSection, BarAnalysis } from "../data/types";
import type { StoredSong } from "./songTypes";
import { DEMO_ANALYSES } from "../data/demoAnalyses";

// ── Hashing ───────────────────────────────────────────────────────────────────
// FNV-1a 32-bit — synchronous, no Web Crypto needed, good for content comparison.

export function hashText(input: string): string {
  if (!input) return "00000000";
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function hashLyrics(lyrics: LyricSection[]): string {
  if (!lyrics?.length) return hashText("empty");
  const text = lyrics
    .flatMap((sec) => [sec.section, ...sec.lines.map((l) => l.text)])
    .join("\n");
  return hashText(text);
}

export function hashBarAnalysis(bars: BarAnalysis[]): string {
  if (!bars?.length) return hashText("empty");
  const text = bars.map((b) => `${b.bar}||${b.breakdown}`).join("\n");
  return hashText(text);
}

export function hashSongContent(song: StoredSong): string {
  const lh = hashLyrics(song.lyrics ?? []);
  const bh = hashBarAnalysis(song.bar_analysis ?? []);
  const mh = hashText(`${song.metadata?.artist}::${song.metadata?.song}`);
  return hashText(`${lh}:${bh}:${mh}`);
}

// ── Known demo hashes ─────────────────────────────────────────────────────────

const DEMO_LYRICS_HASHES = new Set(
  DEMO_ANALYSES.map((a) => hashLyrics(a.lyrics))
);
const DEMO_BAR_HASHES = new Set(
  DEMO_ANALYSES.map((a) => hashBarAnalysis(a.bar_analysis))
);

/** True if this song's content matches any demo song's content. */
export function detectDemoFallbackLeak(song: StoredSong): boolean {
  if (song.isDemo) return false;
  const lh = hashLyrics(song.lyrics ?? []);
  const bh = hashBarAnalysis(song.bar_analysis ?? []);
  return DEMO_LYRICS_HASHES.has(lh) || DEMO_BAR_HASHES.has(bh);
}

// ── Validation ────────────────────────────────────────────────────────────────

export function validateUploadedSongContent(song: StoredSong): string[] {
  const warnings: string[] = [];
  if (song.isDemo) return warnings;

  if (!song.lyrics?.length) {
    warnings.push("No lyrics extracted — lyrics section may be missing or unparsed.");
  }
  if (!song.bar_analysis?.length) {
    warnings.push("No bar analysis extracted — BAR:/BREAKDOWN: blocks may be missing.");
  }
  if (!song.hottest_bar?.bar) {
    warnings.push("No hottest bar detected.");
  }
  if (detectDemoFallbackLeak(song)) {
    warnings.push(
      "⚠ Content integrity: lyrics or bar analysis matches a demo record. " +
      "Upload may have fallen back to placeholder content. Re-upload or check rawMarkdown."
    );
  }
  return warnings;
}

/** Cross-song duplicate content detection. */
export function buildContentWarnings(song: StoredSong, allSongs: StoredSong[]): string[] {
  if (song.isDemo) return [];
  const warnings: string[] = [];
  const lh = hashLyrics(song.lyrics ?? []);
  const bh = hashBarAnalysis(song.bar_analysis ?? []);

  for (const other of allSongs) {
    if (other.id === song.id || other.isDemo) continue;
    const otherLh = hashLyrics(other.lyrics ?? []);
    const otherBh = hashBarAnalysis(other.bar_analysis ?? []);
    if (lh === otherLh && bh === otherBh && lh !== hashText("empty")) {
      warnings.push(
        `Possible content fallback or duplicate parse detected: ` +
        `"${song.title}" and "${other.title}" share identical lyrics and bar analysis hashes.`
      );
      break;
    }
  }
  return warnings;
}
