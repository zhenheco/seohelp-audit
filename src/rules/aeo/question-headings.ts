import type { Rule } from "../types.js";

const ZH_QUESTION_RE = /(如何|什麼|為什麼|怎麼|哪些|是什麼|嗎)/;
const EN_QUESTION_RE = /^(how|what|why|when|which|can|should)\b/i;

function hasQuestionPattern(text: string): boolean {
  const normalized = text.trim();
  return (
    normalized.includes("?") ||
    normalized.includes("？") ||
    ZH_QUESTION_RE.test(normalized) ||
    EN_QUESTION_RE.test(normalized)
  );
}

export const questionHeadingsRule: Rule = {
  id: "aeo.question-headings.missing",
  category: "aeo",
  defaultSeverity: "info",
  run(ctx) {
    const headings = ctx
      .$("h2,h3")
      .toArray()
      .map((element) => ctx.$(element).text().trim())
      .filter(Boolean);

    if (headings.length === 0 || headings.some(hasQuestionPattern)) {
      return [];
    }

    return [
      {
        ruleId: "aeo.question-headings.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: "h2,h3",
        current: "H2/H3 缺少問句型標題，答案引擎較難判斷頁面回答的具體問題。",
        suggested: "加入「如何」、「什麼」、「為什麼」或 how/what/why 等問句型小標，對齊使用者提問。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
