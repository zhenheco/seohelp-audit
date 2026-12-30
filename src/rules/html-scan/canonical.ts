import type { Rule } from "../types.js";

export const canonicalRule: Rule = {
  id: "canonical.missing",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const canonicalHref =
      ctx.$('link[rel="canonical"]').attr("href")?.trim() ?? "";

    if (canonicalHref) {
      return [];
    }

    return [
      {
        ruleId: "canonical.missing",
        severity: "warning",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: 'link[rel="canonical"]',
        current: "",
        source: "html-scan",
        estimatedImpact: "medium",
      },
    ];
  },
};
