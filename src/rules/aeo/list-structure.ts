import type { Rule } from "../types.js";

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const LONG_BODY_WORD_THRESHOLD = 800;

function bodyWordCount(text: string): number {
  const cjk = text.match(CJK_RE)?.length ?? 0;
  const words = text
    .replace(CJK_RE, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return cjk + words;
}

export const listStructureRule: Rule = {
  id: "aeo.list-structure.missing",
  category: "aeo",
  defaultSeverity: "info",
  run(ctx) {
    if (ctx.$("ul,ol,table").length > 0) {
      return [];
    }

    const root = ctx.$("main").first();
    const container = root.length > 0 ? root : ctx.$("body").first();
    const words = bodyWordCount(container.text());

    if (words <= LONG_BODY_WORD_THRESHOLD) {
      return [];
    }

    return [
      {
        ruleId: "aeo.list-structure.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: `正文超過 800 字但沒有清單或表格結構，目前約 ${words} 字。`,
        suggested: "加入步驟清單、比較表或重點條列，讓答案引擎更容易抽取重點。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
