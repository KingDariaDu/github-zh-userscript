// src/engine.mjs
// 核心翻译引擎：零依赖、增量遍历、React/虚拟 DOM 安全。
//
// 设计原则（对应 BOARD.md T3、原则 3/4/5/10）：
// 1. 只处理 MutationObserver 的 addedNodes，绝不全量遍历 document.body（旧插件每次变更都全量遍历 → 卡页面）
// 2. 文本节点 / input.value|placeholder / aria-label 三通道翻译
// 3. 白名单跳过：代码区、文件树、README、搜索结果等，默认不翻
// 4. React 安全：input/textarea/contenteditable 只在非 focus 且非 dirty 时翻 placeholder，
//    绝不改 value（改了会导致光标错位，旧插件 issue #89）
// 5. 文本节点替换保留原 textNode 结构（node.nodeValue = ...），不重建 parent
import { normKey } from "./util.mjs";

// --- 白名单：默认不翻的区域 -------------------------------------------------
// class 包含这些值的节点整个子树跳过
const SKIP_CLASSES = new Set([
  // 代码相关
  "CodeMirror", "cm-editor", "react-code-lines", "blob-code", "blob-code-hunk",
  "file-code", "highlight", "pl-en", "language-plaintext",
  // 文件树 / 路径面包屑
  "js-navigation-container", "react-tree-show-tree-items", "js-path-segment",
  "final-path", "PRIVATE_TreeView-item", "file-tree", "blob-sidebar",
  // 用户内容
  "markdown-body", // README / Wiki / Issue 正文 / PR 正文：用户内容不翻
  "topic-tag", "repo-list-item",
  // 搜索
  "search-input-container", "search-match",
  // 全局导航外的项目名（避免 repo name 被误翻）
  "text-normal",
  // GitHub 自己管的 React 容器
  "GlobalNav-item",
]);

// id 包含这些的节点跳过
const SKIP_ID_SUBSTR = ["readme", "file-name-editor-breadcrumb", "StickyHeader",
  "sticky-file-name-id", "sticky-breadcrumb"];

// 标签名：这些标签的子树整棵跳过（旧插件的 blockTags，实测有效）
const SKIP_TAGS = new Set(["CODE", "PRE", "SCRIPT", "STYLE", "LINK", "IMG", "SVG", "IFRAME", "TEXTAREA"]);

// 不翻的 itemprop 属性值
const SKIP_ITEMPROPS = new Set(["name"]);

// React/虚拟 DOM 敏感容器：只翻属性，不翻内部文本（避免破坏受控组件）
const REACT_MANAGED = new Set(["js-notice", "js-details-target", "js-action-button", "js-comment"]);

// --- 主引擎 --------------------------------------------------------------
export class GithubZhEngine {
  /**
   * @param {object} opts
   * @param {Map<string,string>|Object} opts.dict  词条表（归一化 key → 中文）
   * @param {Object} [opts.aria]  aria-label 选择器 → 替换文案
   * @param {(el)=>string|null} [opts.isCodeRegion]  自定义代码区判定
   * @param {boolean} [opts.debug]  开启时把统计写入 opts.stats
   */
  constructor({ dict, aria = {}, isCodeRegion = null, debug = false } = {}) {
    if (!dict) throw new Error("dict is required");
    // 统一成 Map，避免原型链污染
    this.dict = dict instanceof Map ? dict : new Map(Object.entries(dict));
    this.aria = aria || {};
    this.isCodeRegion = isCodeRegion;
    this.debug = debug;
    this.stats = { visited: 0, translated: 0, skipped: 0, textNodes: 0 };
    this._touched = new WeakSet(); // 已处理过的节点，避免重复处理/死循环
  }

  /** 处理新增节点集合（MutationObserver 的 addedNodes） */
  process(addedNodes) {
    const queue = [];
    for (const n of addedNodes) {
      if (n.nodeType === 1) queue.push(n);          // ELEMENT
      else if (n.nodeType === 3) queue.push(n);       // TEXT
    }
    this._walk(queue);
  }

  _walk(nodes) {
    const stack = [...nodes];
    while (stack.length) {
      const node = stack.pop();
      this.stats.visited++;

      if (node.nodeType === 3) {                    // TEXT
        // 直接以 Text 节点进入时也要检查祖先是否在跳过区（如 markdown-body 内的 characterData 变更）
        if (node.parentElement && this._shouldSkipAncestors(node.parentElement)) {
          this.stats.skipped++;
          continue;
        }
        this._translateTextNode(node);
        continue;
      }
      if (node.nodeType !== 1) continue;            // 只处理 ELEMENT

      // 代码区 / 白名单跳过
      if (this._shouldSkip(node)) { this.stats.skipped++; continue; }


      // 属性通道可能已被处理过（防 MutationObserver 自触发），但**绝不能因此跳过子树**：
      // React/Turbo 会在已访问过的元素内部插入新的子节点/文本节点（react-partial 水合），
      // 若 continue 就永远遍历不到这些新内容。因此 _touched 只保护属性通道，不拦截遍历。
      if (!this._touched.has(node)) {
        this._touched.add(node);
        this._translateNodeAttributes(node);
      }

      // 子节点入栈（始终遍历，保证新插入的子节点被处理）
      const children = node.childNodes;
      for (let i = 0; i < children.length; i++) stack.push(children[i]);
    }
  }

  /** 祖先链上是否有跳过区（用于直接以 Text 节点进入的情况） */
  _shouldSkipAncestors(el) {
    let a = el;
    while (a && a.nodeType === 1) {
      if (this._shouldSkip(a)) return true;
      a = a.parentElement;
    }
    return false;
  }

  /** 是否整棵跳过 */
  _shouldSkip(el) {
    const tag = el.tagName;
    if (SKIP_TAGS.has(tag)) return true;

    const id = el.id;
    if (id && SKIP_ID_SUBSTR.some(s => id.includes(s))) return true;

    if (el.classList) {
      for (const c of SKIP_CLASSES) if (el.classList.contains(c)) return true;
    }

    if (el.getAttribute) {
      const ip = el.getAttribute("itemprop");
      if (ip) {
        for (const part of ip.split(" ")) if (SKIP_ITEMPROPS.has(part)) return true;
      }
      const isreact = el.getAttribute("data-reactroot");
      if (isreact !== null) return true; // React 根节点：整棵不动
    }
    return false;
  }

  /** 属性通道：aria-label / placeholder / title / value(仅非受控) */
  _translateNodeAttributes(el) {
    // aria-label：先试 aria 规则，再试词条表
    if (el.hasAttribute("aria-label")) {
      const raw = el.getAttribute("aria-label");
      const out = this.translateText(raw);
      if (out !== null && out !== raw) {
        this._setAttr(el, "aria-label", out);
        return;
      }
    }

    // title 属性（按钮提示）
    if (el.hasAttribute("title")) {
      const raw = el.getAttribute("title");
      const out = this.translateText(raw);
      if (out !== null && out !== raw) this._setAttr(el, "title", out);
    }

    // input / textarea：只翻 placeholder，且仅当非 focus、非 dirty
    const isInput = el.tagName === "INPUT" || el.tagName === "TEXTAREA";
    if (isInput) {
      if (el.placeholder && el.placeholder.trim()) {
        if (!el.matches(":focus") && !el.value) {
          const out = this.translateText(el.placeholder);
          if (out !== null && out !== el.placeholder) {
            // placeholder 不是受控值，安全改
            el.setAttribute("placeholder", out);
          }
        }
      }
      // value 只在 type=button/submit 且未获焦时翻（按钮文案）
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if ((type === "button" || type === "submit") && !el.matches(":focus") && !el.dataset.zhTouched) {
        const raw = el.value;
        if (raw && raw.trim()) {
          const out = this.translateText(raw);
          if (out !== null && out !== raw) {
            this._setAttr(el, "value", out);
            el.dataset.zhTouched = "1";
          }
        }
      }
      return;
    }

    // 普通元素：不翻 value 属性（那是受控组件的初始值）
  }

  /** 文本节点通道 */
  _translateTextNode(node) {
    if (!node.nodeValue) return;
    const raw = node.nodeValue;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const out = this.translateText(trimmed);
    if (out === null || out === trimmed) return;
    // 保留前后空白结构，不重建节点
    const prefix = raw.slice(0, raw.indexOf(trimmed));
    const suffix = raw.slice(raw.indexOf(trimmed) + trimmed.length);
    this._replaceTextNode(node, prefix + out + suffix);
    this.stats.textNodes++;
    this.stats.translated++;
  }

  /** 归一化后的词条查找。返回 null 表示不翻。 */
  translateText(raw) {
    if (raw == null) return null;
    const s = String(raw);
    if (!s || !s.trim()) return null;
    const key = normKey(s.trim());
    const hit = this.dict.get(key);
    if (hit && hit.trim()) return hit;
    // 精确大小写命中（官方术语优先，避免 "Star" 命中 "star" 的歧义）
    const exact = this.dict.get(s.trim());
    if (exact && exact.trim()) return exact;
    return null;
  }

  /** 直接替换 textNode 的值（不重建节点） */
  _replaceTextNode(node, newValue) {
    // nodeValue setter 不会触发布局树重建，安全
    node.nodeValue = newValue;
  }

  /** 设置属性并统计 */
  _setAttr(el, name, value) {
    el.setAttribute(name, value);
    this.stats.translated++;
  }
}

export function createEngine(opts) { return new GithubZhEngine(opts); }
