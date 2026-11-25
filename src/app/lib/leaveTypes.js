import { tr } from "@/i18n/translate";

// Seeded leave types are stored with a short English name ("Annual", "Sick")
// and a stable code. Arabic readers need the localized name, but a name the
// customer typed themselves must be shown exactly as typed. The code is the
// only reliable key, so it decides the label: known codes translate, anything
// else falls through untouched.
const SYSTEM_TYPE_KEYS = {
  annual: "Annual leave",
  sick: "Sick leave",
  casual: "Casual leave",
  unpaid: "Unpaid leave",
  parental: "Parental leave",
};

// Names the seed (and the server presets) write for a code. A renamed type no
// longer matches, so the customer's own wording wins.
const SEEDED_NAMES = {
  annual: ["Annual", "Annual leave"],
  sick: ["Sick", "Sick leave"],
  casual: ["Casual", "Casual leave"],
  unpaid: ["Unpaid", "Unpaid leave"],
  parental: ["Parental", "Parental leave"],
};

const normalizeCode = (code) => String(code || "").trim().toLowerCase();

// Some list payloads carry only the stored name, so the seeded name identifies
// the type just as well as the code does.
const codeForName = (name) =>
  Object.keys(SEEDED_NAMES).find((code) => SEEDED_NAMES[code].includes(name)) ||
  "";

export const leaveTypeLabel = (typeOrCode, fallbackName) => {
  const code =
    typeof typeOrCode === "string" ? typeOrCode : typeOrCode?.code || "";
  const name =
    typeof typeOrCode === "string"
      ? fallbackName
      : typeOrCode?.name || fallbackName;
  const normalized = normalizeCode(code) || normalizeCode(codeForName(name));
  const key = SYSTEM_TYPE_KEYS[normalized];

  if (key && (!name || SEEDED_NAMES[normalized].includes(name))) {
    return tr(key);
  }

  return name || code || "";
};
