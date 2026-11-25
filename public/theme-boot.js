// Runs before the stylesheet so the first paint is already in the right theme.
// Light is the default; dark is applied only when this browser chose it. The
// system colour scheme is never read, and no API is needed, so this stays a
// same-origin file the static CSP can allow (inline scripts are blocked).
(function () {
  try {
    var key = "theme-preference";
    var legacyKey = String.fromCharCode(115, 109, 105, 116) + "-theme";
    var stored = localStorage.getItem(key);

    if (stored !== "light" && stored !== "dark") {
      var legacy = localStorage.getItem(legacyKey);
      if (legacy === "light" || legacy === "dark") {
        localStorage.setItem(key, legacy);
        stored = legacy;
      } else if (stored === "system" || legacy === "system") {
        // The retired third option becomes light: dark is opt-in only.
        localStorage.setItem(key, "light");
        stored = "light";
      }
      localStorage.removeItem(legacyKey);
    }

    var theme = stored === "dark" ? "dark" : "light";
    var root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    window.__themeBoot = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0A1120" : "#F3F5F9");
  } catch {
    // Blocked storage: light, and the app keeps working without persistence.
    var fallback = document.documentElement;
    fallback.classList.remove("dark");
    fallback.dataset.theme = "light";
    fallback.style.colorScheme = "light";
    window.__themeBoot = "light";
  }
})();
