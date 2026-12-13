// ==UserScript==
// @name         GitHub 汉化 — 安装测试
// @namespace    https://github.com/KingDariaDu/github-zh-userscript
// @version      1.0.0
// @description  最小测试脚本：验证用户脚本能否在 GitHub 上运行
// @author       KingDariaDu
// @match        https://github.com/*
// @run-at       document-end
// @grant        none
// @noframes
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';
  // 1. Console marker
  console.log('[github-zh-test] 最小测试脚本已运行');
  window.__GH_ZH_TEST_OK__ = true;

  // 2. Visible floating button
  var f = document.createElement('div');
  f.id = 'github-zh-test-fab';
  f.textContent = '✓ 已激活';
  f.style.cssText = [
    'position:fixed', 'right:20px', 'bottom:20px', 'z-index:2147483647',
    'background:#2da44e', 'color:#fff', 'padding:10px 16px', 'border-radius:20px',
    'font-size:14px', 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif',
    'box-shadow:0 2px 8px rgba(0,0,0,.25)', 'cursor:pointer',
  ].join(';');
  f.title = 'GitHub 汉化 安装测试';
  (document.body || document.documentElement).appendChild(f);

  // 3. Visible banner so it's unmistakable
  var b = document.createElement('div');
  b.id = 'github-zh-test-banner';
  b.textContent = '✅ 用户脚本已加载（GitHub 汉化测试版）';
  b.style.cssText = [
    'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:2147483647',
    'background:#1a7f37', 'color:#fff', 'padding:6px 12px', 'font-size:13px',
    'text-align:center', 'font-family:-apple-system,BlinkMacSystemFont,sans-serif',
  ].join(';');
  (document.body || document.documentElement).appendChild(b);
})();
