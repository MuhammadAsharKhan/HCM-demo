import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  applyDocumentLanguage,
  detectLanguage,
  directionFor,
  isLanguage,
} from "./core";
import { setActiveLanguage, translateFor } from "./translate";
import { DEMO_MODE } from "@/demo/demoMode.js";

const I18nContext = createContext(null);

const readLanguage = () => {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  let stored = "";
  try {
    stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY) || "";
  } catch {
    // Fall through to the browser language.
  }
  // The demo always opens in English whatever the browser prefers; a language
  // the visitor picked earlier is still remembered.
  if (DEMO_MODE) return isLanguage(stored) ? stored : DEFAULT_LANGUAGE;
  return detectLanguage({
    stored,
    languages: window.navigator?.languages || [window.navigator?.language],
  });
};

export { applyDocumentLanguage } from "./core";

export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(readLanguage);

  useEffect(() => {
    setActiveLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  const setLanguage = useCallback((next) => {
    if (!isLanguage(next)) return;
    setActiveLanguage(next);
    applyDocumentLanguage(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // The choice still applies for this tab when storage is blocked.
    }
    setLanguageState(next);
  }, []);

  const t = useCallback((key, varsOrFallback, maybeVars) => {
    return translateFor(language, key, varsOrFallback, maybeVars);
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      direction: directionFor(language),
      languages: LANGUAGES,
      setLanguage,
      t,
    }),
    [language, setLanguage, t]
  );

  return (
    <I18nContext.Provider value={value}>
      <Fragment key={language}>{children}</Fragment>
    </I18nContext.Provider>
  );
}

export const useI18n = () => {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return value;
};
