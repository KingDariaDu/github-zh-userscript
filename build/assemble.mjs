// build/assemble.mjs
// 组装单文件油猴用户脚本 github-zh.user.js。
// 策略：所有 src/*.mjs 拼进同一个 IIFE 作用域，删掉 import/export 关键字，
// 词条 JSON 内联 —— 输出零依赖、零外链 CDN 的单文件。
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VERSION = "1.1.0";

function read(p) { return readFileSync(path.join(ROOT, p), "utf8"); }

const core = JSON.parse(read("terms/core/zh-CN.json"));
const adv = JSON.parse(read("terms/advanced/zh-CN.json"));
const dict = { ...core.terms, ...adv.terms };
const aria = { ...(core.aria || {}), ...(adv.aria || {}) };

function stripEsm(src, file) {
  return src
    .split("\n")
    .map(line => {
      const t = line.trim();
      if (t.startsWith("import ")) return "";
      if (/^export\s*\{[^}]*\}\s*;?/.test(t)) return "";
      if (/^export\s+default/.test(t)) return line.replace(/^\s*export\s+default\s+/, "");
      if (/^export\s+(function|const|let|class|var)\b/.test(t)) return line.replace(/^\s*export\s+/, "  ");
      return line;
    })
    .join("\n");
}

const MODULES = ["src/util.mjs", "src/engine.mjs", "src/time.mjs", "src/settings.mjs"];
const bodies = MODULES.map(m => "// ---- " + m + " ----\n" + stripEsm(read(m), m));


// 把对象格式化为"每行一个 key"的 JS 对象字面量，避免单行超长被油猴引擎截断。
function objToLiteral(obj) {
  const keys = Object.keys(obj);
  if (keys.length === 0) return "{}";
  const parts = keys.map(k => JSON.stringify(k) + ":" + JSON.stringify(obj[k]));
  // 每行一个 entry，缩进 2 空格
  return "{\n" + parts.map(p => "  " + p + ",").join("\n") + "\n}";
}

const header = "// ==UserScript==\n" +
  "// @name         GitHub 汉化（更优版）\n" +
  "// @name:zh-CN   GitHub 汉化（更优版）\n" +
  "// @namespace    https://github.com/KingDariaDu/github-zh-userscript\n" +
  "// @updateURL    https://raw.githubusercontent.com/KingDariaDu/github-zh-userscript/main/github-zh.user.js\n" +
  "// @downloadURL  https://raw.githubusercontent.com/KingDariaDu/github-zh-userscript/main/github-zh.user.js\n" +
  "// @version      " + VERSION + "\n" +
  "// @description  GitHub 界面汉化：增量翻译、零依赖、React 安全、可设置（悬浮球）\n" +
  "// @description:zh-CN  GitHub 界面汉化：增量翻译、零依赖、React 安全、可设置（悬浮球）\n" +
  "// @author       KingDariaDu\n" +
  "// @match        https://github.com/*\n" +
  "// @match        https://gist.github.com/*\n" +
  "// @run-at       document-end\n" +
  "// @grant        none\n" +
  "// @noframes\n" +
  "// @license      MIT\n" +
  "// ==/UserScript==\n" +
  "\n// 零依赖 / 零外链 CDN：词条内联，运行时零网络请求（旧插件靠 @resource 外链 jsdelivr，断链即失效）。\n";

const mainLogic = [
  "",
  "// ---- 运行时 ----",
  "const __settings = loadSettings();",
  "if (__settings.enabled) {",
  "  const __dict = buildDict(__DICT__);",
  "  const __engine = createEngine({ dict: __dict, aria: __ARIA__, debug: __settings.debug });",
  "",
  "  function __applyInitial() {",
  "    if (document.body) __engine.process([document.body]);",
  "    if (__settings.translateTime) translateAllRelativeTimes(document);",
  "  }",
  "",
  "  function __observe() {",
  "    if (!window.MutationObserver) return;",
  "    let __timer = null;",
  "    const obs = new MutationObserver(function (mutations) {",
  "      if (__timer) return;",
  "      __timer = setTimeout(function () {",
  "        __timer = null;",
  "        const nodes = [];",
  "        for (const m of mutations) {",
  "          if (m.type === 'childList' && m.addedNodes) {",
  "            for (const n of m.addedNodes) nodes.push(n);",
  "          } else if (m.type === 'characterData') {",
  "            // React/Turbo 原地改文本节点（characterData）也必须处理，否则这些词永远不翻",
  "            nodes.push(m.target);",
  "          } else if (m.type === 'attributes' && m.target) {",
  "            // aria-label / title / placeholder 在既有元素上被设置时也要处理",
  "            nodes.push(m.target);",
  "          }",
  "        }",
  "        if (nodes.length) __engine.process(nodes);",
  "        if (__settings.translateTime) translateAllRelativeTimes(document);",
  "      }, 100);",
  "    });",
  "    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'placeholder'] });",
  "  }",
  "",
  "  injectSettingsUI({",
  "    settings: __settings,",
  "    onChange: function (s) { Object.assign(__settings, s); },",
  "  });",
  "",
  "  // 周期性轻量重扫：捕获 observer 漏掉的节点（React 在已访问元素内改文本但不触发后续变更）",
  "  // 30 秒内每 3 秒一次，之后停止（代价 ~25ms/次，远低于旧插件每次变更全量遍历）",
  "  let __rescans = 0;",
  "  const __rescanTimer = setInterval(function () {",
  "    __rescans++;",
  "    if (__rescans > 10) { clearInterval(__rescanTimer); return; }",
  "    __engine.process([document.body]);",
  "    if (__settings.translateTime) translateAllRelativeTimes(document);",
  "  }, 3000);",
  "",
  "  __applyInitial();",
  "  __observe();",
  "}",
];

const out = [
  header,
  "",
  "(function () {",
  "'use strict';",
  ...bodies,
  "",
  "const __DICT__ = " + objToLiteral(dict) + ";",
  "const __ARIA__ = " + objToLiteral(aria) + ";",
  mainLogic.join("\n"),
  "})();",
].join("\n");

const outPath = path.join(ROOT, "github-zh.user.js");
writeFileSync(outPath, out, "utf8");
console.log("assembled ->", outPath);
console.log("bytes:", out.length, "| dict terms:", Object.keys(dict).length, "| aria rules:", Object.keys(aria).length);
const leftover = out.split("\n").filter(l => /^(import |export )/.test(l.trim()));
console.log("leftover ESM lines:", leftover.length, leftover.slice(0, 3));
