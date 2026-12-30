import type { Rule } from "../types.js";

export const h1DuplicateRule: Rule = {
  id: "h1.duplicate",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const h1Elements = ctx.$("h1");

    if (h1Elements.length <= 1) {
      return [];
    }

    const current = h1Elements
      .map((_index, element) =>
        ctx.$(element).text().trim().replace(/\s+/g, " "),
      )
      .get()
      .join("|");

    return [
      {
        ruleId: "h1.duplicate",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: "h1",
        current,
        source: "html-scan",
        estimatedImpact: "medium",
      },
    ];
  },
};
