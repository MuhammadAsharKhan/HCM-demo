// Windows resolves `@/Components/ui/Button` to an existing file; Linux does not.
// This walks every import in the synced UI and the demo's own code and reports
// any path that only exists with different capitalisation, which is what a
// Vercel (Linux) build rejects.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "..");
const app = join(root, "src", "app");
const demo = join(root, "src", "demo");
const extensions = ["", ".js", ".jsx", "/index.js", "/index.jsx"];

const walk = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
};

// Exact-case existence: compare every segment against the directory listing.
const exactExists = (target) => {
  const parts = relative(root, target).split(sep).filter(Boolean);
  let current = root;
  for (const part of parts) {
    if (!existsSync(current)) return false;
    const entries = readdirSync(current);
    if (!entries.includes(part)) return false;
    current = join(current, part);
  }
  return existsSync(current) && !statSync(current).isDirectory();
};

const problems = [];
for (const file of [...walk(app), ...walk(demo)]) {
  const body = readFileSync(file, "utf8");
  for (const match of body.matchAll(/(?:from|import)\s+"([^"]+)"/g)) {
    const spec = match[1];
    // Mirror the alias table in vite.config.js, in order.
    let base = null;
    if (/^@\/pages\/Login(\.jsx)?$/.test(spec)) base = join(demo, "Login.jsx");
    else if (spec.startsWith("@/components/demo/")) base = join(demo, "components", spec.slice("@/components/demo/".length));
    else if (spec === "@/api/demoExports.api") base = join(demo, "demoExports.api.js");
    else if (spec.startsWith("@/demo/")) base = join(demo, spec.slice("@/demo/".length));
    else if (spec.startsWith("@/")) base = join(app, spec.slice(2));
    else if (spec.startsWith(".")) base = resolve(dirname(file), spec);
    if (!base) continue;

    const resolved = extensions.map((suffix) => `${base}${suffix}`).find((candidate) => existsSync(candidate));
    if (!resolved) {
      problems.push(`${relative(root, file).split(sep).join("/")} -> ${spec} (not found)`);
      continue;
    }
    if (!exactExists(resolved)) {
      problems.push(
        `${relative(root, file).split(sep).join("/")} -> ${spec} (case differs from ${relative(root, resolved).split(sep).join("/")})`
      );
    }
  }
}

console.log(`import case: ${problems.length} problem(s)`);
for (const problem of problems) console.log(`  ${problem}`);
process.exit(problems.length ? 1 : 0);
