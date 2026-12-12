// tools/validate-terms.mjs
// CI entry point for term-file validation. Delegates to meta/validate.mjs so the
// schema rules live in exactly one place (design principle 8/9: no duplicated validators).
// Usage: node tools/validate-terms.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const r = spawnSync(process.execPath, [path.join(ROOT, "meta", "validate.mjs")], {
  cwd: ROOT,
  stdio: "inherit",
});
process.exit(r.status === null ? 1 : r.status);
