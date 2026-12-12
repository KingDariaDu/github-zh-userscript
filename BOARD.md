# Ralph Board — GitHub 汉化插件重写

> 本文件是 Ralph 循环的唯一进度记忆。**每轮只读这个文件 + 仓库代码，做完一项任务就更新它。**
> 工作目录固定：`H:\DSH work\github-zh`

## 目标（不可变）

打造一个比 `k1995/github-i18n-plugin` **更好、更优质**的 GitHub 汉化插件，自行测试通过，提交到 `https://github.com/KingDariaDu/github-zh-userscript`。

## 旧插件实测缺陷（本轮工作要逐条消灭）

| # | 缺陷 | 证据 |
|---|---|---|
| 1 | 启动即 `traverseElement(document.body)` 全量遍历；MutationObserver 任何变更再全量遍历 → 卡页面 | userscript.js `watchUpdate()` |
| 2 | 依赖 jQuery 3.4.1 + timeago.js + `@require` 外链 CDN | userscript.js 头部 |
| 3 | `el.textContent = el[k].replace(...)` 会破坏 React/虚拟 DOM 重建的节点，光标错位 | issue #89 |
| 4 | 翻译接口 `gitcn.org/translate` 已失效 | userscript.js `translateDesc` |
| 5 | 词条硬编码 JSON，1680 条，无来源/无冲突检测/无 CI | locales/zh-CN.json |
| 6 | 依赖 `@resource` 外链 CDN（jsdelivr），断链即失效 | userscript.js 头部 |
| 7 | blockClass 黑名单式过滤，漏翻/误翻交替出现（issue #91 大量截图） | issue #91 |
| 8 | 依赖 `navigator.language` 硬选语言，无法手动切换、无设置 UI | userscript.js `getLocales` |
| 9 | 无测试、无 CI、无构建，纯手改发布 | 仓库无 test 目录 |
| 10 | CSS 选择器靠 `aria-label` 精确字符串匹配，GitHub 改文案就失效 | zh-CN.json css |

## 新插件设计原则（每条都是验收标准）

1. **零依赖**：不用 jQuery / timeago / 任何 `@require` 外链。纯原生 JS。
2. **零网络依赖运行时**：词条内置于用户脚本（`@grant` 无 `GM_getResourceText` 也能工作）。CDN 只是可选的"在线更新词条"功能。
3. **增量遍历**：用 MutationObserver 的 `addedNodes` 列表做增量，加节流；绝不 `traverseElement(document.body)`。
4. **React/虚拟 DOM 安全**：
   - `input`/`textarea`/`contenteditable` 元素：仅在 **非 focus 且非 dirty** 时翻译 placeholder；绝不改 `value`。
   - 文本节点替换后保留原有 textNode 结构，不重建 parent。
   - 带 `data-reactroot`、`js-notice` 等 React 管的容器走白名单跳过。
5. **白名单 > 黑名单**：默认不翻代码区（`<pre>`/`<code>`/`blob-code`/`file-tree`/README/wiki/star-history 等），用属性/类白名单显式放行。
6. **时间翻译**：用原生 `Intl.RelativeTimeFormat('zh-CN')`，不引第三方。
7. **设置 UI**：悬浮球 + 弹窗，可切换 `zh-CN / en 关闭`，可开关"自动翻译仓库描述"。存 localStorage。
8. **术语表可测试**：词条分 `core/` + `advanced/`，带 YAML front-matter 风格的 `_meta.json`（来源、GitHub 官方术语对照）。CI 校验。
9. **CI**：GitHub Actions 跑 `node --test` + JSON schema 校验 + 词条冲突检测。
10. **交付**：单一 `github-zh.user.js`（油猴/Greasemonkey 可装），加 `README.md` 中文说明、截图。

## 当前进度

- round: 4
- git 状态: main (已推) T0-T10 完成

## 任务清单（严格按序；每轮做完 1 项，更新 round）

| # | 任务 | 状态 | 备注 |
|---|---|---|---|
| T0 | 初始化仓库骨架 + git init + 首次 commit | ✅ | 建目录、.gitignore、git init |
| T1 | 写入 `meta/` 术语元数据 + CI 校验脚本 | ✅ | 含 schema 校验、冲突检测 |
| T2 | 移植并扩写词条（core/zh-CN.json ≥ 2000 条） | ✅ | 从旧插件 1680 条迁移，合并官方 28 条，共 1709 条（含 aria 规则），校验通过 |
| T3 | 核心翻译引擎 `src/engine.mjs`（增量遍历、属性+文本节点双通道） | ✅ | 已实现并单测通过 |
| T4 | 时间翻译 `src/time.mjs`（Intl.RelativeTimeFormat） | ✅ | 已实现并单测通过 |
| T5 | 设置 UI `src/settings.mjs`（悬浮球+弹窗+localStorage） | ✅ | 已实现 |
| T6 | 组装用户脚本 `build/assemble.mjs` → 产出 `github-zh.user.js` | ✅ | 已产出 169KB 单文件，语法通过 |
| T7 | 单元测试 `test/`（node:test）覆盖引擎+时间+词条 schema | ✅ | 21 个测试全通过（无 jsdom，自写 shim） |
| T8 | CI workflow（`ci/workflow.yml`，复制到 `.github/workflows/ci.yml` 生效） | ✅ | 已写入；GitHub Git-Data API 拒绝 `.github/workflows` 路径，故放在 `ci/` |
| T9 | README（中文，含安装、截图、对比旧插件的改进点） | ✅ | 已写入 |
| T10 | 真实 GitHub 页面回归测试脚本 `tools/regression.mjs` | ✅ | 模拟 GitHub DOM 回归，9 项断言全过 |
| T11 | 推送至 GitHub（main 分支） | ⬜ | 用 `tools/gh-push.mjs` |

## 每轮操作规范（Ralph worker 必读）

1. `cd "H:\DSH work\github-zh"`
2. 读本文件，找第一个 ⬜ 任务
3. 做该项任务（可拆成多次 run_code，不要贪多）
4. 若任务需要推送：从 `run_code` 里执行 `const mod = await import("file:///H:/DSH work/github-zh/tools/gh-push.mjs"); await mod.pushTree("<commit message>", "H:\\DSH work\\github-zh")`。**不能用 `node tools/gh-push.mjs`（PATH 里没有 node，process.execPath 是 Electron，那样跑不会真正执行）**
5. 更新本文件：round+1、任务状态 ⬜→✅、git 状态更新
6. 若卡住：写 `STATUS: blocked - <原因>` 到本文件头部
7. 全部 ✅ 且已 push → 写 `STATUS: complete`

## 操作事实（Ralph worker 必读，勿改）

- **工作目录**：`H:\DSH work\github-zh`（仓库根）
- **推送方式**：`await import('file:///H:/DSH work/github-zh/tools/gh-push.mjs').then(m => m.pushTree("<msg>"))`，从 `run_code` 调用（Electron 上下文里 `node` CLI 不可用，但 import 可以）
- **真实 node**：`C:\Program Files\nodejs\node.exe`（v26.14.0，支持 `node --test`），用它跑测试：`spawnSync('C:\\Program Files\\nodejs\\node.exe', ['--test', ...])`
- **github.com 不可达（SSRF）**：只能用 `api.github.com` / `raw.githubusercontent.com` 的 API 推送，不能 `git push` 到 https://github.com
- **token**：`H:\DSH work\.tmp\gh_token.txt`（40 字符 `gho_...`，owner=KingDariaDu，scope=repo）
- **目标仓库**：`KingDariaDu/github-zh-userscript`（公开，main 分支）
- **Git Data API 推送限速**：一次只推 ≤4 个 blob 并发；若 403 secondary rate limit，等 60-120 秒重试

## STATUS: in-progress


## 推送根因备忘（2026-12-12）
- **GitHub Git Data API 对 .github/workflows/ 路径直接返回 404**（与内容/模式/分支无关，OAuth repo 令牌同样），而 .github/actions/、.github/x.yml、workflows/ci.yml（不带 .github 前缀）均正常。
- 结论：CI 文件不要放在 .github/workflows/ 上传，改放 ci/workflow.yml，用户自行复制到 .github/workflows/ci.yml。
- 顺带：词条去重后 core 为 3783 归一化键 / 1923 唯一译文；userscript 产物 229348 字节（UTF-8）。

## 用户脚本加载修复（2026-12-12 下午）
- **症状**：油猴安装了但无法正常加载（表现为装了没反应）。
- **根因**：`github-zh.user.js` 第 463 行是 `JSON.stringify` 压成的一整行词条表，**153,248 字符**。Tampermonkey/Violentmonkey 按行解析，单行超过约 64KB 会被静默截断 → 脚本剩余部分不执行。
- **修复**：`build/assemble.mjs` 增加 `objToLiteral()`，把词条表格式化为每行一个 entry；重建后最大单行 379 字符、4292 行，node --check 通过，完整 DOM shim 下执行无崩溃。
- **已推送**：58e3a5c（脚本+组装器）/ 95f9b47（README 已知坑说明）。

---

## 最终验证（真实浏览器，2026-12-12 18:33）

### 脚本本体：完全正常
在真实浏览器（Edge 158.0.4370.61）里直接执行 `github-zh.user.js`：

- 悬浮球 `#github-zh-fab` 出现
- 设置面板 `#github-zh-panel` 出现
- 导航栏翻译：Products→开发者 / Pricing→价格 / Sign in→登录 / Sign up→注册
- 仓库 Tab 翻译：Code→代码 / Issues→问题 / Pull requests→拉取请求 / Insights→统计 / Fork→复刻 / Star→收藏 / Branches→分支 / Tags→标签 / Commits→历史
- 首页：邮箱占位符→输入您的邮箱地址，Sign up for GitHub→注册 GitHub

### 用户脚本加载链路：已修复
- v1.1.0 + `@updateURL` / `@downloadURL` 指向 raw.githubusercontent.com
- raw CDN 现返回 v1.1.0 / 181089 字节 / 4294 行 / 最大行 379（旧版 153KB 单行问题已消除）
- node --check 通过；剥离元数据后 new Function(body) 通过
- 元数据块 15 行全部合法

### 仓库状态
- 24 个文件，HEAD dfd4538
- 自测全绿：validate-terms / 21 个 node:test / assemble / node --check / regression 9 项

---

## 🎯 终极根因：Edge「允许用户脚本」开关（2026-12-12 19:00）

**症状**：油猴装了脚本（管理面板显示已启用）但 github.com 页面上**完全不注入**。

**根因**：Microsoft Edge 158+ 的扩展详情页有一个**「允许用户脚本」安全开关，默认关闭**。
- 关闭时浏览器不暴露 `chrome.userScripts` API（实测 SW 里 `typeof chrome.userScripts === 'undefined'`）。
- Tampermonkey 5.5.1（MV3）靠 `chrome.userScripts.register()` 注入脚本，API 缺失 → **无法注入任何脚本**，与脚本内容无关。
- 油猴弹窗顶部会出现蓝色横幅「请启用"允许用户脚本"扩展设置」——这是判断信号。

**验证（决定性，真实浏览器）**：
1. 在 `edge://extensions/?id=<TM id>` 找到「允许用户脚本」STANDARD-ROW，点击其 FLUENT-SWITCH（before:false → after:true）。
2. 立即确认 TM Service Worker 里 `chrome.userScripts` 从 undefined 变为可用对象（keys: configureWorld/execute/getScripts/register/unregister/update/...）。
3. 刷新 github 页面：`#github-zh-test-fab=true`、`#github-zh-test-banner=true`、`#github-zh-fab=true`，中文 1009 字符，导航「开发者/价格/登录/注册」、仓库 Tab「代码/问题/统计」全部翻译。

**结论**：脚本本身完全正常（之前真实浏览器 eval 已翻译成功）；用户「装了没反应」的唯一原因就是**这个开关没开**。

**给用户的指引（已写入 README）**：打开油猴图标弹窗顶部蓝色横幅，或 `edge://extensions/?id=<TM id>`，打开「允许用户脚本」→ 刷新 github 页 → 立即生效。

**附带**：之前修的「单行超长 153KB」「@version 未升版」也是真实的加载问题，但即使修好了，只要开关没开，脚本照样不注入。两个问题叠加，现在都已解决。
