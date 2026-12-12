// src/util.mjs
// 归一化 key：与旧插件一致 + 额外处理弯引号，保证 "GitHub’s" / "GitHub's" 都能命中。
export function normKey(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/\xa0/g, " ")   // &nbsp;
    .replace(/\u2018|\u2019/g, "'")  // 弯引号
    .replace(/\s{2,}/g, " ");         // 折叠多空格
}

// 生成一个"归一化 dict"：输入 {原始key: 译文}，输出 Map
export function buildDict(obj) {
  const m = new Map();
  for (const [k, v] of Object.entries(obj)) {
    m.set(k, v);            // 精确 key
    const nk = normKey(k);
    if (!m.has(nk) || (m.has(k) && k === nk)) m.set(nk, v);
  }
  return m;
}
