// meta/validate.mjs
// Zero-dependency CI validation for the term files.
// Checks: (1) JSON parses; (2) structural schema (lang/tier/terms); (3) term key/type rules;
// (4) cross-file duplicate-key conflicts (same key translated differently); (5) term count floor.
// Exits 0 on success, 1 on any failure. Run with the real Node: node meta/validate.mjs
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

function readJson(rel) {
  const p = path.join(ROOT, rel);
  try {
    return { rel, data: JSON.parse(readFileSync(p, "utf8")) };
  } catch (e) {
    errors.push(rel + ": 无法解析 JSON - " + e.message);
    return null;
  }
}

// --- collect all term files ---
const termFiles = [];
for (const tier of ["core", "advanced"]) {
  const dir = path.join(ROOT, "terms", tier);
  if (!existsSync(dir)) { errors.push("terms/" + tier + "/ 目录不存在"); continue; }
  for (const f of readdirSync(dir)) {
    if (f.endsWith(".json") && f !== "_meta.json") termFiles.push("terms/" + tier + "/" + f);
  }
}
if (!termFiles.length) errors.push("未找到任何词条文件");

const loaded = termFiles.map(readJson).filter(Boolean);

// --- structural schema (hand-rolled subset of meta/schema.json) ---
const REQUIRED = ["lang", "tier", "terms"];
const LANGS = new Set(["zh-CN", "zh-TW", "en"]);
const TIERS = new Set(["core", "advanced"]);
for (const { rel, data } of loaded) {
  for (const k of REQUIRED) if (!(k in data)) errors.push(rel + ": 缺少字段 '" + k + "'");
  if (data.lang !== undefined && !LANGS.has(data.lang)) errors.push(rel + ": lang 必须是 " + [...LANGS].join("/") + "，得到 " + data.lang);
  if (data.tier !== undefined && !TIERS.has(data.tier)) errors.push(rel + ": tier 必须是 " + [...TIERS].join("/") + "，得到 " + data.tier);
  if (data.terms !== undefined && (typeof data.terms !== "object" || Array.isArray(data.terms) || data.terms === null))
    errors.push(rel + ": terms 必须是对象");
  if (data.terms) {
    for (const [k, v] of Object.entries(data.terms)) {
      if (!k.trim()) errors.push(rel + ": 存在空字符串键");
      if (typeof v !== "string" || v.length === 0) errors.push(rel + ": 词条 '" + k + "' 的值必须是非空字符串");
    }
  }
  // term-file dir must match declared tier
  const dirTier = rel.split("/")[1];
  if (data.tier && dirTier !== data.tier) errors.push(rel + ": tier 字段 '" + data.tier + "' 与目录 '" + dirTier + "' 不一致");
}

// --- conflict detection: same key translated differently across files ---
const seen = new Map(); // key -> { val, files:Set }
for (const { rel, data } of loaded) {
  for (const [k, v] of Object.entries(data.terms || {})) {
    if (!seen.has(k)) seen.set(k, { val: v, files: new Set([rel]) });
    else {
      const s = seen.get(k);
      s.files.add(rel);
      if (s.val !== v) errors.push("冲突: '" + k + "' 在 " + s.val + " 与 " + v + "（" + [...s.files].join(", ") + "）不同译法");
    }
  }
}

// --- count floor ---
const coreCount = loaded.filter(x => x.data.tier === "core").reduce((n, x) => n + Object.keys(x.data.terms || {}).length, 0);
const totalCount = loaded.reduce((n, x) => n + Object.keys(x.data.terms || {}).length, 0);
if (coreCount < 1) warnings.push("core 词条数 " + coreCount + "（当前 CI 仅要求 ≥1，正式验收后逐步提升）");

// --- _meta.json presence ---
for (const tier of ["core", "advanced"]) {
  const mp = path.join(ROOT, "terms", tier, "_meta.json");
  if (!existsSync(mp)) warnings.push("terms/" + tier + "/_meta.json 不存在");
  else {
    const m = readJson("terms/" + tier + "/_meta.json");
    if (m && (typeof m.data.source !== "string" || !m.data.source)) errors.push("terms/" + tier + "/_meta.json: 缺少 source 来源说明");
    if (m && (typeof m.data.official_terms !== "object" || m.data.official_terms === null)) errors.push("terms/" + tier + "/_meta.json: 缺少 official_terms（GitHub 官方术语对照）");
  }
}

// --- summary ---
console.log("验证 " + loaded.length + " 个词条文件，共 " + totalCount + " 条（core " + coreCount + " 条）");
for (const w of warnings) console.log("  [warn] " + w);
if (errors.length) {
  console.error("\nFAIL: " + errors.length + " 个错误");
  for (const e of errors) console.error("  [err] " + e);
  process.exit(1);
} else {
  console.log("OK: 全部通过");
}
