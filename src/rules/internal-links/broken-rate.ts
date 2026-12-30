import type { AuditIssue, AuditRiskLevel, AuditSeverity } from "../../types.js";
import type { LinkCheck, Rule } from "../types.js";

interface SeverityProfile {
  severity: AuditSeverity;
  riskLevel: AuditRiskLevel;
  estimatedImpact: AuditIssue["estimatedImpact"];
}

function profileForRate(rate: number): SeverityProfile {
  if (rate >= 0.3) {
    return { severity: "critical", riskLevel: "high", estimatedImpact: "high" };
  }
  if (rate >= 0.1) {
    return {
      severity: "warning",
      riskLevel: "medium",
      estimatedImpact: "medium",
    };
  }
  return { severity: "info", riskLevel: "low", estimatedImpact: "low" };
}

function brokenChecks(linkChecks: readonly LinkCheck[]): LinkCheck[] {
  return linkChecks.filter((check) => !check.ok);
}

export const brokenLinkRateRule = {
  id: "links.broken-rate",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const linkChecks = ctx.linkChecks ?? [];
    const total = linkChecks.length;
    const broken = brokenChecks(linkChecks).length;

    if (total === 0 || broken === 0) {
      return [];
    }

    const rate = broken / total;
    const ratePercent = Math.round(rate * 100);
    const profile = profileForRate(rate);

    return [
      {
        ruleId: "links.broken-rate",
        severity: profile.severity,
        riskLevel: profile.riskLevel,
        page: ctx.pageUrl,
        current: `broken=${broken} total=${total} rate=${ratePercent}%`,
        suggested:
          "修正或移除壞掉的內部連結，優先處理導覽、內容主路徑與高流量頁面。",
        source: "internal-links",
        estimatedImpact: profile.estimatedImpact,
      },
    ];
  },
} satisfies Rule;
