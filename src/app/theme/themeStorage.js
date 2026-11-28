export const THEME_KEY = "theme-preference";
const LEGACY_THEME_KEY = String.fromCharCode(115, 109, 105, 116) + "-theme";
// Light is the default and dark is only ever an explicit choice. The operating
// system's colour scheme is never consulted.
export const THEMES = ["light", "dark"];
export const DEFAULT_PREFERENCE = "light";

export const isThemePreference = (value) => THEMES.includes(value);

export const nextPreference = (preference) =>
  preference === "dark" ? "light" : "dark";

const browserStorage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const readPreference = (storage = browserStorage()) => {
  try {
    const stored = storage?.getItem(THEME_KEY);
    if (isThemePreference(stored)) return stored;

    // "system" was the old third option. It is migrated to light: dark is now
    // opt-in only, so a saved system preference must not turn dark on.
    if (stored === "system") {
      storage?.setItem(THEME_KEY, DEFAULT_PREFERENCE);
      return DEFAULT_PREFERENCE;
    }

    const legacy = storage?.getItem(LEGACY_THEME_KEY);
    if (legacy === "system") {
      storage?.setItem(THEME_KEY, DEFAULT_PREFERENCE);
      storage?.removeItem(LEGACY_THEME_KEY);
      return DEFAULT_PREFERENCE;
    }
    if (isThemePreference(legacy)) {
      storage?.setItem(THEME_KEY, legacy);
      storage?.removeItem(LEGACY_THEME_KEY);
      return legacy;
    }

    return DEFAULT_PREFERENCE;
  } catch {
    return DEFAULT_PREFERENCE;
  }
};

export const writePreference = (preference, storage = browserStorage()) => {
  try {
    storage?.setItem(
      THEME_KEY,
      isThemePreference(preference) ? preference : DEFAULT_PREFERENCE
    );
    return true;
  } catch {
    return false;
  }
};

export const prefersReducedMotion = () => {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  } catch {
    return false;
  }
};

export const applyTheme = (resolvedTheme) => {
  const root = document.documentElement;
  const dark = resolvedTheme === "dark";

  root.classList.toggle("dark", dark);
  root.dataset.theme = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    // Light keeps the brand blue declared by the manifest and index.html; dark
    // keeps the dark surface so the browser chrome does not glow.
    if (dark) {
      const channels = getComputedStyle(root).getPropertyValue("--background").trim();
      if (channels) {
        meta.setAttribute("content", `rgb(${channels.split(/\s+/).join(", ")})`);
        return;
      }
    }
    meta.setAttribute("content", "#2457F5");
  }
};
