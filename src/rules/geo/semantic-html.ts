import type { Rule } from "../types.js";

export const semanticHtmlRule: Rule = {
  id: "geo.semantic-html.missing",
  category: "geo",
  defaultSeverity: "info",
  run(ctx) {
    if (ctx.$("main,article").length > 0) {
      return [];
    }

    return [
      {
        ruleId: "geo.semantic-html.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: "body",
        current: "頁面缺少 <main> 或 <article> 語意容器。",
        suggested: "用 <main> 包住主要內容，或用 <article> 標示可獨立引用的文章/指南內容。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
