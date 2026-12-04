// This repository is the demo, so the switch is always on. MAIN keeps its own
// build-time flag; nothing here reads an environment variable.
export const DEMO_MODE = true;

// The demo can show one of two invented companies. Only a URL parameter
// (?region=west or ?region=gulf) chooses the profile; the choice is remembered
// for this browser session and the West profile is the default.
export const DEMO_REGIONS = [
  { id: "west", label: "West (London)" },
  { id: "gulf", label: "Gulf (Dubai)" },
];

export const DEMO_DEFAULT_REGION = "west";
// Every key this demo writes is prefixed, so it can never collide with the
// real app's storage in the same browser.
export const DEMO_REGION_KEY = "demo:region";
export const DEMO_BANNER_KEY = "demo:banner";
export const DEMO_HINT_KEY = "demo:hint";
export const DEMO_NOTE_KEY = "demo:note";

// The one place the hint key is built. The hint is dismissed per role, and a
// reset must forget every role's flag so the note appears again.
export const DEMO_HINT_ROLES = ["admin", "hr", "employee", "superadmin"];

export const demoHintKey = (role) => `${DEMO_HINT_KEY}.${role}`;

const browserLocalStorage = () => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

export const isDemoHintDismissed = (role, storage = browserLocalStorage()) => {
  try {
    return storage?.getItem(demoHintKey(role)) === "1";
  } catch {
    return false;
  }
};

export const dismissDemoHint = (role, storage = browserLocalStorage()) => {
  try {
    storage?.setItem(demoHintKey(role), "1");
  } catch {
    // A blocked storage hides the hint for this page only.
  }
};

export const clearDemoHints = (storage = browserLocalStorage()) => {
  for (const role of DEMO_HINT_ROLES) {
    try {
      storage?.removeItem(demoHintKey(role));
    } catch {
      // Nothing was stored, so there is nothing to clear.
    }
  }
  clearDemoNote(storage);
};

// The small "sample data" note in the demo tools menu is dismissible, and a
// reset brings it back with the fresh data.
export const isDemoNoteDismissed = (storage = browserLocalStorage()) => {
  try {
    return storage?.getItem(DEMO_NOTE_KEY) === "1";
  } catch {
    return false;
  }
};

export const dismissDemoNote = (storage = browserLocalStorage()) => {
  try {
    storage?.setItem(DEMO_NOTE_KEY, "1");
  } catch {
    // A blocked storage hides the note for this page only.
  }
};

export const clearDemoNote = (storage = browserLocalStorage()) => {
  try {
    storage?.removeItem(DEMO_NOTE_KEY);
  } catch {
    // Nothing was stored.
  }
};

// Each profile has its own fictional domain so the two sets of people never
// share an address.
export const DEMO_REGION_DOMAINS = {
  west: "aldgate-finch.demo",
  gulf: "demo.test",
};

// The browser tab and page titles name the demo company before sign-in, when
// the signed-in session does not carry one yet.
export const DEMO_REGION_COMPANIES = {
  west: "Aldgate & Finch",
  gulf: "Demo Facilities Services LLC",
};

export const isDemoRegion = (value) =>
  DEMO_REGIONS.some((item) => item.id === value);

// A session store suits the demo: the choice survives a reload and a shared
// deep link, and it is gone when the browser session ends.
const browserStorage = () => {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

const browserSearch = () => {
  if (typeof window === "undefined") return "";
  try {
    return window.location.search;
  } catch {
    return "";
  }
};

// Pure helpers, so tests can exercise the URL rules without a browser.
export const regionFromSearch = (search) => {
  try {
    const value = new URLSearchParams(String(search || "")).get("region") ?? "";
    return isDemoRegion(value) ? value : "";
  } catch {
    return "";
  }
};

export const regionFromUrl = () => regionFromSearch(browserSearch());

// Tests pass their own storage and search; the browser reads sessionStorage.
export const readDemoRegion = (storage = browserStorage(), search) => {
  const fromUrl = regionFromSearch(search === undefined ? browserSearch() : search);
  if (fromUrl) {
    try {
      storage?.setItem(DEMO_REGION_KEY, fromUrl);
    } catch {
      // A blocked storage still lets this page use the URL's region.
    }
    return fromUrl;
  }
  let stored = "";
  try {
    stored = storage?.getItem(DEMO_REGION_KEY) ?? "";
  } catch {
    stored = "";
  }
  return isDemoRegion(stored) ? stored : DEMO_DEFAULT_REGION;
};

export const rememberDemoRegion = (region, storage = browserStorage()) => {
  if (!isDemoRegion(region)) return DEMO_DEFAULT_REGION;
  try {
    storage?.setItem(DEMO_REGION_KEY, region);
  } catch {
    // The choice still applies to this page load.
  }
  return region;
};

// The current page with ?region=… so the choice is shareable and survives a
// reload of a deep link.
export const demoRegionUrlFor = (pathname, region) => {
  const path = pathname && pathname.startsWith("/") ? pathname : "/";
  const params = new URLSearchParams();
  params.set("region", isDemoRegion(region) ? region : DEMO_DEFAULT_REGION);
  return `${path}?${params.toString()}`;
};

export const demoRegionUrl = (region) => {
  if (typeof window === "undefined") return demoRegionUrlFor("/", region);
  return demoRegionUrlFor(window.location.pathname, region);
};

// The demo answer addresses. They are only used by the demo sign-in buttons and
// the mock's user table; no password exists for any of them.
export const demoRoleEmails = (region = readDemoRegion()) => {
  const domain =
    DEMO_REGION_DOMAINS[isDemoRegion(region) ? region : DEMO_DEFAULT_REGION];
  return {
    admin: `admin@${domain}`,
    hr: `hr@${domain}`,
    employee: `employee@${domain}`,
    superadmin: `vendor@${domain}`,
  };
};

export const DEMO_STORAGE_KEY = "demo:hcm.v1";
export const DEMO_SESSION_KEY = "demo:session";
export const DEMO_SCHEMA_VERSION = 5;

// Money starts in USD in both regions. The region still chooses the company,
// people, weekend and the rest of the sample data; it no longer chooses money.
export const DEMO_DEFAULT_CURRENCY = "USD";
export const DEMO_CURRENCY_KEY = "demo:currency";
// The codes the demo promises to support even when the browser's ICU list is
// narrow. Everything else Intl names is accepted too, exactly like the real
// app's currency picker.
export const DEMO_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SAR",
  "QAR",
  "KWD",
  "BHD",
  "OMR",
  "PKR",
  "INR",
];

const currencyCodes = (() => {
  const codes = new Set(DEMO_CURRENCIES);
  try {
    for (const code of Intl.supportedValuesOf("currency")) codes.add(code);
  } catch {
    // The guaranteed list above is enough for an older browser.
  }
  return codes;
})();

export const isDemoCurrency = (value) =>
  currencyCodes.has(String(value ?? "").trim().toUpperCase());

// A URL option (?currency=AED) presets the currency for this visit. An unknown
// code is ignored, exactly like an unknown region.
export const currencyFromSearch = (search) => {
  try {
    const value = new URLSearchParams(String(search || "")).get("currency") ?? "";
    return isDemoCurrency(value) ? value.toUpperCase() : "";
  } catch {
    return "";
  }
};

export const readDemoCurrency = (storage = browserStorage(), search) => {
  const fromUrl = currencyFromSearch(search === undefined ? browserSearch() : search);
  if (fromUrl) {
    try {
      storage?.setItem(DEMO_CURRENCY_KEY, fromUrl);
    } catch {
      // A blocked storage still lets this page use the URL's currency.
    }
    return fromUrl;
  }
  let stored = "";
  try {
    stored = storage?.getItem(DEMO_CURRENCY_KEY) ?? "";
  } catch {
    stored = "";
  }
  return isDemoCurrency(stored) ? stored.toUpperCase() : "";
};

export const rememberDemoCurrency = (currency, storage = browserStorage()) => {
  const code = String(currency ?? "").toUpperCase();
  if (!isDemoCurrency(code)) return "";
  try {
    storage?.setItem(DEMO_CURRENCY_KEY, code);
  } catch {
    // The choice still applies to this page load.
  }
  return code;
};

export const clearDemoCurrency = (storage = browserStorage()) => {
  try {
    storage?.removeItem(DEMO_CURRENCY_KEY);
  } catch {
    // Nothing was stored.
  }
};

// Consume ?currency= once: remember it for this browser session and take it out
// of the address bar, so a later settings save is not overwritten by the link.
export const absorbDemoCurrencyOption = (
  storage = browserStorage(),
  search = browserSearch()
) => {
  const fromUrl = currencyFromSearch(search);
  if (!fromUrl) return readDemoCurrency(storage, search);
  rememberDemoCurrency(fromUrl, storage);
  if (typeof window !== "undefined" && window.history?.replaceState) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("currency");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    } catch {
      // Keeping the parameter is harmless; the visit still uses this currency.
    }
  }
  return fromUrl;
};
