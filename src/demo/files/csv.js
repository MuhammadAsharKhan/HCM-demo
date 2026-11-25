// CSV for the demo's downloads. Every file opens in Excel: UTF-8 with a byte
// order mark, CRLF line ends, quoted fields, ISO dates and Western digits.
// A cell that starts with = + - @ is prefixed with an apostrophe so a spreadsheet
// treats it as text instead of a formula.
export const CSV_BOM = "\uFEFF";

const FORMULA_START = /^[=+\-@\t\r]/;

export const csvCell = (value) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (columns, rows) => {
  const header = columns.map((column) => csvCell(column)).join(",");
  const body = rows.map((row) => row.map((cell) => csvCell(cell)).join(","));
  return [header, ...body].join("\r\n");
};

export const csvBlob = (text) =>
  new Blob([CSV_BOM, text], { type: "text/csv;charset=utf-8" });

// demo-<region>-<kind>-<YYYY-MM>.<ext>, the same shape for every download.
export const demoFileName = ({ region, kind, month, ext }) =>
  `demo-${region}-${kind}-${month}.${ext}`;

// RFC 4180 enough for a spreadsheet export: quoted cells, doubled quotes and
// commas or line breaks inside them, and an optional byte order mark.
export const parseCsv = (text) => {
  const source = String(text ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((entry) => entry.some((value) => String(value).trim() !== ""));
};
