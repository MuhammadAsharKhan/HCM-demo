import { DEMO_MODE } from "@/demo/demoMode.js";
import { getMessage, interpolate, normalizeLanguage } from "./core.js";
import english from "./locales/en.json" with { type: "json" };
import arabic from "./locales/ar.json" with { type: "json" };

const browserLanguage = () => {
  if (typeof window === "undefined") return "en";
  let stored = "";
  try {
    stored = window.localStorage.getItem("app.language") || "";
  } catch {
    // A blocked storage read falls back to the browser language.
  }
  if (stored) return normalizeLanguage(stored);
  // The demo opens in English whatever the browser prefers.
  if (DEMO_MODE) return "en";
  return normalizeLanguage(window.navigator?.language);
};

let activeLanguage = browserLanguage();

export const getActiveLanguage = () => activeLanguage;

export const setActiveLanguage = (language) => {
  activeLanguage = normalizeLanguage(language);
  return activeLanguage;
};

export const translateFor = (
  language,
  key,
  varsOrFallback,
  maybeVars
) => {
  const fallback = typeof varsOrFallback === "string" ? varsOrFallback : key;
  const values =
    typeof varsOrFallback === "object" && varsOrFallback !== null
      ? varsOrFallback
      : maybeVars;
  const catalog = normalizeLanguage(language) === "ar" ? arabic : english;
  const primary = getMessage(catalog, key);
  const secondary = primary ?? getMessage(english, key);
  return interpolate(secondary ?? fallback, values);
};

/**
 * Global translator for ordinary UI strings. Components call `tr("English
 * source text")`; the catalog maps that stable source key to Arabic. The
 * provider remounts the route subtree when the language changes.
 */
export const tr = (key, varsOrFallback, maybeVars) =>
  translateFor(activeLanguage, key, varsOrFallback, maybeVars);

export const languageDirection = () => (activeLanguage === "ar" ? "rtl" : "ltr");
