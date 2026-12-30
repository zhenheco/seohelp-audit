import type { Rule } from "../types.js";

export const metaDescriptionRule: Rule = {
  id: "meta.description.tooShort",
  category: "content",
  defaultSeverity: "warning",
  run(ctx) {
    const metaDesc =
      ctx.$('meta[name="description"]').attr("content")?.trim() ?? "";

    if (!metaDesc) {
      return [
        {
          ruleId: "meta.description.tooShort",
          severity: "critical",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector: 'meta[name="description"]',
          current: "",
          source: "html-scan",
          estimatedImpact: "high",
        },
      ];
    }

    if (metaDesc.length < 50) {
      return [
        {
          ruleId: "meta.description.tooShort",
          severity: "warning",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector: 'meta[name="description"]',
          current: metaDesc,
          source: "html-scan",
          estimatedImpact: "medium",
        },
      ];
    }

    return [];
  },
};
