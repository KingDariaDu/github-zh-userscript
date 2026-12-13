// test/dom-shim.mjs
// 最小 DOM shim：足够让 engine.mjs / settings.mjs 逻辑跑起来，不需要 jsdom 依赖。
// 提供 Element / TextNode / Document / 选择器 / 属性 / 类列表 的极简实现。

let _id = 0;
export class TextNode {
  constructor(text = "") { this.nodeType = 3; this.nodeValue = text; this.parentNode = null; this._id = ++_id; }
  get textContent() { return this.nodeValue; }
  set textContent(v) { this.nodeValue = String(v); }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
}

export class Element {
  constructor(tagName) {
    this.nodeType = 1;
    this.tagName = String(tagName).toUpperCase();
    this.childNodes = [];
    this.parentNode = null;
    this.attributes = {};
    this.dataset = {};
    this.id = "";
    this._classes = new Set();
    this._id = ++_id;
    this.placeholder = "";
    this.value = "";
    this.type = "text";
    this.shadowRoot = null;
  }
  get classList() {
    const self = this;
    return {
      contains: (c) => self._classes.has(c),
      add: (c) => self._classes.add(c),
      remove: (c) => self._classes.delete(c),
    };
  }
  get textContent() {
    let s = "";
    for (const c of this.childNodes) {
      s += (c.nodeType === 3 ? c.nodeValue : c.textContent);
    }
    return s;
  }
  set textContent(v) {
    this.childNodes = [];
    if (v !== "" && v != null) this.childNodes.push(new TextNode(String(v)));
  }
  get firstChild() { return this.childNodes.length ? this.childNodes[0] : null; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  setAttribute(name, val) { this.attributes[name] = String(val); if (name === "id") this.id = String(val); if (name === "class") this._classes = new Set(String(val).split(/\s+/).filter(Boolean)); if (name === "placeholder") this.placeholder = String(val); if (name === "value") this.value = String(val); if (name === "type") this.type = String(val); }
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
  hasAttribute(name) { return name in this.attributes; }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) { child.parentNode = this; this.childNodes.push(child); return child; }
  querySelectorAll(sel) {
    // 极简：支持 'relative-time' 标签名
    const out = [];
    const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 1) { if (sel === c.tagName.toLowerCase() || sel === "relative-time") out.push(c); walk(c); } } };
    walk(this);
    return out;
  }
  matches(sel) { return false; } // :focus 测试用 false（不获焦）
  contains(n) { let p = n; while (p) { if (p === this) return true; p = p.parentNode; } return false; }
  addEventListener() {}
}

export class Document {
  constructor() {
    this.nodeType = 9;
    this.documentElement = new Element("html");
    this.body = new Element("body");
    this.documentElement.appendChild(this.body);
    this._byId = new Map();
  }
  getElementById(id) { return this._byId.get(id) || null; }
  createElement(tag) { return new Element(tag); }
  querySelectorAll(sel) { return this.body.querySelectorAll(sel); }
}

// 一个简单的"伪浏览器"包装：把 engine 的 window/document 指到 shim
export function makeDom() {
  const doc = new Document();
  const win = { document: doc, MutationObserver: class { observe(){} disconnect(){} }, addEventListener(){} };
  return { doc, win };
}
