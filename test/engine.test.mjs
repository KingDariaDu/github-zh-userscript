// test/engine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { GithubZhEngine } from "../src/engine.mjs";
import { Element, TextNode, Document } from "./dom-shim.mjs";

// 词条表
const dict = {
  "sign in": "登录",
  "sign out": "退出登录",
  "pull requests": "拉取请求",
  "search": "搜索",
  "commit": "提交",
  "star": "收藏",
  "Star": "收藏",
};

test("translateText: 归一化命中", () => {
  const e = new GithubZhEngine({ dict });
  assert.equal(e.translateText("Sign in"), "登录");
  assert.equal(e.translateText("  Sign In  "), "登录");
  assert.equal(e.translateText("PULL REQUESTS"), "拉取请求");
});

test("translateText: 大小写精确优先", () => {
  const e = new GithubZhEngine({ dict });
  assert.equal(e.translateText("Star"), "收藏");
  assert.equal(e.translateText("star"), "收藏");
});

test("translateText: 未命中返回 null", () => {
  const e = new GithubZhEngine({ dict });
  assert.equal(e.translateText("nonexistent string"), null);
  assert.equal(e.translateText(""), null);
  assert.equal(e.translateText("   "), null);
});

test("process: 翻译文本节点", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const div = new Element("div");
  body.appendChild(div);
  div.appendChild(new TextNode("Sign in"));
  e.process([body]);
  assert.equal(div.textContent, "登录");
  assert.equal(e.stats.translated >= 1, true);
});

test("process: 不翻译代码区（pre）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const pre = new Element("pre");
  body.appendChild(pre);
  pre.appendChild(new TextNode("Sign in"));
  e.process([body]);
  assert.equal(pre.textContent, "Sign in"); // pre 整棵跳过
  assert.equal(e.stats.skipped >= 1, true);
});

test("process: 不翻译 markdown-body 用户内容", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const md = new Element("div");
  md.setAttribute("class", "markdown-body");
  body.appendChild(md);
  md.appendChild(new TextNode("Sign in"));
  e.process([body]);
  assert.equal(md.textContent, "Sign in");
});

test("process: aria-label 翻译", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const a = new Element("a");
  a.setAttribute("aria-label", "Pull requests");
  body.appendChild(a);
  e.process([body]);
  assert.equal(a.getAttribute("aria-label"), "拉取请求");
});

test("process: placeholder 翻译（非 focus）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const input = new Element("input");
  input.setAttribute("type", "text");
  input.setAttribute("placeholder", "Search");
  body.appendChild(input);
  e.process([body]);
  assert.equal(input.getAttribute("placeholder"), "搜索");
});

test("process: input value 按钮翻译（type=submit）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const btn = new Element("input");
  btn.setAttribute("type", "submit");
  btn.setAttribute("value", "Sign in");
  body.appendChild(btn);
  e.process([body]);
  assert.equal(btn.getAttribute("value"), "登录");
});

test("process: 不翻译 input value（text 类型，受控）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const input = new Element("input");
  input.setAttribute("type", "text");
  input.setAttribute("value", "Sign in");
  body.appendChild(input);
  e.process([body]);
  assert.equal(input.getAttribute("value"), "Sign in"); // 受控值不动
});

test("process: 已处理节点不重复翻译", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const div = new Element("div");
  body.appendChild(div);
  div.appendChild(new TextNode("Sign in"));
  e.process([body]);
  e.process([body]); // 第二次不应再改
  assert.equal(div.textContent, "登录");
});

test("process: characterData 变更后重新处理（React 原地改文本）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const div = new Element("div");
  body.appendChild(div);
  div.appendChild(new TextNode("Sign in"));
  e.process([body]);
  assert.equal(div.textContent, "登录");
  // React 把文本节点内容改回英文（模拟 characterData 变更）
  div.firstChild.nodeValue = "Sign in";
  // 再以该 Text 节点进 process
  e.process([div.firstChild]);
  assert.equal(div.textContent, "登录");
});

test("process: 已访问元素内部新增子节点仍会被处理（_touched 不拦截子树）", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const div = new Element("div");
  body.appendChild(div);
  div.appendChild(new TextNode("Sign in"));
  e.process([body]); // 首次：div 被 _touched
  // React 在已访问的 div 内部新增子节点
  const newText = new TextNode("Search");
  div.appendChild(newText);
  e.process([div]); // 再次处理 div
  assert.equal(div.textContent, "登录搜索"); // 两个都翻
});

test("process: 跳过区内 characterData 变更不被翻译", () => {
  const e = new GithubZhEngine({ dict });
  const body = new Element("body");
  const md = new Element("div");
  md.setAttribute("class", "markdown-body");
  body.appendChild(md);
  const span = new Element("span");
  md.appendChild(span);
  const txt = new TextNode("Sign in");
  span.appendChild(txt);
  e.process([body]);
  assert.equal(span.textContent, "Sign in");
  // characterData 直接改文本节点
  txt.nodeValue = "Sign in";
  e.process([txt]);
  assert.equal(span.textContent, "Sign in"); // 跳过区内不翻
});
