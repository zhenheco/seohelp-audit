import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";
import { isPathBlocked, parseRobots } from "../geo/robots.js";

function wildcardRootBlocked(robotsTxt: string): boolean {
  const wildcardGroups = parseRobots(robotsTxt).filter((group) =>
    group.agents.includes("*"),
  );
  if (wildcardGroups.length === 0) {
    return false;
  }

  const mergedGroup = {
    agents: ["*"],
    disallows: wildcardGroups.flatMap((group) => group.disallows),
    allows: wildcardGroups.flatMap((group) => group.allows),
  };

  return isPathBlocked(mergedGroup, "/");
}

export const robotsDisallowRule = {
  id: "indexability.robots-disallow",
  category: "technical",
  defaultSeverity: "critical",
  async run(ctx) {
    if (!ctx.robotsTxt || !wildcardRootBlocked(ctx.robotsTxt)) {
      return [];
    }

    return [
      {
        ruleId: "indexability.robots-disallow",
        severity: "critical",
        riskLevel: "high",
        page: ctx.pageUrl,
        current: "User-agent: * blocks /",
        suggested:
          "移除 robots.txt 的全站 Disallow: /，或加入明確 Allow 規則避免封鎖可索引頁面。",
        source: "html-scan",
        estimatedImpact: "high",
      } satisfies AuditIssue,
    ];
  },
} satisfies Rule;
