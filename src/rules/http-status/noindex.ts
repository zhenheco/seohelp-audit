import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

const ROBOTS_META_NAMES = new Set(["robots", "googlebot"]);
const NOINDEX_DIRECTIVES = new Set(["noindex", "none"]);

function robotsTokens(content: string): string[] {
  return content
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

function directiveFromToken(token: string): string {
  return token.includes(":") ? token.split(":").pop()?.trim() ?? "" : token;
}

function hasNoindexDirective(content: string): boolean {
  return robotsTokens(content).some((token) =>
    NOINDEX_DIRECTIVES.has(directiveFromToken(token)),
  );
}

function createNoindexIssue(
  pageUrl: string,
  selector: string,
  current: string,
): AuditIssue {
  return {
    ruleId: "indexability.noindex",
    severity: "critical",
    riskLevel: "high",
    page: pageUrl,
    selector,
    current: current.trim(),
    suggested: "移除 noindex，或確認此頁不需要被搜尋引擎索引。",
    source: "html-scan",
    estimatedImpact: "high",
  };
}

export const noindexRule = {
  id: "indexability.noindex",
  category: "technical",
  defaultSeverity: "critical",
  run(ctx) {
    const issues: AuditIssue[] = [];

    ctx.$("meta[name]").each((_index, element) => {
      const name = ctx.$(element).attr("name")?.trim().toLowerCase() ?? "";
      if (!ROBOTS_META_NAMES.has(name)) {
        return;
      }

      const content = ctx.$(element).attr("content") ?? "";
      if (!hasNoindexDirective(content)) {
        return;
      }

      issues.push(createNoindexIssue(ctx.pageUrl, `meta[name="${name}"]`, content));
    });

    const xRobotsTag = ctx.response?.headers.get("x-robots-tag") ?? "";
    if (hasNoindexDirective(xRobotsTag)) {
      issues.push(createNoindexIssue(ctx.pageUrl, "x-robots-tag", xRobotsTag));
    }

    return issues.slice(0, 1);
  },
} satisfies Rule;
