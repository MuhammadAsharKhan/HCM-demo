// Runs before the stylesheet so the first paint already has the right language
// and direction. The value is read from localStorage, then the browser.
(function () {
  var root = document.documentElement;
  var language = "en";
  try {
    var stored = window.localStorage.getItem("app.language");
    if (stored === "ar" || stored === "en") {
      language = stored;
    } else {
      var browser = (navigator.languages && navigator.languages[0]) || navigator.language || "";
      language = String(browser).toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
    }
  } catch (error) {
    language = String(navigator.language || "").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  }
  root.lang = language;
  root.dir = language === "ar" ? "rtl" : "ltr";
  root.dataset.language = language;
})();
