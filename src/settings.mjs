// src/settings.mjs
// 设置 UI：悬浮球 + 弹窗，零依赖。
// 功能：切换 zh-CN / 关闭、开关自动翻译仓库描述、开关时间翻译。
// 状态存 localStorage('github-zh-settings')。

export const DEFAULT_SETTINGS = {
  enabled: true,          // 总开关
  lang: "zh-CN",          // 目标语言
  autoDesc: false,        // 自动翻译仓库描述（默认关，避免误翻用户内容）
  translateTime: true,    // 相对时间翻译
  debug: false,
};

export function loadSettings(storage = localStorage) {
  try {
    const raw = storage.getItem("github-zh-settings");
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s, storage = localStorage) {
  try { storage.setItem("github-zh-settings", JSON.stringify(s)); } catch {}
}

/**
 * 注入悬浮球 + 弹窗。
 * @param {object} opts
 * @param {object} opts.settings  当前设置
 * @param {(s:object)=>void} opts.onChange  设置变更回调
 */
export function injectSettingsUI({ settings, onChange }) {
  if (typeof document === "undefined") return null;
  if (document.getElementById("github-zh-fab")) return document.getElementById("github-zh-fab");

  const fab = document.createElement("div");
  fab.id = "github-zh-fab";
  fab.setAttribute("role", "button");
  fab.setAttribute("aria-label", "GitHub 汉化设置");
  fab.title = "GitHub 汉化设置";
  fab.style.cssText = [
    "position:fixed", "right:16px", "bottom:16px", "z-index:2147483647",
    "width:40px", "height:40px", "border-radius:50%",
    "background:linear-gradient(135deg,#2da44e,#1f883d)",
    "color:#fff", "font-size:20px", "font-weight:700",
    "display:flex", "align-items:center", "justify-content:center",
    "cursor:pointer", "box-shadow:0 2px 8px rgba(0,0,0,.3)",
    "user-select:none", "font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif",
  ].join(";");
  fab.textContent = "译";

  const panel = document.createElement("div");
  panel.id = "github-zh-panel";
  panel.style.cssText = [
    "position:fixed", "right:16px", "bottom:64px", "z-index:2147483647",
    "background:#fff", "color:#24292f", "border:1px solid #d0d7de",
    "border-radius:12px", "padding:14px 16px", "box-shadow:0 8px 24px rgba(140,149,159,.2)",
    "font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif",
    "font-size:13px", "line-height:1.6", "min-width:220px", "display:none",
  ].join(";");

  panel.innerHTML = `
    <div style="font-weight:600;margin-bottom:8px;">GitHub 汉化设置</div>
    <label style="display:flex;align-items:center;gap:6px;margin:4px 0;">
      <input type="checkbox" data-k="enabled" ${settings.enabled ? "checked" : ""}/> 启用汉化
    </label>
    <label style="display:block;margin:6px 0;">
      <div style="margin-bottom:2px;">目标语言</div>
      <select data-k="lang">
        <option value="zh-CN" ${settings.lang === "zh-CN" ? "selected" : ""}>简体中文</option>
        <option value="zh-TW" ${settings.lang === "zh-TW" ? "selected" : ""}>繁體中文</option>
      </select>
    </label>
    <label style="display:flex;align-items:center;gap:6px;margin:4px 0;">
      <input type="checkbox" data-k="autoDesc" ${settings.autoDesc ? "checked" : ""}/> 自动翻译仓库描述
    </label>
    <label style="display:flex;align-items:center;gap:6px;margin:4px 0;">
      <input type="checkbox" data-k="translateTime" ${settings.translateTime ? "checked" : ""}/> 翻译相对时间
    </label>
    <label style="display:flex;align-items:center;gap:6px;margin:4px 0;">
      <input type="checkbox" data-k="debug" ${settings.debug ? "checked" : ""}/> 调试模式
    </label>
    <div style="margin-top:8px;color:#57606a;font-size:12px;">
      <a href="https://github.com/KingDariaDu/github-zh-userscript" target="_blank" rel="noopener">项目主页</a>
    </div>
  `;

  let current = { ...settings };
  function commit() {
    const s = { ...current };
    for (const el of panel.querySelectorAll("[data-k]")) {
      const k = el.getAttribute("data-k");
      if (el.type === "checkbox") s[k] = el.checked;
      else if (el.tagName === "SELECT") s[k] = el.value;
    }
    current = s;
    saveSettings(s);
    if (onChange) onChange(s);
  }

  panel.addEventListener("change", commit);

  fab.addEventListener("click", () => {
    const show = panel.style.display === "none";
    panel.style.display = show ? "block" : "none";
  });
  // 点击外部关闭
  document.addEventListener("click", (e) => {
    if (panel.style.display !== "none" && !panel.contains(e.target) && !fab.contains(e.target)) {
      panel.style.display = "none";
    }
  }, true);

  document.documentElement.appendChild(fab);
  document.documentElement.appendChild(panel);
  return fab;
}

export default { loadSettings, saveSettings, injectSettingsUI, DEFAULT_SETTINGS };
