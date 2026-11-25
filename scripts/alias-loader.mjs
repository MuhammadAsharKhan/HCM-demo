// Resolve hook so `node --test` understands the two aliases Vite uses.
import { existsSync } from "node:fs";
import { join, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolvePath(import.meta.dirname, "..");

// `@/demo/...` must win over `@/...`, exactly like the alias order in vite.config.js.
const prefixes = [
  ["@/components/demo/", join(root, "src", "demo", "components")],
  ["@/api/demoExports.api", join(root, "src", "demo")],
  ["@/pages/Login", join(root, "src", "demo")],
  ["@/demo/", join(root, "src", "demo")],
  ["@/", join(root, "src", "app")],
];

const withExtension = (base) => {
  const candidates = [
    base,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.json`,
    join(base, "index.js"),
    join(base, "index.jsx"),
  ];
  return candidates.find((candidate) => existsSync(candidate) && !candidate.endsWith("/"));
};

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@/api/demoExports.api") {
    return nextResolve(pathToFileURL(join(root, "src", "demo", "demoExports.api.js")).href, context);
  }
  if (specifier === "@/pages/Login") {
    return nextResolve(pathToFileURL(join(root, "src", "demo", "Login.jsx")).href, context);
  }
  for (const [prefix, base] of prefixes) {
    if (!specifier.startsWith(prefix)) continue;
    const rest = specifier.slice(prefix.length);
    const found = withExtension(join(base, rest));
    if (found) return nextResolve(pathToFileURL(found).href, context);
  }
  return nextResolve(specifier, context);
}
