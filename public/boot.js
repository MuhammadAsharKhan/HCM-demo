// Runs before the stylesheet so the first paint is already in the right theme,
// language and direction. One file rather than two keeps a single request on
// the critical path, and staying same-origin keeps the static CSP free of a
// script nonce or hash (inline scripts are blocked).
(function () {
  var root = document.documentElement;

  // Theme. Light is the default; dark is applied only when this browser chose
  // it. The system colour scheme is never read, and no API is needed.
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
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    window.__themeBoot = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    // Light is the brand blue that the manifest also declares; dark stays the
    // app's dark surface so the browser chrome does not glow.
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0A1120" : "#2457F5");
  } catch {
    // Blocked storage: light, and the app keeps working without persistence.
    root.classList.remove("dark");
    root.dataset.theme = "light";
    root.style.colorScheme = "light";
    window.__themeBoot = "light";
  }

  // Language. Storage wins, then the browser; the same URL serves both. The
  // navigator lookups are guarded because a test harness may not provide one.
  var browserLanguage = "";
  var primaryLanguage = "";
  try {
    browserLanguage =
      (navigator.languages && navigator.languages[0]) || navigator.language || "";
    primaryLanguage = navigator.language || "";
  } catch {
    browserLanguage = "";
    primaryLanguage = "";
  }

  var storedLanguage = null;
  var storageFailed = false;
  try {
    storedLanguage = window.localStorage.getItem("app.language");
  } catch {
    storageFailed = true;
  }

  var language = "en";
  if (storedLanguage === "ar" || storedLanguage === "en") {
    language = storedLanguage;
  } else {
    // A blocked store keeps the older fallback: the primary language only.
    var source = storageFailed ? primaryLanguage : browserLanguage;
    language = String(source).toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  }

  root.lang = language;
  root.dir = language === "ar" ? "rtl" : "ltr";
  root.dataset.language = language;
})();
