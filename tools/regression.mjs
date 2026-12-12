// tools/regression.mjs
// 真实页面回归测试：在无头 DOM 里构造 GitHub 典型结构（导航、文件树、README、relative-time），
// 跑组装后的 engine 逻辑，断言：
//  1. 导航文本被翻译
//  2. aria-label 被翻译
//  3. 代码区 / 文件树 / markdown-body 不翻
//  4. input value 不被改（React 安全）
//  5. relative-time 被翻译
// 无 jsdom 依赖，用 test/dom-shim.mjs 的极简 DOM。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Element, TextNode, Document } from "../test/dom-shim.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// 从组装产物提取 dict 和 engine 逻辑？组装产物是 IIFE 直接跑，无法 import。
// 所以这里直接 import 源码 engine + util（与组装产物同源），并构造模拟 DOM。
import { GithubZhEngine } from "../src/engine.mjs";
import { buildDict } from "../src/util.mjs";

const core = JSON.parse(readFileSync(path.join(ROOT, "terms/core/zh-CN.json"), "utf8"));
const adv = JSON.parse(readFileSync(path.join(ROOT, "terms/advanced/zh-CN.json"), "utf8"));
const dict = buildDict({ ...core.terms, ...adv.terms });
const aria = { ...(core.aria || {}), ...(adv.aria || {}) };

const engine = new GithubZhEngine({ dict, aria });

// 构造模拟 GitHub 页面
const body = new Element("body");

// 1. 顶部导航
const nav = new Element("nav");
nav.setAttribute("aria-label", "Global");
body.appendChild(nav);
const homeLink = new Element("a");
homeLink.appendChild(new TextNode("Home"));
nav.appendChild(homeLink);
const prLink = new Element("a");
prLink.setAttribute("aria-label", "Pull requests");
nav.appendChild(prLink);

// 2. 搜索框（placeholder）
const search = new Element("input");
search.setAttribute("type", "text");
search.setAttribute("placeholder", "Search or jump to...");
body.appendChild(search);

// 3. 提交按钮（input value）
const submit = new Element("input");
submit.setAttribute("type", "submit");
submit.setAttribute("value", "Sign in");
body.appendChild(submit);

// 4. 文件树（不翻）
const tree = new Element("div");
tree.setAttribute("class", "js-navigation-container");
tree.appendChild(new TextNode("Pull requests")); // 文件名，不应翻
body.appendChild(tree);

// 5. markdown-body（不翻）
const md = new Element("div");
md.setAttribute("class", "markdown-body");
md.appendChild(new TextNode("Sign in"));
body.appendChild(md);

// 6. pre 代码（不翻）
const pre = new Element("pre");
pre.appendChild(new TextNode("Sign in"));
body.appendChild(pre);

// 7. relative-time
const rt = new Element("relative-time");
rt.setAttribute("datetime", "2026-12-12T10:00:00Z");
body.appendChild(rt);

// 8. 用户内容 input value（受控，不翻）
const controlled = new Element("input");
controlled.setAttribute("type", "text");
controlled.setAttribute("value", "Sign in");
body.appendChild(controlled);

// 跑引擎
engine.process([body]);

// 相对时间（独立通道）
import { translateAllRelativeTimes } from "../src/time.mjs";
// translateAllRelativeTimes 需要 document；这里直接调 formatRelative 模拟
import { formatRelative } from "../src/time.mjs";
const rtText = formatRelative(rt.getAttribute("datetime"));
if (rtText) rt.textContent = rtText;

// 断言
console.log("1. 导航 'Home' 翻译:", homeLink.textContent);
assert.equal(homeLink.textContent, "主页");
console.log("2. aria-label 'Pull requests' 翻译:", prLink.getAttribute("aria-label"));
assert.equal(prLink.getAttribute("aria-label"), "拉取请求");
console.log("3. 搜索 placeholder 翻译:", search.getAttribute("placeholder"));
assert.match(search.getAttribute("placeholder"), /搜索/);
console.log("4. 提交按钮 value 翻译:", submit.getAttribute("value"));
assert.equal(submit.getAttribute("value"), "登录");
console.log("5. 文件树 'Pull requests' 不翻:", tree.textContent);
assert.equal(tree.textContent, "Pull requests");
console.log("6. markdown-body 'Sign in' 不翻:", md.textContent);
assert.equal(md.textContent, "Sign in");
console.log("7. pre 代码 'Sign in' 不翻:", pre.textContent);
assert.equal(pre.textContent, "Sign in");
console.log("8. 受控 input value 不翻:", controlled.getAttribute("value"));
assert.equal(controlled.getAttribute("value"), "Sign in");
console.log("9. relative-time 已翻译:", rt.textContent);
assert.match(rt.textContent, /前|后/);

console.log("\n✅ 回归测试全部通过。翻译统计:", JSON.stringify(engine.stats));
