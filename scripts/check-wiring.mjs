// Preflight for `npm run sync:ui`: applies every wiring patch, in order, to
// MAIN and reports the exact patch and file when one no longer matches.
//
//   npm run check:wiring                 checks MAIN's committed HEAD
//   npm run check:wiring -- --rev=<sha>  checks another MAIN revision
//   HCM_DEMO_MAIN=/path/to/MAIN npm run check:wiring
//
// It reads a committed revision, not the working tree: sync:ui refuses a dirty
// MAIN anyway, so unrelated uncommitted work cannot make a current patch look
// stale. Each patch is applied in memory exactly as scripts/sync-ui.mjs applies
// it to the copy (same order, same count rule), so a patch that depends on text
// an earlier patch inserts is checked against that earlier patch's result.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { patches } from "./wiring.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const config = JSON.parse(readFileSync(resolve(root, "sync.config.json"), "utf8"));
const mainPath = resolve(root, process.env.HCM_DEMO_MAIN || config.mainPath || "../HCM");

const fail = (message) => {
  console.error(`check:wiring: ${message}`);
  process.exit(1);
};

const git = (...args) =>
  execFileSync("git", args, { cwd: mainPath, encoding: "utf8" });

const revArg = process.argv.find((arg) => arg.startsWith("--rev="));
const rev = revArg ? revArg.slice("--rev=".length) : "HEAD";

if (!existsSync(resolve(mainPath, config.app))) {
  fail(`MAIN was not found at ${mainPath}. Set HCM_DEMO_MAIN or edit sync.config.json.`);
}

let commit;
let dirty;
try {
  commit = git("rev-parse", "--short", rev).trim();
  dirty = git("status", "--porcelain").trim();
} catch {
  fail(`${mainPath} is not a git checkout, or it has no revision ${rev}.`);
}

// The patched files, as MAIN holds them in the checked revision. Only the files
// the patches touch are read, so the preflight stays fast.
const source = (file) => {
  try {
    return git("show", `${rev}:${config.app}/${file}`).replace(/\r\n/g, "\n");
  } catch {
    return null;
  }
};

const texts = new Map();
const where = (patch) => `${config.app}/${patch.file}`;

patches.forEach((patch, index) => {
  const label = `patch ${index + 1} (${where(patch)})`;

  if (!texts.has(patch.file)) {
    const text = source(patch.file);
    if (text === null) fail(`${label}: ${where(patch)} is not in MAIN ${commit}`);
    texts.set(patch.file, text);
  }

  const text = texts.get(patch.file);
  const expected = patch.count ?? 1;
  const found = text.split(patch.find).length - 1;
  if (found !== expected) {
    const applied = patches
      .slice(0, index)
      .filter((earlier) => earlier.file === patch.file).length;
    const hint = patch.find
      .split("\n")
      .map((line) => line.trim())
      .find(Boolean);
    fail(
      [
        `${label} no longer matches MAIN ${commit}: found ${found}, expected ${expected}` +
          `${applied ? `, after ${applied} earlier patch(es) in this file were applied` : ""}.`,
        `  It looks for ${patch.find.split("\n").length} line(s) starting with: ${hint}`,
        `  Later patches were not checked. Update scripts/wiring.mjs for the current MAIN code.`,
      ].join("\n")
    );
  }

  texts.set(patch.file, text.split(patch.find).join(patch.replace));
});

console.log(
  `check:wiring: ${patches.length} patches applied in order to MAIN ${commit} (${config.app}), all matched`
);
if (dirty) {
  console.log(
    `check:wiring: note: ${mainPath} has uncommitted changes; the check read ${rev}, not the working tree`
  );
}
