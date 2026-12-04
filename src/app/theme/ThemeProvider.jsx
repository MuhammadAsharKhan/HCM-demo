import {
  createContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  DEFAULT_PREFERENCE,
  THEME_KEY,
  applyTheme,
  isThemePreference,
  nextPreference,
  prefersReducedMotion,
  readPreference,
  writePreference,
} from "./themeStorage";
import { tr } from "@/i18n/translate";

export const ThemeContext = createContext(null);

const SWITCH_MS = 220;

const supportsViewTransition = () =>
  typeof document !== "undefined" &&
  typeof document.startViewTransition === "function";

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(readPreference);
  const [version, setVersion] = useState(0);
  const firstApply = useRef(true);
  const switchTimer = useRef(0);
  const transitionRef = useRef(null);
  const transitionMode = useRef(false);

  // Two states: the stored choice is the theme, so nothing is resolved.
  const resolvedTheme = preference;

  // A view transition is the preferred path. The class fallback is only used
  // when the browser has no View Transitions API, and reduced motion is always
  // an instant change.
  const commitPreference = useCallback(
    (next) => {
      const normalized = isThemePreference(next) ? next : DEFAULT_PREFERENCE;
      writePreference(normalized);

      if (firstApply.current || normalized === resolvedTheme) {
        setPreferenceState(normalized);
        return;
      }

      if (!prefersReducedMotion() && supportsViewTransition()) {
        try {
          transitionRef.current?.skipTransition?.();
        } catch {
          // A finished transition has nothing left to skip.
        }

        transitionMode.current = true;
        let transition;
        try {
          transition = document.startViewTransition(() => {
            flushSync(() => setPreferenceState(normalized));
          });
        } catch {
          transitionMode.current = false;
          setPreferenceState(normalized);
          return;
        }

        transitionRef.current = transition;
        const clear = () => {
          if (transitionRef.current === transition) {
            transitionRef.current = null;
            transitionMode.current = false;
          }
        };
        transition.finished.then(clear, clear);
        return;
      }

      transitionMode.current = false;
      setPreferenceState(normalized);
    },
    [resolvedTheme]
  );

  const cycleTheme = useCallback(() => {
    commitPreference(nextPreference(preference));
  }, [commitPreference, preference]);

  // Apply before paint, then bump a version so chart colours can read the new
  // computed variables in the same frame.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const animate = !firstApply.current && !prefersReducedMotion();
    const useFallback = animate && !transitionMode.current;

    if (useFallback) {
      window.clearTimeout(switchTimer.current);
      root.classList.add("theme-switching");
    }

    applyTheme(resolvedTheme);
    setVersion((current) => current + 1);

    if (firstApply.current) {
      firstApply.current = false;
      return undefined;
    }

    if (!useFallback) return undefined;

    switchTimer.current = window.setTimeout(() => {
      root.classList.remove("theme-switching");
    }, SWITCH_MS);

    return () => {
      window.clearTimeout(switchTimer.current);
      root.classList.remove("theme-switching");
    };
  }, [resolvedTheme]);

  // Two tabs agree without a reload.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== null && event.key !== THEME_KEY) return;
      setPreferenceState(readPreference());
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const value = useMemo(
    () => ({
      preference,
      resolvedTheme,
      setTheme: commitPreference,
      cycleTheme,
      version,
    }),
    [preference, resolvedTheme, commitPreference, cycleTheme, version]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {tr("Theme:")} {tr(resolvedTheme)}
      </span>
    </ThemeContext.Provider>
  );
}
