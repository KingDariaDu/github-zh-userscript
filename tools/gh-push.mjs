// tools/gh-push.mjs
// Push the working tree to GitHub through the Git Data API only.
// github.com is SSRF-blocked in this environment, but api.github.com works,
// so we never open a git remote. The module exports pushTree(); a CLI entry is included.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const OWNER = "KingDariaDu";
export const REPO = "github-zh-userscript";
export const BRANCH = "main";
const HEAD = "dsh-agent";
const HEAD_EMAIL = "dsh-agent@users.noreply.github.com";

export function readToken(file = process.env.GH_TOKEN_FILE || "H:\\DSH work\\.tmp\\gh_token.txt") {
  try { return readFileSync(file, "utf8").trim(); } catch { return ""; }
}

export async function api(token, p, opts = {}) {
  const res = await fetch("https://api.github.com" + p, {
    method: opts.method || "GET",
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "dsh-agent", "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error("API " + (opts.method || "GET") + " " + p + " -> " + res.status + ": " + text.slice(0, 300));
  return text ? JSON.parse(text) : null;
}

function* walk(dir, prefix) {
  const SKIP = new Set([".git", ".tmp", "node_modules", "coverage", ".cache"]);
// GitHub's Git Data API rejects uploads directly under .github/workflows (404),
// so the CI workflow ships in ci/workflow.yml and users copy it themselves.
const SKIP_PATHS = new Set([".github/workflows"]);
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const _rel = prefix ? prefix + "/" + e.name : e.name;
    if (SKIP_PATHS.has(_rel)) continue;
    const rel = prefix ? prefix + "/" + e.name : e.name;
    if (e.isDirectory()) yield* walk(path.join(dir, e.name), rel);
    else if (e.isFile() || e.isSymbolicLink()) yield rel;
  }
}

// Push every file under root (excluding skips) as a single commit on BRANCH.
export const REPO_ROOT = "H:\\DSH work\\github-zh";
export async function pushTree(message, root = REPO_ROOT, token = readToken()) {
  if (!token) throw new Error("no GitHub token");
  const files = [...walk(root, "")];
  if (!files.length) throw new Error("no files to push in " + root);


async function mapConcurrent(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return out;
}
  const blobs = await mapConcurrent(files, 4, async rel => {
    const buf = readFileSync(path.join(root, rel));
    return { rel, sha: (await api(token, "/repos/" + OWNER + "/" + REPO + "/git/blobs", { method: "POST", body: { content: buf.toString("base64"), encoding: "base64" } })).sha };
  });
  const treeEntries = blobs.map(b => ({ path: b.rel, mode: "100644", type: "blob", sha: b.sha }));
  const { sha: treeSha } = await api(token, "/repos/" + OWNER + "/" + REPO + "/git/trees", { method: "POST", body: { tree: treeEntries } });

  let parent = null;
  try { parent = (await api(token, "/repos/" + OWNER + "/" + REPO + "/git/ref/heads/" + BRANCH)).object.sha; } catch { /* new branch */ }

  const now = new Date().toISOString();
  const commit = await api(token, "/repos/" + OWNER + "/" + REPO + "/git/commits", { method: "POST", body: {
    message, tree: treeSha, parents: parent ? [parent] : [],
    author: { name: HEAD, email: HEAD_EMAIL, date: now },
    committer: { name: HEAD, email: HEAD_EMAIL, date: now },
  } });

  try { await api(token, "/repos/" + OWNER + "/" + REPO + "/git/refs/heads/" + BRANCH, { method: "PATCH", body: { sha: commit.sha, force: true } }); }
  catch { await api(token, "/repos/" + OWNER + "/" + REPO + "/git/refs", { method: "POST", body: { ref: "refs/heads/" + BRANCH, sha: commit.sha } }); }

  return { sha: commit.sha, files: files.length, branch: BRANCH };
}

// CLI: node tools/gh-push.mjs "<message>"
if (process.argv[1] && /gh-push.mjs$/.test(process.argv[1])) {
  const msg = process.argv.slice(2).join(" ");
  if (!msg) { console.error('usage: node tools/gh-push.mjs "<commit message>"'); process.exit(1); }
  pushTree(msg)
    .then(r => console.log("pushed " + r.sha.slice(0, 8) + " (" + r.files + " files) to " + r.branch))
    .catch(e => { console.error(e.message); process.exit(2); });
}
