
import { pushTree } from "file:///H:/DSH%20work/github-zh/tools/gh-push.mjs";
try {
  const out = await pushTree("fix(engine): React/Turbo 水合后仍翻译（characterData/attributes 观察 + 不再用 _touched 拦截子树）");
  console.log("PUSH_OK", JSON.stringify(out));
} catch (e) {
  console.log("PUSH_ERR", e && e.message ? e.message.slice(0, 800) : String(e));
}
