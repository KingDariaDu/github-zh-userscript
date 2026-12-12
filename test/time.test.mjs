// test/time.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatRelative } from "../src/time.mjs";

const now = new Date("2026-12-12T12:00:00Z");

test("formatRelative: 秒", () => {
  const r = formatRelative("2026-12-12T11:59:30Z", now);
  assert.match(r, /秒前/);
});
test("formatRelative: 分钟", () => {
  const r = formatRelative("2026-12-12T11:55:00Z", now);
  assert.match(r, /分钟前/);
});
test("formatRelative: 小时", () => {
  const r = formatRelative("2026-12-12T10:00:00Z", now);
  assert.match(r, /小时前/);
});
test("formatRelative: 天（昨天）", () => {
  const r = formatRelative("2026-12-11T12:00:00Z", now);
  assert.match(r, /昨天/);
});
test("formatRelative: 无效输入返回 null", () => {
  assert.equal(formatRelative("", now), null);
  assert.equal(formatRelative("not-a-date", now), null);
});
test("formatRelative: 未来时间", () => {
  const r = formatRelative("2026-12-12T13:00:00Z", now);
  assert.match(r, /后/);
});
