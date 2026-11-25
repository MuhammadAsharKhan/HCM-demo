// A tiny TrueType reader: only what a PDF needs to embed a font and to place
// glyphs — the character map, advance widths, the units per em and the vertical
// metrics. No outlines are read, because the PDF viewer rasterizes the embedded
// font file itself.
const tagAt = (bytes, offset) =>
  String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);

export const parseTtf = (input) => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (view.getUint32(0) !== 0x00010000) {
    throw new Error("Only TrueType fonts are supported");
  }

  const tables = {};
  const tableCount = view.getUint16(4);
  for (let index = 0; index < tableCount; index += 1) {
    const record = 12 + index * 16;
    tables[tagAt(bytes, record)] = {
      offset: view.getUint32(record + 8),
      length: view.getUint32(record + 12),
    };
  }

  if (!tables.cmap || !tables.head || !tables.hhea || !tables.hmtx) {
    throw new Error("The font is missing a table this reader needs");
  }

  const unitsPerEm = view.getUint16(tables.head.offset + 18);
  const bbox = [
    view.getInt16(tables.head.offset + 36),
    view.getInt16(tables.head.offset + 38),
    view.getInt16(tables.head.offset + 40),
    view.getInt16(tables.head.offset + 42),
  ];

  const ascent = view.getInt16(tables.hhea.offset + 4);
  const descent = view.getInt16(tables.hhea.offset + 6);
  const numberOfHMetrics = view.getUint16(tables.hhea.offset + 34);
  const numGlyphs = tables.maxp ? view.getUint16(tables.maxp.offset + 4) : 0;

  const advanceOf = (glyphId) => {
    const index = Math.min(glyphId, numberOfHMetrics - 1);
    return view.getUint16(tables.hmtx.offset + index * 4);
  };

  // The Unicode cmap is the one with platform 3 (Windows) and encoding 1 or 10,
  // falling back to platform 0 (Unicode).
  const cmapCount = view.getUint16(tables.cmap.offset + 2);
  let subtable = 0;
  for (let index = 0; index < cmapCount; index += 1) {
    const record = tables.cmap.offset + 4 + index * 8;
    const platform = view.getUint16(record);
    const encoding = view.getUint16(record + 2);
    const offset = tables.cmap.offset + view.getUint32(record + 4);
    if (platform === 3 && (encoding === 1 || encoding === 10)) subtable = offset;
    if (!subtable && platform === 0) subtable = offset;
  }
  if (!subtable) throw new Error("The font has no Unicode character map");

  const map = new Map();
  const format = view.getUint16(subtable);

  if (format === 4) {
    const segmentCount = view.getUint16(subtable + 6) / 2;
    const ends = subtable + 14;
    const starts = ends + segmentCount * 2 + 2;
    const deltas = starts + segmentCount * 2;
    const rangeOffsets = deltas + segmentCount * 2;

    for (let segment = 0; segment < segmentCount; segment += 1) {
      const end = view.getUint16(ends + segment * 2);
      const start = view.getUint16(starts + segment * 2);
      const delta = view.getInt16(deltas + segment * 2);
      const rangeOffset = view.getUint16(rangeOffsets + segment * 2);
      for (let code = start; code <= end && code !== 0xffff; code += 1) {
        let glyph = 0;
        if (rangeOffset === 0) {
          glyph = (code + delta) & 0xffff;
        } else {
          const address = rangeOffsets + segment * 2 + rangeOffset + (code - start) * 2;
          glyph = view.getUint16(address);
          if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
        }
        if (glyph) map.set(code, glyph);
      }
    }
  } else if (format === 12) {
    const groupCount = view.getUint32(subtable + 12);
    for (let group = 0; group < groupCount; group += 1) {
      const offset = subtable + 16 + group * 12;
      const start = view.getUint32(offset);
      const end = view.getUint32(offset + 4);
      const startGlyph = view.getUint32(offset + 8);
      for (let code = start; code <= end; code += 1) {
        map.set(code, startGlyph + (code - start));
      }
    }
  } else {
    throw new Error(`Unsupported cmap format ${format}`);
  }

  return {
    bytes,
    map,
    numGlyphs,
    unitsPerEm,
    ascent,
    descent,
    bbox,
    glyphFor: (codePoint) => map.get(codePoint) ?? 0,
    advanceOf,
    widthOf: (glyphId) => (advanceOf(glyphId) * 1000) / unitsPerEm,
  };
};
