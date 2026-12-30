import type { Rule } from "../types.js";

export const structuredDataPresenceRule: Rule = {
  id: "structured-data.missing",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    if (ctx.$('script[type="application/ld+json"]').length > 0) {
      return [];
    }

    return [
      {
        ruleId: "structured-data.missing",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'script[type="application/ld+json"]',
        current: "",
        source: "html-scan",
        estimatedImpact: "medium",
      },
    ];
  },
};
