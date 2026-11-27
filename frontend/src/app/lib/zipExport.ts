/** Minimal uncompressed ZIP builder — no external dependencies. */

function u16(n: number): number[] { return [n & 0xff, (n >> 8) & 0xff]; }
function u32(n: number): number[] { return [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff]; }

function crc32(data: Uint8Array): number {
  // Build CRC table lazily
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  let crc = 0xffffffff;
  for (const b of data) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Build an uncompressed ZIP archive from an array of named text files.
 * Returns a Uint8Array suitable for download via a Blob.
 */
export function buildZip(files: { name: string; content: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const now = new Date();
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);

  const entries: { localHeader: number[]; data: Uint8Array; centralEntry: number[]; localOffset: number }[] = [];
  let localOffset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const data = enc.encode(file.content);
    const crc = crc32(data);

    const localHeader = [
      0x50, 0x4b, 0x03, 0x04,  // local file header sig
      ...u16(20),                // version needed
      ...u16(0),                 // flags
      ...u16(0),                 // compression: stored
      ...u16(dosTime),
      ...u16(dosDate),
      ...u32(crc),
      ...u32(data.length),       // compressed = uncompressed
      ...u32(data.length),
      ...u16(nameBytes.length),
      ...u16(0),                 // extra field length
      ...Array.from(nameBytes),
    ];

    const centralEntry = [
      0x50, 0x4b, 0x01, 0x02,  // central dir sig
      ...u16(20),                // version made by
      ...u16(20),                // version needed
      ...u16(0),
      ...u16(0),
      ...u16(dosTime),
      ...u16(dosDate),
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nameBytes.length),
      ...u16(0), ...u16(0),      // extra, comment
      ...u16(0), ...u16(0),      // disk, internal attrs
      ...u32(0),                 // external attrs
      ...u32(localOffset),
      ...Array.from(nameBytes),
    ];

    entries.push({ localHeader, data, centralEntry, localOffset });
    localOffset += localHeader.length + data.length;
  }

  const centralDir = entries.flatMap((e) => e.centralEntry);
  const cdSize = centralDir.length;
  const cdOffset = localOffset;

  const eocd = [
    0x50, 0x4b, 0x05, 0x06,
    ...u16(0), ...u16(0),
    ...u16(entries.length), ...u16(entries.length),
    ...u32(cdSize),
    ...u32(cdOffset),
    ...u16(0),
  ];

  const bytes: number[] = [
    ...entries.flatMap((e) => [...e.localHeader, ...Array.from(e.data)]),
    ...centralDir,
    ...eocd,
  ];
  return new Uint8Array(bytes);
}

/** Download a ZIP archive containing one `analysis.json` per song. */
export function downloadLibraryZip(songs: { id: string; title: string; artist: string; [k: string]: any }[]): void {
  const files = songs.map((song) => ({
    name: `${song.id || "song"}/analysis.json`,
    content: JSON.stringify(song, null, 2),
  }));
  files.push({
    name: "index.json",
    content: JSON.stringify(
      songs.map((s) => ({ id: s.id, title: s.title, artist: s.artist, canonicalSlug: (s as any).canonicalSlug })),
      null, 2
    ),
  });

  const zip = buildZip(files);
  const blob = new Blob([zip], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `song-soliloquy-library-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
