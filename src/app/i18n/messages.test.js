import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  applyDocumentLanguage,
  detectLanguage,
  directionFor,
  getMessage,
  interpolate,
  isLanguage,
  normalizeLanguage,
} from "./core.js";

const english = JSON.parse(
  readFileSync(new URL("./locales/en.json", import.meta.url), "utf8")
);
const arabic = JSON.parse(
  readFileSync(new URL("./locales/ar.json", import.meta.url), "utf8")
);

test("English catalog contains the shell and sign-in strings", () => {
  for (const key of [
    "nav.dashboard",
    "nav.groups.my-space",
    "account.signOut",
    "login.welcome",
    "login.submit",
  ]) {
    assert.equal(typeof getMessage(english, key), "string", key);
    assert.ok(getMessage(english, key).length > 0, key);
  }
});

test("English is the default and Arabic adds a right-to-left direction", () => {
  assert.equal(DEFAULT_LANGUAGE, "en");
  assert.deepEqual(Object.keys(LANGUAGES), ["en", "ar"]);
  assert.equal(isLanguage("en"), true);
  assert.equal(isLanguage("ar"), true);
  assert.equal(isLanguage("ur"), false);
  assert.equal(isLanguage("en-XA"), false);
  assert.equal(directionFor("en"), "ltr");
  assert.equal(directionFor("ar"), "rtl");
  assert.equal(normalizeLanguage("ar-AE"), "ar");
  assert.equal(normalizeLanguage("fr"), "en");
  assert.equal(
    detectLanguage({ stored: "ar", languages: ["en-US"] }),
    "ar"
  );
  assert.equal(
    detectLanguage({ stored: "", languages: ["ar-AE", "en-US"] }),
    "ar"
  );
  assert.equal(detectLanguage({ stored: "", languages: ["en-US"] }), "en");
});

test("the document language and direction update together", () => {
  const root = { dataset: {}, style: {}, classList: { contains: () => false } };
  applyDocumentLanguage("ar", root);
  assert.equal(root.lang, "ar");
  assert.equal(root.dir, "rtl");
  assert.equal(root.dataset.language, "ar");
  applyDocumentLanguage("en", root);
  assert.equal(root.lang, "en");
  assert.equal(root.dir, "ltr");
});

test("Arabic and English catalogs share the same keys", () => {
  const flat = (value, prefix = "", output = {}) => {
    for (const [key, item] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (item && typeof item === "object" && !Array.isArray(item)) flat(item, path, output);
      else output[path] = item;
    }
    return output;
  };
  assert.deepEqual(Object.keys(flat(english)).sort(), Object.keys(flat(arabic)).sort());
  assert.equal(getMessage(arabic, "nav.dashboard"), "لوحة التحكم");
  assert.equal(getMessage(arabic, "login.welcome"), "أهلًا بعودتك");
});

test("interpolation keeps placeholders when a value is absent", () => {
  assert.equal(interpolate("Welcome {name}", { name: "Ayesha" }), "Welcome Ayesha");
  assert.equal(interpolate("Welcome {name}"), "Welcome {name}");
});
