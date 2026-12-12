# GitHub 汉化（更优版）

一个把 GitHub 界面汉化成中文的油猴用户脚本。相比经典的 [k1995/github-i18n-plugin](https://github.com/k1995/github-i18n-plugin)，它解决了旧插件的关键痛点，做到**零依赖、零外链、不卡页面、不破坏输入框**。

## ✨ 特性

| 特性 | 旧插件 (k1995) | 本插件 |
|---|---|---|
| 依赖 | jQuery 3.4.1 + timeago.js（@require 外链 CDN） | **零依赖**，全用原生 API |
| 词条加载 | @resource 外链 jsdelivr CDN（断链即失效） | **词条内联**，运行时零网络请求 |
| 页面遍历 | 启动全量遍历 + 每次变更全量遍历（卡页面） | **增量遍历**（只处理新增节点）+ 100ms 节流 |
| 输入框安全 | 汉化后光标错位（issue #89） | **绝不改 input.value**，只在非 focus 且非 dirty 时翻 placeholder |
| 代码区保护 | 黑名单式过滤 | **白名单优先**：默认跳过 pre/code/文件树/README/markdown-body 等用户内容 |
| 相对时间 | timeago.js（外链） | **原生 Intl.RelativeTimeFormat**，零依赖 |
| 设置 | 无 | **悬浮球 + 弹窗**，可开关、可调语言（localStorage 持久化） |
| 翻译质量 | 1680 条硬编码 | **3783 个归一化键 / 1923 条唯一译文**（迁移旧插件 1680 条，再补全 GitHub 真实界面文案 271 条含官方术语对照，去重合并冲突） |

## 🚀 安装

1. 安装油猴（Tampermonkey / Violentmonkey / Greasemonkey）。
2. 打开 [github-zh.user.js](https://github.com/KingDariaDu/github-zh-userscript/blob/main/github-zh.user.js) 的原始文件（Raw），或从 Releases 下载。
3. 点"安装"。
4. 打开任意 github.com 页面即可看到效果。

## ⚙️ 设置

页面右下角有一个绿色圆形**悬浮球**（"译"），点击打开设置面板：

- **启用汉化**：总开关
- **目标语言**：简体中文 / 繁體中文
- **自动翻译仓库描述**：默认关（避免误翻用户内容）
- **翻译相对时间**：开关
- **调试模式**：输出翻译统计到控制台

设置保存在 `localStorage['github-zh-settings']`。

## 🛡️ 设计原则

1. **零依赖、零外链 CDN**：不用 jQuery、timeago、@require、@resource。
2. **词条内联**：翻译表打包进单文件，运行时零网络请求。
3. **增量遍历**：MutationObserver 只处理 addedNodes，100ms 节流合并，不整棵遍历 body。
4. **React 安全**：绝不改 `input.value` / `textarea.value`（受控组件会错位光标）；只在元素**非 focus 且非 dirty** 时翻译 `placeholder`；文本节点用 `nodeValue` 直接替换，不重建父节点；`data-reactroot` 整棵跳过。
5. **白名单 > 黑名单**：默认不翻 `pre` / `code` / `blob-code` / `file-tree` / `markdown-body` / `README` / `wiki` 等用户内容或代码区域。
6. **原生相对时间**：用 `Intl.RelativeTimeFormat` 替代 timeago.js。
7. **可设置**：悬浮球 + 弹窗，`localStorage` 持久化。
8. **可测试**：词条 `core` + `advanced` 两档，带 `_meta.json`，CI 校验 schema 与冲突。
9. **CI**：GitHub Actions 跑 `node --test` + 词条校验 + 组装产物检查。
10. **单文件**：`github-zh.user.js`，可直接安装。

## 🧪 开发

> CI 工作流放在 `ci/workflow.yml`，复制到 `.github/workflows/ci.yml` 即可启用（GitHub 的 Git Data API 拒绝直接上传到 `.github/workflows/`）。

```bash
# 组装用户脚本
node build/assemble.mjs

# 跑测试
node --test test/

# 校验词条
node tools/validate-terms.mjs
```

## 📁 结构

```
github-zh/
├── github-zh.user.js      # 组装产物（可直接安装）
├── src/                   # 源码（ESM）
│   ├── engine.mjs         # 核心翻译引擎
│   ├── time.mjs           # Intl 相对时间
│   ├── settings.mjs       # 设置 UI
│   └── util.mjs           # key 归一化
├── terms/                 # 词条（JSON）
│   ├── core/zh-CN.json    # 3783 个键 / 1923 条唯一译文
│   └── advanced/zh-CN.json
├── build/assemble.mjs     # 打包器
├── test/                  # node:test 单元测试
├── meta/                  # 词条 schema + 校验
├── ci/workflow.yml        # CI 工作流（复制到 .github/workflows/ci.yml 生效）
└── tools/                 # 校验 + 推送脚本
```

## 📄 License

MIT
### 已知坑：单行超长会导致油猴无法加载

用户脚本的词条表如果压成一行（153KB+ 单行），Tampermonkey/Violentmonkey 会静默截断，表现为装了但没反应。`build/assemble.mjs` 已用 `objToLiteral()` 让每个词条独占一行，请保持这一行为。

### v1.1.0：油猴更新机制修复

之前用户脚本从 v1.0.0 直接修了「单行超长」问题，但 **@version 没变**（仍 1.0.0），油猴检测到版本号相同就不重新下载，导致用户拿到的是损坏的旧缓存版。本版已：
- 升级 `@version` 到 **1.1.0**
- 新增 `@updateURL` / `@downloadURL` 指向 raw 地址，油猴可自动更新
- 在油猴里删除旧脚本，重新从 raw 地址安装，或点油猴图标 → 检查更新。

## 常见问题：装了没反应？（必看）

如果你的油猴安装了脚本但**页面上没有任何变化**，最常见的原因是浏览器的新安全开关：

> **Microsoft Edge（158+）/ Chrome 的「允许用户脚本」默认是关闭的。**

它关闭时，浏览器不暴露 `chrome.userScripts` API，油猴（Tampermonkey 5.x，MV3）就**无法注入任何用户脚本**——不管脚本内容是什么，装了一万个也都不生效。

### 如何开启

1. 打开 `edge://extensions/?id=<油猴扩展ID>`（或在油猴图标弹窗顶部点击蓝色横幅「请启用"允许用户脚本"扩展设置」）。
2. 找到 **「允许用户脚本」** 开关（文字是：此扩展能运行未经 Microsoft Edge 评审的代码...），**打开它**。
3. 刷新任意 `github.com` 页面，脚本立即生效。

> **判断方法**：油猴图标弹窗顶部出现蓝色横幅「请启用"允许用户脚本"扩展设置」，就是这个原因。开启后 `chrome.userScripts` 从 `undefined` 变为可用对象。

### 其他排查

- 如果脚本还是没反应，先在油猴管理面板确认脚本是**启用**（绿色）状态。
- 用「检查更新」确保版本 ≥ 1.1.0（旧版有单行超长问题）。
- 不同浏览器：Violentmonkey 走 `chrome.scripting` 通道，一般不受此开关影响。
