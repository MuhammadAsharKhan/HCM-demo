// A very small PDF writer, enough for the demo's payslips. Two fonts are
// supported: the built-in Helvetica for English documents, and an embedded
// Amiri (SIL Open Font License, see client/src/demo/assets/Amiri-OFL.txt) for
// Arabic ones. Arabic is shaped and reordered with bidi-shaper and drawn glyph
// by glyph, left to right, which is how a PDF viewer expects text.
//
// Text is emitted in logical order even though it is positioned visually, so a
// viewer that extracts text gives back the sentence in reading order rather
// than its mirror image.
import { analyze } from "bidi-shaper";
import { parseTtf } from "./ttf.js";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;

// Helvetica advance widths (1/1000 em) for the printable ASCII range, used only
// to align text. The viewer uses the real metrics from the standard font.
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const latinWidth = (text, size) => {
  let total = 0;
  for (const character of String(text)) {
    const code = character.codePointAt(0);
    total += code >= 32 && code <= 126 ? HELVETICA[code - 32] : 556;
  }
  return (total * size) / 1000;
};

const escapePdfText = (text) =>
  String(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    // WinAnsi covers Latin-1; anything else would draw as a wrong glyph.
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

const latin1 = (text) => Uint8Array.from(String(text), (character) =>
  character.charCodeAt(0) & 0xff
);

const bytesOf = (parts) => {
  const chunks = parts.map((part) =>
    typeof part === "string" ? latin1(part) : part
  );
  const length = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
};

let arabicFont = null;

export const loadArabicFont = (arrayBuffer) => {
  arabicFont = parseTtf(arrayBuffer);
  return arabicFont;
};

export const arabicFontLoaded = () => Boolean(arabicFont);

export const setArabicFont = (font) => {
  arabicFont = font;
};

// Lays a (possibly mixed) line out once and returns the glyphs with their
// positions, both in visual order and with the logical index of each glyph.
const shapeLine = (text) => {
  if (!arabicFont) throw new Error("The Arabic font is not loaded");
  const analysis = analyze(String(text), { direction: "auto" });
  const visual = Array.from(analysis.text);

  let width = 0;
  const glyphs = visual.map((character, visualIndex) => {
    const glyphId = arabicFont.glyphFor(character.codePointAt(0));
    const advance = arabicFont.widthOf(glyphId);
    const entry = {
      glyphId,
      character,
      advance,
      x: width,
      logicalIndex: analysis.visualToLogical[visualIndex] ?? visualIndex,
    };
    width += advance;
    return entry;
  });

  return { glyphs, width };
};

const arabicTextOperations = (operation, height, used) => {
  const size = operation.size;
  const scale = size / 1000;
  const { glyphs, width } = shapeLine(operation.text);
  for (const glyph of glyphs) {
    used?.set(glyph.glyphId, glyph.character.codePointAt(0));
  }
  const anchor =
    operation.align === "right"
      ? operation.x - width * scale
      : operation.align === "center"
        ? operation.x - (width * scale) / 2
        : operation.x;
  const baseline = height - operation.y;
  const [red, green, blue] = operation.color ?? [0, 0, 0];

  // Drawing in logical order keeps copy/paste and text extraction in reading
  // order; each glyph still lands at its visual position.
  const ordered = [...glyphs].sort(
    (left, right) => left.logicalIndex - right.logicalIndex
  );

  const parts = [
    "BT",
    `/F1 ${size.toFixed(3)} Tf`,
    `${red} ${green} ${blue} rg`,
  ];
  for (const glyph of ordered) {
    const x = anchor + glyph.x * scale;
    parts.push(`1 0 0 1 ${x.toFixed(3)} ${baseline.toFixed(3)} Tm`);
    parts.push(`<${glyph.glyphId.toString(16).padStart(4, "0")}> Tj`);
  }
  parts.push("ET");
  return parts.join("\n");
};

const latinTextOperation = (operation, height) => {
  const [red, green, blue] = operation.color ?? [0, 0, 0];
  const width = latinWidth(operation.text, operation.size);
  const x =
    operation.align === "right"
      ? operation.x - width
      : operation.align === "center"
        ? operation.x - width / 2
        : operation.x;
  return [
    "BT",
    `/F1 ${operation.size} Tf`,
    `${red} ${green} ${blue} rg`,
    `1 0 0 1 ${x.toFixed(3)} ${(height - operation.y).toFixed(3)} Tm`,
    `(${escapePdfText(operation.text)}) Tj`,
    "ET",
  ].join("\n");
};

// A diagonal watermark is one text operation inside a rotation matrix.
const watermarkOperation = (operation, height, arabic, used) => {
  const size = operation.size ?? 44;
  const [red, green, blue] = operation.color ?? [0.72, 0.72, 0.75];
  const x = 90;
  const y = height / 2 - 20 + (operation.offsetY ?? 0);

  if (arabic) {
    const { glyphs } = shapeLine(operation.text);
    const scale = size / 1000;
    for (const glyph of glyphs) {
      used?.set(glyph.glyphId, glyph.character.codePointAt(0));
    }
    const parts = [
      "q",
      `0.7071 0.7071 -0.7071 0.7071 ${x} ${y} cm`,
      "BT",
      `/F1 ${size.toFixed(3)} Tf`,
      `${red} ${green} ${blue} rg`,
    ];
    for (const glyph of glyphs) {
      parts.push(`1 0 0 1 ${(glyph.x * scale).toFixed(3)} 0 Tm`);
      parts.push(`<${glyph.glyphId.toString(16).padStart(4, "0")}> Tj`);
    }
    parts.push("ET", "Q");
    return parts.join("\n");
  }

  return [
    "q",
    `0.7071 0.7071 -0.7071 0.7071 ${x} ${y} cm`,
    "BT",
    `/F1 ${size} Tf`,
    `${red} ${green} ${blue} rg`,
    "1 0 0 1 0 0 Tm",
    `(${escapePdfText(operation.text)}) Tj`,
    "ET",
    "Q",
  ].join("\n");
};

const operationToStream = (operation, height, arabic, used) => {
  switch (operation.type) {
    case "text":
      return arabic
        ? arabicTextOperations(operation, height, used)
        : latinTextOperation(operation, height);
    case "watermark":
      return watermarkOperation(operation, height, arabic, used);
    case "line": {
      const [red, green, blue] = operation.color ?? [0.8, 0.82, 0.86];
      const width = operation.width ?? 0.6;
      return [
        `${red} ${green} ${blue} RG`,
        `${width} w`,
        `${operation.x1} ${height - operation.y1} m`,
        `${operation.x2} ${height - operation.y2} l`,
        "S",
      ].join("\n");
    }
    case "rect": {
      const [red, green, blue] = operation.color ?? [0.95, 0.96, 0.99];
      return [
        `${red} ${green} ${blue} rg`,
        `${operation.x} ${height - operation.y - operation.height} ${operation.width} ${operation.height} re`,
        "f",
      ].join("\n");
    }
    default:
      return "";
  }
};

// pages: [{ operations: [...] }]
export const writePdf = ({ pages, arabic = false }) => {
  const objects = [];
  const add = (body) => {
    objects.push(body);
    return objects.length;
  };

  // The catalog and the page tree take the first two ids so every other object
  // can be appended in the order it is built.
  const catalogId = add("");
  const pagesId = add("");
  let fontId;
  let fontPlan = null;

  if (arabic) {
    if (!arabicFont) throw new Error("The Arabic font is not loaded");
    // Reserved now, filled after the pages so the ToUnicode table only lists
    // glyphs that actually appear.
    fontPlan = {
      fontFile: add(""),
      descriptor: add(""),
      cidFont: add(""),
      toUnicode: add(""),
      type0: add(""),
    };
    fontId = fontPlan.type0;
  } else {
    fontId = add(
      latin1(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
      )
    );
  }

  const used = new Map();
  const pageIds = [];
  for (const page of pages) {
    const stream = page.operations
      .map((operation) => operationToStream(operation, PAGE_HEIGHT, arabic, used))
      .join("\n");
    const contentId = add(
      bytesOf([
        `<< /Length ${latin1(stream).length} >>\nstream\n`,
        stream,
        "\nendstream",
      ])
    );

    pageIds.push(
      add(
        latin1(
          [
            "<< /Type /Page",
            `/Parent ${pagesId} 0 R`,
            `/MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}]`,
            `/Resources << /Font << /F1 ${fontId} 0 R >> >>`,
            `/Contents ${contentId} 0 R >>`,
          ].join(" ")
        )
      )
    );
  }

  if (fontPlan) {
    const bbox = arabicFont.bbox.map((value) =>
      Math.round((value * 1000) / arabicFont.unitsPerEm)
    );
    const ascent = Math.round((arabicFont.ascent * 1000) / arabicFont.unitsPerEm);
    const descent = Math.round((arabicFont.descent * 1000) / arabicFont.unitsPerEm);

    objects[fontPlan.fontFile - 1] = bytesOf([
      `<< /Length ${arabicFont.bytes.length} /Length1 ${arabicFont.bytes.length} >>\nstream\n`,
      arabicFont.bytes,
      "\nendstream",
    ]);
    objects[fontPlan.descriptor - 1] = latin1(
      `<< /Type /FontDescriptor /FontName /Amiri /Flags 4 /FontBBox [${bbox.join(
        " "
      )}] /ItalicAngle 0 /Ascent ${ascent} /Descent ${descent} /CapHeight ${ascent} /StemV 80 /FontFile2 ${fontPlan.fontFile} 0 R >>`
    );
    objects[fontPlan.cidFont - 1] = latin1(
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Amiri /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${fontPlan.descriptor} 0 R /DW 600 /CIDToGIDMap /Identity >>`
    );

    const entries = [...used.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(
        ([glyphId, codePoint]) =>
          `<${glyphId.toString(16).padStart(4, "0")}> <${codePoint
            .toString(16)
            .padStart(4, "0")}>`
      );
    objects[fontPlan.toUnicode - 1] = latin1(
      [
        "/CIDInit /ProcSet findresource begin",
        "12 dict begin",
        "begincmap",
        "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
        "/CMapName /Adobe-Identity-UCS def",
        "/CMapType 2 def",
        "1 begincodespacerange",
        "<0000> <FFFF>",
        "endcodespacerange",
        entries.length ? `${entries.length} beginbfchar` : "",
        ...entries,
        entries.length ? "endbfchar" : "",
        "endcmap",
        "CMapName currentdict /CMap defineresource pop",
        "end",
        "end",
      ]
        .filter(Boolean)
        .join("\n")
    );
    objects[fontPlan.type0 - 1] = latin1(
      `<< /Type /Font /Subtype /Type0 /BaseFont /Amiri /Encoding /Identity-H /DescendantFonts [${fontPlan.cidFont} 0 R] /ToUnicode ${fontPlan.toUnicode} 0 R >>`
    );
  }

  objects[pagesId - 1] = latin1(
    `<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(" ")}] /Count ${pageIds.length} >>`
  );
  objects[catalogId - 1] = latin1(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  const header = bytesOf(["%PDF-1.7\n%\xe2\xe3\xcf\xd3\n"]);
  const chunks = [header];
  let offset = header.length;
  const offsets = [];

  objects.forEach((body, index) => {
    offsets[index] = offset;
    const chunk = bytesOf([`${index + 1} 0 obj\n`, body, "\nendobj\n"]);
    chunks.push(chunk);
    offset += chunk.length;
  });

  const xrefOffset = offset;
  const xref = [
    `xref\n0 ${objects.length + 1}`,
    "0000000000 65535 f ",
    ...offsets.map((value) => `${String(value).padStart(10, "0")} 00000 n `),
    "trailer",
    `<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info << /Producer (People Workspace demo) /Title (Demo payslip) >> >>`,
    "startxref",
    String(xrefOffset),
    "%%EOF",
    "",
  ].join("\n");
  chunks.push(latin1(xref));

  return bytesOf(chunks);
};

export const pdfBlob = (bytes) =>
  new Blob([bytes], { type: "application/pdf" });

export const PAGE = { width: PAGE_WIDTH, height: PAGE_HEIGHT };
