// Exact-anchor utility. No fuzzy matching for publication anchors.
// Canonical lyric lines may be stored as plain strings (song-soliloquy/v1.1 JSON)
// or as { text } objects (the stored-song read shape) — both are read verbatim.

function lineText(line: any): string | null {
  if (typeof line === 'string') return line;
  if (line && typeof line.text === 'string') return line.text;
  return null;
}

export function flattenLyricLines(song: any): string[] {
  return Array.isArray(song?.lyrics)
    ? song.lyrics.flatMap((section: any) =>
        Array.isArray(section?.lines)
          ? section.lines.map(lineText).filter((l: string | null): l is string => l !== null)
          : []
      )
    : [];
}

export function exactLineExists(song: any, line: string): boolean {
  return flattenLyricLines(song).includes(line);
}

export function exactPhraseExistsInLine(
  phrase: string,
  line: string
): boolean {
  return typeof phrase === 'string' &&
    typeof line === 'string' &&
    phrase.length > 0 &&
    line.includes(phrase);
}

export function validAnnotationAnchor(
  song: any,
  phrase: string,
  line: string
): boolean {
  return exactLineExists(song, line) &&
    exactPhraseExistsInLine(phrase, line);
}

/** Canonical lines with their section and global source-order index. */
export function indexedLyricLines(song: any): Array<{ section: string; line: string; lineIndex: number; sectionRef: unknown }> {
  const out: Array<{ section: string; line: string; lineIndex: number; sectionRef: unknown }> = [];
  if (!Array.isArray(song?.lyrics)) return out;
  for (const section of song.lyrics) {
    const name = typeof section?.section === 'string' ? section.section : '';
    for (const raw of Array.isArray(section?.lines) ? section.lines : []) {
      const text = lineText(raw);
      if (text !== null) out.push({ section: name, line: text, lineIndex: out.length, sectionRef: section });
    }
  }
  return out;
}
