// Shell behaviour: prefixed storage, reset, the region switch and what each of
// the three demo roles may reach.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  DEMO_DEFAULT_REGION,
  DEMO_HINT_ROLES,
  DEMO_STORAGE_KEY,
  demoHintKey,
  demoRoleEmails,
  demoRegionUrlFor,
  dismissDemoHint,
  isDemoHintDismissed,
  readDemoRegion,
  regionFromSearch,
} from "../src/demo/demoMode.js";
import { setDemoStorage, resetDemoData, getDemoDb } from "../src/demo/store.js";
import { handleDemoRequest } from "../src/demo/mockApi.js";

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
    keys: () => [...map.keys()],
  };
};

test("every demo key is prefixed and nothing is written unprefixed", () => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  readDemoRegion(storage, "?region=gulf");
  resetDemoData("gulf");
  assert.ok(storage.keys().length > 0);
  for (const key of storage.keys()) {
    assert.ok(key.startsWith("demo:"), `${key} is not prefixed`);
  }
  assert.ok(DEMO_STORAGE_KEY.startsWith("demo:"));
});

test("a reset brings the one-time role hint back", () => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  readDemoRegion(storage, "?region=west");

  for (const role of DEMO_HINT_ROLES) {
    // First visit: the hint is shown, then dismissed.
    assert.equal(isDemoHintDismissed(role, storage), false);
    dismissDemoHint(role, storage);
    assert.equal(isDemoHintDismissed(role, storage), true);
    assert.equal(storage.getItem(demoHintKey(role)), "1");
  }

  resetDemoData("west");

  for (const role of DEMO_HINT_ROLES) {
    assert.equal(storage.getItem(demoHintKey(role)), null);
    assert.equal(isDemoHintDismissed(role, storage), false);
  }
});

test("the region comes from the URL and the default is west", () => {
  assert.equal(DEMO_DEFAULT_REGION, "west");
  assert.equal(regionFromSearch("?region=gulf"), "gulf");
  assert.equal(regionFromSearch("?region=west"), "west");
  assert.equal(regionFromSearch("?region=mars"), "");
  assert.equal(regionFromSearch(""), "");
  assert.equal(demoRegionUrlFor("/payroll", "gulf"), "/payroll?region=gulf");
});

test("a reset rebuilds the region on screen and signs the viewer out", async () => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  readDemoRegion(storage, "?region=west");
  await handleDemoRequest({
    method: "post",
    url: "/auth/login",
    data: { email: demoRoleEmails("west").admin, password: "x" },
  });
  const before = getDemoDb("west");
  before.employees[0].name = "Changed By Hand";
  resetDemoData("west");
  const after = getDemoDb("west");
  assert.notEqual(after.employees[0].name, "Changed By Hand");
  assert.equal(storage.getItem("demo:session"), null);
});

test("each demo role is held to its own screens", async () => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  readDemoRegion(storage, "?region=west");

  const call = (url, role) => {
    storage.setItem("demo:session", JSON.stringify({ role }));
    return handleDemoRequest({ method: "get", url });
  };

  await assert.rejects(() => call("/payroll/runs", "employee"), /permission|forbidden/i);
  await assert.doesNotReject(() => call("/payroll/runs", "hr"));
  await assert.doesNotReject(() => call("/payroll/runs", "admin"));
  await assert.rejects(() => call("/users", "hr"), /permission|forbidden/i);
  await assert.doesNotReject(() => call("/payroll/payslips/me", "employee"));
});

test("the demo never ships a service worker or a cookie", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const index = readFileSync(`${root}index.html`, "utf8");
  assert.ok(!/serviceWorker/.test(index));
  const main = readFileSync(`${root}src/main.jsx`, "utf8");
  assert.ok(!/document\.cookie/.test(main));
  const shim = readFileSync(`${root}src/app/api/http.js`, "utf8");
  // The demo client goes straight to the in-browser mock: no axios, no base URL
  // and no transport that could reach a server.
  assert.ok(/demoHttp/.test(shim));
  assert.ok(!/from\s+["']axios["']/.test(shim));
  assert.ok(!/baseURL|withCredentials:\s*true|XMLHttpRequest/.test(shim));
});
