// Copies the real UI out of MAIN into this repository.
//
//   npm run sync:ui                      uses sync.config.json
//   HCM_DEMO_MAIN=/path/to/MAIN npm run sync:ui
//
// What it does:
//   MAIN/client/src      -> src/app        (components, pages, hooks, styles, i18n, routes)
//   MAIN/client/public   -> public         (fonts, brand assets, face models)
//   MAIN/client/tailwind.config.js, postcss.config.js -> repo root
//   then scripts/wiring.mjs adds the demo's banner, presenter tools, role switch
//   and sample-download buttons to the copies
//
// What it refuses to copy: server code, .env files, secrets, the real API
// client (src/api/http.js), the sign-in page and anything under a demo path. The
// API client is generated instead, wired to src/demo/mockApi. The sign-in page is
// left to src/demo/Login.jsx through the `@/pages/Login` alias.
//
// The copy is idempotent: files under src/app and public that no longer exist
// in MAIN are deleted, so a removed screen disappears here too.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { patches } from "./wiring.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const config = JSON.parse(readFileSync(resolve(root, "sync.config.json"), "utf8"));

const mainPath = resolve(root, process.env.HCM_DEMO_MAIN || config.mainPath || "../HCM");

const fail = (message) => {
  console.error(`sync:ui: ${message}`);
  process.exit(1);
};

if (!existsSync(resolve(mainPath, config.app))) {
  fail(`MAIN was not found at ${mainPath}. Set HCM_DEMO_MAIN or edit sync.config.json.`);
}

// Reproducible snapshots only: a dirty MAIN cannot be pinned to a commit.
let gitStatus = "";
try {
  gitStatus = execFileSync("git", ["status", "--porcelain"], {
    cwd: mainPath,
    encoding: "utf8",
  }).trim();
} catch {
  fail(`${mainPath} is not a git checkout, so a snapshot cannot be pinned.`);
}
if (gitStatus) {
  fail(
    `MAIN has uncommitted changes, so this snapshot would not be reproducible. Commit them first.\n` +
      gitStatus
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n")
  );
}
const mainCommit = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: mainPath,
  encoding: "utf8",
}).trim();

const sourceRoot = resolve(mainPath, config.app);
const publicRoot = resolve(mainPath, config.public);
const appOut = resolve(root, "src", "app");
const publicOut = resolve(root, "public");

// Demo-owned paths inside the copied tree. They are skipped, and any file the
// demo owns stays out of the copy even if MAIN has a file at that path.
const skip = ["api/http.js", "main.jsx", "pages/Login.jsx", "demo", "components/demo"];

const isSkipped = (relPath) => {
  const normal = relPath.split(sep).join("/");
  return skip.some((entry) => normal === entry || normal.startsWith(`${entry}/`));
};

// Only what the UI needs; secrets and server files can never match.
const ALLOWED = /\.(js|jsx|css|json|svg|png|jpe?g|webp|gif|woff2?|ttf|otf|md|bin|webmanifest|txt)$/i;

const walk = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && ALLOWED.test(entry.name)) out.push(full);
  }
  return out;
};

const copyTree = (fromDir, toDir) => {
  if (!existsSync(fromDir)) return { written: [], removed: [] };
  const written = [];
  const keep = new Set();

  for (const file of walk(fromDir)) {
    const relPath = relative(fromDir, file);
    if (isSkipped(relPath)) continue;
    const target = join(toDir, relPath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(file));
    keep.add(relPath.split(sep).join("/"));
    written.push(relPath.split(sep).join("/"));
  }

  const removed = [];
  const prune = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const relPath = relative(toDir, full).split(sep).join("/");
      if (entry.isDirectory()) {
        prune(full);
        if (readdirSync(full).length === 0) rmSync(full, { recursive: true });
      } else if (!keep.has(relPath)) {
        rmSync(full);
        removed.push(relPath);
      }
    }
  };
  prune(toDir);

  return { written, removed };
};

const app = copyTree(sourceRoot, appOut);

// MAIN must never carry demo code again. Any `DEMO_MODE` or `@/demo/` import in
// the copied tree means a demo module moved back into the real client.
const demoLeaks = app.written.filter((relPath) => {
  if (![".js", ".jsx", ".css"].some((suffix) => relPath.endsWith(suffix))) return false;
  const body = readFileSync(join(appOut, relPath), "utf8");
  return /\bDEMO_MODE\b|@\/demo\/|components\/demo\//.test(body);
});
if (demoLeaks.length) {
  fail(
    `MAIN still contains demo code (it must not):\n` +
      demoLeaks.map((relPath) => `  ${relPath}`).join("\n")
  );
}

// The demo's own wiring, applied to the copies. Each patch must match exactly
// once, so a change in MAIN breaks the sync loudly instead of silently dropping
// the banner, the presenter tools or the sample downloads.
const applyWiring = () => {
  const touched = new Set();
  patches.forEach((patch, index) => {
    const file = join(appOut, patch.file);
    if (!existsSync(file)) fail(`wiring patch ${index + 1}: ${patch.file} is not in the synced tree`);
    const raw = readFileSync(file, "utf8");
    const eol = raw.includes("\r\n") ? "\r\n" : "\n";
    const text = raw.replace(/\r\n/g, "\n");
    const expected = patch.count ?? 1;
    const found = text.split(patch.find).length - 1;
    if (found !== expected) {
      fail(
        `wiring patch ${index + 1} (${patch.file}) matched ${found} time(s), expected ${expected}. ` +
          `Update scripts/wiring.mjs for the current MAIN code.`
      );
    }
    writeFileSync(file, text.split(patch.find).join(patch.replace).replace(/\n/g, eol));
    touched.add(patch.file);
  });
  return [...touched].sort();
};

const wiredFiles = applyWiring();

const pub = copyTree(publicRoot, publicOut);

// The demo stubs face enrolment, so the recognition models are dead weight
// (about 6.5 MB). Deleting them here keeps the next sync from copying them
// back in, and removes them from the recorded snapshot too.
const FACE_MODELS_DIR = "models";
if (existsSync(join(publicOut, FACE_MODELS_DIR))) {
  rmSync(join(publicOut, FACE_MODELS_DIR), { recursive: true, force: true });
  pub.written = pub.written.filter(
    (relPath) => relPath !== FACE_MODELS_DIR && !relPath.startsWith(`${FACE_MODELS_DIR}/`)
  );
  pub.removed.push(`${FACE_MODELS_DIR}/ (face enrolment is stubbed in the demo)`);
}

// The tailwind and postcss configuration travel with the UI, so a token change
// in MAIN reaches the demo on the next sync.
for (const file of ["tailwind.config.js", "postcss.config.js"]) {
  const from = resolve(mainPath, "client", file);
  if (existsSync(from)) writeFileSync(resolve(root, file), readFileSync(from));
}

// The demo's API client, generated rather than copied. It matches the real
// module's contract (a default axios instance plus refreshSession); the mock
// adapter is attached by src/demo/installDemo.js before the first render.
const httpShim = `// Generated by scripts/sync-ui.mjs. Do not edit: run \`npm run sync:ui\`.
//
// The real client (\`client/src/api/http.js\` in MAIN) is never copied here. The
// demo's client has the same surface, but every request is answered in the
// browser by src/demo/httpClient.js: no axios, no base URL, no transport.
import demoHttp from "../../demo/httpClient.js";

export const refreshSession = () =>
  demoHttp.post("/auth/refresh").then((response) => response.data.data);

export default demoHttp;
`;
mkdirSync(resolve(appOut, "api"), { recursive: true });
writeFileSync(resolve(appOut, "api", "http.js"), httpShim);

// The API export inventory the parity gate compares the mock against.
const apiDir = resolve(appOut, "api");
const apiExports = {};
for (const file of readdirSync(apiDir).sort()) {
  if (!file.endsWith(".api.js")) continue;
  const body = readFileSync(resolve(apiDir, file), "utf8");
  const names = [
    ...body.matchAll(/^export (?:const|function|async function)\s+([A-Za-z0-9_]+)/gm),
  ]
    .map((match) => match[1])
    .sort();
  apiExports[file] = names;
}

// A hash over every copied path and its content, so a hand edit in src/app is
// visible and the snapshot can be compared across machines.
const hash = createHash("sha256");
for (const relPath of [...app.written, ...pub.written].sort()) {
  const base = app.written.includes(relPath) ? appOut : publicOut;
  hash.update(`${relPath}\n`);
  hash.update(readFileSync(join(base, relPath)));
  hash.update("\n");
}

const sync = {
  // Relative to this repo, so a public SYNC.json never records the machine layout.
  mainPath: relative(root, mainPath).split(sep).join("/") || ".",
  mainCommit,
  syncedAt: new Date().toISOString(),
  fileCount: app.written.length + pub.written.length,
  hash: hash.digest("hex"),
  wiring: { patches: patches.length, files: wiredFiles },
  apiExports,
  mockExports: [
    "demoAdapter",
    "demoHasRoute",
    "demoNotSupportedCode",
    "demoRouteCount",
    "forbidden",
    "handleDemoRequest",
    "unauthorized",
  ],
};

writeFileSync(resolve(root, "SYNC.json"), `${JSON.stringify(sync, null, 2)}\n`);

console.log(
  `sync:ui: copied ${app.written.length} app files and ${pub.written.length} public files from ${mainCommit.slice(0, 7)}`
);
if (app.removed.length) console.log(`sync:ui: removed ${app.removed.length} stale app files`);
if (pub.removed.length) console.log(`sync:ui: removed ${pub.removed.length} stale public files`);
console.log(
  `sync:ui: applied ${patches.length} demo wiring patches to ${wiredFiles.length} files`
);
console.log(`sync:ui: hash ${sync.hash.slice(0, 16)} written to SYNC.json`);
