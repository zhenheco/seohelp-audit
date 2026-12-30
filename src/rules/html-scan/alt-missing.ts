import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

export const altMissingRule: Rule = {
  id: "alt.missing",
  category: "accessibility",
  defaultSeverity: "warning",
  run(ctx) {
    const issues: AuditIssue[] = [];

    ctx.$("img").each((index, element) => {
      const alt = ctx.$(element).attr("alt");
      if (typeof alt === "string" && alt.trim()) {
        return;
      }

      const src = ctx.$(element).attr("src")?.trim() ?? "";
      const position = index + 1;
      const selector = src
        ? `img[src="${src}"]:nth-of-type(${position})`
        : `img:nth-of-type(${position})`;

      issues.push({
        ruleId: "alt.missing",
        severity: "warning",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector,
        current: "",
        source: "html-scan",
        estimatedImpact: "medium",
      });
    });

    return issues;
  },
};
