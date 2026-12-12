// test/terms.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const read = (p) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));
const norm = (s) => String(s).trim().toLowerCase().replace(/\xa0/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/\s{2,}/g, " ");

test("词条文件均为合法 JSON 且含必填字段", () => {
  for (const f of ["terms/core/zh-CN.json", "terms/advanced/zh-CN.json"]) {
    const t = read(f);
    assert.equal(t.lang, "zh-CN");
    assert.ok(t.tier);
    assert.ok(typeof t.terms === "object" && t.terms !== null);
  }
});

test("core 词条数量 >= 1500（迁移旧插件 + 官方补全）", () => {
  const core = read("terms/core/zh-CN.json");
  assert.ok(Object.keys(core.terms).length >= 1500, "core terms too few: " + Object.keys(core.terms).length);
});

test("词条值均为非空字符串", () => {
  for (const f of ["terms/core/zh-CN.json", "terms/advanced/zh-CN.json"]) {
    const t = read(f);
    for (const [k, v] of Object.entries(t.terms)) {
      assert.ok(typeof v === "string" && v.trim().length > 0, f + " 词条 '" + k + "' 值非法: " + JSON.stringify(v));
    }
  }
});

test("无重复归一化 key 冲突", () => {
  // 每个文件内部：同一归一化 key 不能映射到两个不同译文
  for (const f of ["terms/core/zh-CN.json", "terms/advanced/zh-CN.json"]) {
    const t = read(f);
    const seen = new Map();
    for (const [k, v] of Object.entries(t.terms)) {
      const nk = norm(k);
      if (seen.has(nk) && seen.get(nk) !== v) {
        assert.fail(f + " 冲突: " + nk + " -> '" + seen.get(nk) + "' vs '" + v + "'");
      }
      seen.set(nk, v);
    }
  }
  // core/advanced 之间：advanced 的官方术语可以覆盖 core，但归一化 key 不能指向不同译文
  const core = read("terms/core/zh-CN.json");
  const adv = read("terms/advanced/zh-CN.json");
  const coreNorm = new Map();
  for (const [k, v] of Object.entries(core.terms)) coreNorm.set(norm(k), v);
  for (const [k, v] of Object.entries(adv.terms)) {
    const nk = norm(k);
    if (coreNorm.has(nk)) {
      // advanced 优先，但值必须相同（我们已保证官方术语一致）
      if (coreNorm.get(nk) !== v) {
        assert.fail("core/advanced 冲突: " + nk + " -> '" + coreNorm.get(nk) + "' vs '" + v + "'");
      }
    }
  }
});
