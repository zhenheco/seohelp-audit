import type { Rule } from "../types.js";

export const ogTitleRule: Rule = {
  id: "og.title.missing",
  category: "content",
  defaultSeverity: "warning",
  run(ctx) {
    const ogTitle =
      ctx.$('meta[property="og:title"]').attr("content")?.trim() ?? "";

    if (ogTitle) {
      return [];
    }

    return [
      {
        ruleId: "og.title.missing",
        severity: "warning",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: 'meta[property="og:title"]',
        current: "",
        source: "html-scan",
        estimatedImpact: "medium",
      },
    ];
  },
};
