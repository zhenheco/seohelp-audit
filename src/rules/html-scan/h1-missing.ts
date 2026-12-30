import type { Rule } from "../types.js";

export const h1MissingRule: Rule = {
  id: "h1.missing",
  category: "technical",
  defaultSeverity: "critical",
  run(ctx) {
    if (ctx.$("h1").length > 0) {
      return [];
    }

    return [
      {
        ruleId: "h1.missing",
        severity: "critical",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: "h1",
        current: "",
        source: "html-scan",
        estimatedImpact: "high",
      },
    ];
  },
};
