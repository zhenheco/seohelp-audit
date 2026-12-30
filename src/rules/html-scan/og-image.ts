import type { Rule } from "../types.js";

export const ogImageRule: Rule = {
  id: "og.image.missing",
  category: "content",
  defaultSeverity: "warning",
  run(ctx) {
    const ogImage =
      ctx.$('meta[property="og:image"]').attr("content")?.trim() ?? "";

    if (ogImage) {
      return [];
    }

    return [
      {
        ruleId: "og.image.missing",
        severity: "warning",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: 'meta[property="og:image"]',
        current: "",
        source: "html-scan",
        estimatedImpact: "high",
      },
    ];
  },
};
