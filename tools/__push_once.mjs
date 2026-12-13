
import { pushTree } from "file:///H:/DSH%20work/github-zh/tools/gh-push.mjs";
try {
  const out = await pushTree("feat(terms+engine): 补 33 条缺失词条 + 30 秒内每 3 秒轻量重扫，修复 observer 漏捕");
  console.log("PUSH_OK", JSON.stringify(out));
} catch (e) {
  console.log("PUSH_ERR", e && e.message ? e.message.slice(0, 800) : String(e));
}
