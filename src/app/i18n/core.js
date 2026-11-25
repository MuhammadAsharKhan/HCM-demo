export const DEFAULT_LANGUAGE = "en";
export const LANGUAGE_STORAGE_KEY = "app.language";

export const LANGUAGES = {
  en: { label: "English", dir: "ltr", intlLocale: "en-AE" },
  ar: {
    label: "العربية",
    dir: "rtl",
    // Gulf business Arabic uses Latin digits and Gregorian dates.
    intlLocale: "ar-AE-u-nu-latn-ca-gregory",
  },
};

export const isLanguage = (value) => Object.hasOwn(LANGUAGES, value);

export const normalizeLanguage = (value) =>
  String(value || "")
    .toLowerCase()
    .startsWith("ar")
    ? "ar"
    : DEFAULT_LANGUAGE;

export const detectLanguage = ({ stored, languages } = {}) => {
  if (isLanguage(stored)) return stored;
  const list = Array.isArray(languages) ? languages : [];
  return list.some((value) => normalizeLanguage(value) === "ar")
    ? "ar"
    : DEFAULT_LANGUAGE;
};

export const directionFor = (language = DEFAULT_LANGUAGE) =>
  LANGUAGES[language]?.dir || "ltr";

export const intlLocaleFor = (language = DEFAULT_LANGUAGE) =>
  LANGUAGES[language]?.intlLocale || "en-AE";

export const applyDocumentLanguage = (language, root) => {
  const target =
    root || (typeof document !== "undefined" ? document.documentElement : null);
  if (!target) return;
  const direction = directionFor(language);
  target.lang = language;
  target.dir = direction;
  if (target.dataset) target.dataset.language = language;
  if (target.style) {
    target.style.colorScheme = target.classList?.contains("dark") ? "dark" : "light";
  }
};

export const getMessage = (messages, key) => {
  if (!key) return undefined;
  if (messages && Object.hasOwn(messages, key)) return messages[key];
  return String(key)
    .split(".")
    .reduce(
      (current, part) =>
        current && typeof current === "object" ? current[part] : undefined,
      messages
    );
};

export const interpolate = (template, values = {}) =>
  String(template ?? "").replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : match
  );

export const flattenMessages = (messages, prefix = "", output = {}) => {
  for (const [key, value] of Object.entries(messages || {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flattenMessages(value, path, output);
    } else {
      output[path] = value;
    }
  }
  return output;
};
