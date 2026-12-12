// src/time.mjs
// 相对时间翻译：使用原生 Intl.RelativeTimeFormat，零依赖（旧插件用 timeago.js 外链 CDN）。
//
// GitHub 用 <relative-time> 自定义元素，其 datetime 属性是 ISO 字符串。
// 旧插件遍历所有 <relative-time> 并调用 timeago.format()。
// 我们直接读 datetime，用 Intl.RelativeTimeFormat('zh-CN') 格式化。

const units = [
  ["year", 365 * 24 * 3600 * 1000],
  ["month", 30 * 24 * 3600 * 1000],
  ["day", 24 * 3600 * 1000],
  ["hour", 3600 * 1000],
  ["minute", 60 * 1000],
  ["second", 1000],
];

let rtf = null;
export function getRTF() {
  if (!rtf) rtf = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto", style: "short" });
  return rtf;
}

/**
 * 格式化一个相对时间字符串。
 * @param {string} datetime  ISO 字符串或 Date 可解析的字符串
 * @param {Date} [now]  基准时间（默认 Date.now()），测试用
 * @returns {string|null}  中文相对时间；无法解析返回 null
 */
export function formatRelative(datetime, now = new Date()) {
  if (!datetime) return null;
  const t = new Date(datetime);
  if (isNaN(t.getTime())) return null;
  const diff = t.getTime() - now.getTime(); // 负=过去
  const abs = Math.abs(diff);
  for (const [unit, ms] of units) {
    if (abs >= ms) {
      const value = Math.round(diff / ms);
      try {
        return getRTF().format(value, unit);
      } catch {
        return null;
      }
    }
  }
  // 小于 1 秒：用 second
  try { return getRTF().format(Math.round(diff / 1000), "second"); } catch { return null; }
}

/** 处理页面里所有 <relative-time> 元素。返回翻译数量。 */
export function translateAllRelativeTimes(root = document) {
  let count = 0;
  for (const el of root.querySelectorAll("relative-time")) {
    const dt = el.getAttribute("datetime");
    const text = formatRelative(dt);
    if (text && el.textContent !== text) {
      // 优先写 shadowRoot（GitHub 新版本用 shadow DOM 渲染 relative-time）
      if (el.shadowRoot && el.shadowRoot.textContent != null) {
        el.shadowRoot.textContent = text;
      } else {
        el.textContent = text;
      }
      count++;
    }
  }
  return count;
}

// 兼容 export 名
export const formatTimeAgo = formatRelative;
export default { formatRelative, translateAllRelativeTimes, getRTF };
