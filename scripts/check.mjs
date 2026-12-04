// The demo gates. `npm run check` runs every gate and exits non-zero on failure.
//
//   0. wiring   every demo wiring patch still matches MAIN end to end (skipped
//               when there is no MAIN checkout, so a machine without it still
//               runs the rest)
//   1. parity   the mock still exports exactly what SYNC.json recorded
//   2. bundle   the built bundle has no API base URL, secret, e-mail or real name
//   3. browser  every screen works for each role and region with all external
//               requests blocked
//   4. tests    the demo's own test suite
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const failures = [];

const record = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` - ${detail}` : ""}`);
  if (!ok) failures.push(`${label}${detail ? `: ${detail}` : ""}`);
};

const runNode = (args, label) => {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.replace(/\0/g, "");
  record(
    result.status === 0,
    label,
    result.status === 0 ? "" : (output.trim().slice(-700) || `exit ${result.status}`)
  );
  if (result.status !== 0) console.log(output.replace(/\0/g, "").slice(-2500));
};

/* --------------------------------------------------------------- 0. wiring */
// The same ordered find/replace that sync:ui applies, run against MAIN first, so
// a stale or dependent patch is named here instead of failing mid-sync. The
// script reads MAIN's committed HEAD, never the working tree.
const syncConfig = JSON.parse(await readFile(resolve(root, "sync.config.json"), "utf8"));
const mainPath = resolve(root, process.env.HCM_DEMO_MAIN || syncConfig.mainPath || "../HCM");
if (existsSync(resolve(mainPath, syncConfig.app))) {
  runNode([resolve(root, "scripts", "check-wiring.mjs")], "every wiring patch still matches MAIN");
} else {
  console.log(`SKIP  every wiring patch still matches MAIN - no MAIN checkout at ${mainPath}`);
}

/* ---------------------------------------------------------------- 1. parity */
const sync = JSON.parse(await readFile(resolve(root, "SYNC.json"), "utf8"));
const mock = await import("../src/demo/mockApi.js");
const mockExports = Object.keys(mock)
  .filter((key) => key !== "default")
  .sort();
record(
  JSON.stringify(mockExports) === JSON.stringify([...sync.mockExports].sort()),
  "mock API exports match SYNC.json",
  mockExports.join(",")
);

const apiModules = Object.keys(sync.apiExports ?? {});
record(apiModules.length > 20, "SYNC.json records the real API surface", `${apiModules.length} modules`);
const missingModules = apiModules.filter(
  (file) => !existsSync(resolve(root, "src", "app", "api", file))
);
record(missingModules.length === 0, "every recorded API module is in the synced app", missingModules.join(", "));

// A Windows checkout resolves `@/Components/ui/Button` to the real file; the
// Linux builder behind the deployment does not. Fail here instead of there.
runNode(["scripts/import-case.mjs"], "imports resolve with Linux case sensitivity");

/* ---------------------------------------------------------------- 2. bundle */
if (!process.argv.includes("--skip-build")) {
  runNode([resolve(root, "node_modules", "vite", "bin", "vite.js"), "build"], "build");
}

const dist = resolve(root, "dist");
if (!existsSync(dist)) {
  record(false, "dist exists after the build");
} else {
  const files = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if ([".js", ".css", ".html"].includes(extname(entry.name))) files.push(full);
    }
  };
  await walk(dist);

  const text = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");

  const forbidden = [
    [/hcm-nmb8\.onrender\.com/i, "the real API host"],
    [/railway\.app/i, "a Railway host"],
    [/mongodb\+srv/i, "a database connection string"],
    [/VITE_API_URL/, "the API base URL variable"],
    [/localhost:5000/, "the development API base URL"],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
    [/\bAKIA[0-9A-Z]{16}\b/, "an AWS key"],
    [/\bsk-[A-Za-z0-9]{20,}\b/, "an API key"],
  ];
  for (const [pattern, label] of forbidden) {
    record(!pattern.test(text), `bundle has no ${label}`);
  }

  // A demo address is fictional (.demo or the reserved demo.test);
  // example.com/you@company.com are the UI's own placeholders. Anything else
  // would be a real address.
  const emails = [...text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)]
    .map((match) => match[0])
    .filter(
      (address) =>
        !/@[a-z0-9-]+\.demo$/i.test(address) &&
        !/@(?:[a-z0-9-]+\.)?demo\.test$/i.test(address) &&
        !/@example\.(com|org)$/i.test(address) &&
        address !== "you@company.com"
    );
  record(emails.length === 0, "bundle has no real e-mail address", emails.slice(0, 3).join(", "));

  // Requests that leave the page: only a relative path is allowed.
  const absoluteFetch = [...text.matchAll(/fetch\(\s*["'`](https?:\/\/[^"'`]+)/g)].map((m) => m[1]);
  record(absoluteFetch.length === 0, "bundle has no absolute fetch", absoluteFetch.slice(0, 2).join(", "));

  const realNames = ["Muhammad Ashar", "Northwind Traders", "hackathon-final"];
  for (const name of realNames) {
    record(!text.includes(name), `bundle has no real name (${name})`);
  }

  // No host may survive in the demo build. A font, a documentation link or a
  // w3.org namespace is the whole allowlist; everything else fails the gate.
  const urls = [...text.matchAll(/https?:\/\/[^\s"'`)<\]]+/g)].map((match) => match[0]);
  const allowedUrls = [
    /^https?:\/\/(www\.)?w3\.org\//i,
    /^https:\/\/reactjs\.org\//i,
    /^https:\/\/reactrouter\.com\//i,
    /^https:\/\/redux(-toolkit)?\.js\.org\//i,
    /^https:\/\/github\.com\//i,
    /^https:\/\/bit\.ly\//i,
    // The demo's WhatsApp share buttons only build a wa.me link.
    /^https:\/\/wa\.me\//i,
  ];
  const unexpectedUrls = [
    ...new Set(urls.filter((url) => !allowedUrls.some((pattern) => pattern.test(url)))),
  ];
  record(
    unexpectedUrls.length === 0,
    "every URL in the bundle is a font, a documentation link or w3.org",
    unexpectedUrls.slice(0, 4).join(", ")
  );

  const forbiddenHosts = [
    [/onrender\.com/i, "onrender.com"],
    [/railway\.app/i, "railway.app"],
    [/8x8\.vc/i, "8x8.vc"],
    [/https?:\/\/localhost/i, "a localhost URL"],
    [/https?:\/\/127\.0\.0\.1/i, "a 127.0.0.1 URL"],
    [/VITE_API/, "VITE_API"],
  ];
  for (const [pattern, label] of forbiddenHosts) {
    record(!pattern.test(text), `bundle has no ${label}`);
  }
}

/* --------------------------------------------------------------- 3. browser */
const CHROME =
  process.env.CHROME_PATH ||
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((path) => existsSync(path));

const routes = {
  admin: [
    "/dashboard", "/employees", "/attendance", "/leave/requests", "/payroll",
    "/announcements", "/meetings", "/admin/organization", "/admin/users",
    "/admin/payroll-rules", "/me/attendance", "/me/payslips", "/me/profile", "/admin/audit",
    "/expiring", "/roster", "/monthly-reports", "/monthly-reports/print",
  ],
  hr: [
    "/dashboard", "/employees", "/attendance", "/leave/requests", "/payroll",
    "/announcements", "/meetings", "/me/attendance", "/me/leave", "/me/payslips",
    "/me/profile", "/expiring", "/roster", "/monthly-reports",
  ],
  employee: [
    "/dashboard", "/announcements", "/meetings", "/me/attendance", "/me/leave",
    "/me/payslips", "/me/profile",
  ],
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".bin": "application/octet-stream",
  ".webmanifest": "application/manifest+json",
};

const serve = async () => {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    let file = join(dist, decodeURIComponent(url.pathname));
    try {
      if (!existsSync(file) || (await stat(file)).isDirectory()) file = join(dist, "index.html");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404).end("not found");
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { server, port: server.address().port };
};

if (!CHROME) {
  record(false, "a Chrome binary is available for the browser gate");
} else if (existsSync(dist)) {
  const puppeteer = (await import("puppeteer-core")).default;
  const { server, port } = await serve();
  const origin = `http://127.0.0.1:${port}`;
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const blocked = new Set();
  const consoleErrors = [];

  try {
    for (const region of ["west", "gulf"]) {
      for (const role of ["admin", "hr", "employee"]) {
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 900 });
        await page.setRequestInterception(true);
        page.on("request", (request) => {
          const url = request.url();
          if (url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:")) {
            request.continue().catch(() => {});
          } else {
            blocked.add(url);
            request.abort().catch(() => {});
          }
        });
        page.on("console", (message) => {
          if (message.type() === "error") consoleErrors.push(`${role}/${region}: ${message.text()}`);
        });
        page.on("pageerror", (error) => consoleErrors.push(`${role}/${region}: ${error.message}`));

        // A fresh browser state per role: the demo remembers the session.
        await page.goto(`${origin}/login?region=${region}`, { waitUntil: "networkidle0" });
        await page.evaluate(() => {
          localStorage.clear();
          sessionStorage.clear();
        });
        await page.goto(`${origin}/login?region=${region}`, { waitUntil: "networkidle0" });
        await page.click(`[data-demo-role="${role}"]`);
        await page.waitForFunction(() => location.pathname === "/dashboard", { timeout: 20000 });

        // The banner, the presenter tools and the sample downloads are wired in
        // by scripts/wiring.mjs, not by MAIN. Prove they are on the page.
        if (role === "admin") {
          const banner = await page
            .waitForSelector("[data-demo-banner]", { timeout: 15000 })
            .then((node) => node.evaluate((element) => element.innerText))
            .catch(() => "");
          record(
            banner.includes("People Workspace demo with sample data"),
            `the demo banner renders in ${region}`,
            banner.slice(0, 60)
          );
          record(
            Boolean(await page.$('[aria-label="Demo tools"]')),
            `the demo tools are in the top bar in ${region}`
          );
          await page.goto(`${origin}/attendance?region=${region}`, { waitUntil: "networkidle0" });
          const samples = await page
            .waitForFunction(() => document.body.innerText.includes("Attendance CSV (this month)"), {
              timeout: 15000,
            })
            .then(() => true)
            .catch(() => false);
          record(samples, `the sample downloads render in ${region}`);
        }

        const broken = [];
        for (const route of routes[role]) {
          await page.goto(`${origin}${route}?region=${region}`, { waitUntil: "networkidle0" });
          const text = await page.evaluate(() => document.body.innerText);
          const denied = /you do not have permission|something went wrong|failed to load/i.test(text);
          if (denied || text.trim().length < 40) broken.push(route);
        }
        record(
          broken.length === 0,
          `screens load for ${role} in ${region}`,
          broken.join(", ") || `${routes[role].length} routes`
        );
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  record(consoleErrors.length === 0, "no console errors", consoleErrors.slice(0, 3).join(" | "));
  record(blocked.size === 0, "no request leaves the page", [...blocked].slice(0, 3).join(" | "));
}

/* ------------------------------------------------------- 4. the demo flow */
// The strongest gate: the production build, every request outside it blocked,
// every role in both regions signs in, opens every sidebar screen, writes once,
// reloads and still sees the change, then signs out.
if (CHROME && existsSync(dist)) {
  const puppeteer = (await import("puppeteer-core")).default;
  const {
    runCurrencyFlow,
    runCurrencyUrlOption,
    runDemoFlow,
  } = await import("./demoFlow.mjs");
  const { server, port } = await serve();
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const flow = await runDemoFlow({
      origin: `http://127.0.0.1:${port}`,
      browser,
    });

    for (const scenario of flow.results) {
      const passed =
        !scenario.error &&
        scenario.broken?.length === 0 &&
        scenario.writeOk &&
        scenario.session &&
        scenario.loggedOut &&
        scenario.redirected;
      record(
        passed,
        `${scenario.role} in ${scenario.region}: every screen, one write, reload, sign out`,
        scenario.error ??
          `${scenario.screens} screens, ${scenario.write}, session=${scenario.session}, logout=${scenario.loggedOut}`
      );
    }
    record(flow.blocked.length === 0, "the demo makes no request outside itself", flow.blocked.slice(0, 3).join(" | "));
    record(flow.errors.length === 0, "the demo flow has no failed request or console error", flow.errors.slice(0, 3).join(" | "));
    record(
      String(flow.guard.fetch).includes("DEMO_UNSUPPORTED") && flow.guard.xhr === "blocked",
      "the safety net blocks a fetch and an XHR to another origin",
      JSON.stringify(flow.guard)
    );

    // Currency: the region's own default (USD west, AED gulf), then AED and KWD
    // through the real settings
    // control, carried into the dashboard, a run, a PDF and a CSV, in both
    // languages and widths and in both themes.
    const currency = await runCurrencyFlow({ origin: `http://127.0.0.1:${port}`, browser });
    for (const scenario of currency.results) {
      const passed =
        !scenario.error &&
        scenario.defaults &&
        scenario.noStale &&
        scenario.setAed &&
        scenario.aed &&
        scenario.setKwd &&
        scenario.kwd &&
        scenario.tools &&
        scenario.arabic &&
        scenario.phone &&
        scenario.dark &&
        scenario.english;
      record(
        passed,
                    `${scenario.region}: ${scenario.region === "gulf" ? "AED" : "USD"} default, AED and KWD in dashboard, run, PDF and CSV (AR/EN, 375/1280, light/dark); no stale codes`,
        scenario.error ??
          `default ${scenario.defaultDetail}; AED ${scenario.aedDetail}; KWD ${scenario.kwdDetail}; ${scenario.phoneDetail ?? ""}; stale=${scenario.staleDetail || "none"}; menu=${scenario.tools}`
      );
    }
    record(
      currency.blocked.length === 0,
      "changing currency never reaches another host",
      currency.blocked.slice(0, 3).join(" | ")
    );
    record(
      currency.errors.length === 0,
      "the currency flow has no failed request or console error",
      currency.errors.slice(0, 3).join(" | ")
    );
    const urlOption = await runCurrencyUrlOption({
      origin: `http://127.0.0.1:${port}`,
      browser,
    });
    record(
      urlOption.ok &&
        !urlOption.address.includes("currency=") &&
        urlOption.errors.length === 0,
      "?currency=AED presets the visit and leaves the address bar",
      `${urlOption.detail}; address=${urlOption.address || "(empty)"}`
    );
  } finally {
    await browser.close();
    server.close();
  }
}

/* ------------------------------------------------------------------ 5. tests */
runNode(["--import", "./scripts/register-alias.mjs", "--test"], "demo tests");

console.log(`\n${failures.length === 0 ? "check: all gates passed" : `check: ${failures.length} gate(s) failed`}`);
if (failures.length) {
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
