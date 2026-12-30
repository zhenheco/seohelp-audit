import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

function headingLevel(tagName: string): number {
  return Number(tagName.slice(1));
}

export const headingHierarchyRule: Rule = {
  id: "heading.hierarchy.skip",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const issues: AuditIssue[] = [];
    let previousLevel = 0;
    const headingCounts: Record<string, number> = { h1: 0, h2: 0, h3: 0 };

    ctx.$("h1,h2,h3").each((_, element) => {
      const tagName = element.tagName.toLowerCase();
      const level = headingLevel(tagName);
      const text = ctx.$(element).text().trim().replace(/\s+/g, " ");
      const selectorIndex = (headingCounts[tagName] ?? 0) + 1;
      headingCounts[tagName] = selectorIndex;
      const selector = `${tagName}:nth-of-type(${selectorIndex})`;

      if (!text) {
        issues.push({
          ruleId: "heading.empty",
          severity: "warning",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector,
          current: "",
          suggested: "移除空標題，或補上能描述段落主題的文字。",
          source: "html-scan",
          estimatedImpact: "low",
        });
      }

      if (previousLevel > 0 && level - previousLevel > 1) {
        issues.push({
          ruleId: "heading.hierarchy.skip",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector,
          current: `${previousLevel}->${level}: ${text}`,
          suggested: `在 ${tagName.toUpperCase()} 前補上 H${level - 1}，或將此標題調整成 H${previousLevel + 1}。`,
          source: "html-scan",
          estimatedImpact: "medium",
        });
      }

      previousLevel = level;
    });

    return issues;
  },
};
