import { describe, expect, it } from "vitest";
import type { AuditIssue, AuditReport, AuditSeverity } from "./types.js";

describe("audit types", () => {
  it("AuditSeverity union has all expected members", () => {
    const values: AuditSeverity[] = ["critical", "warning", "info"];
    expect(values).toHaveLength(3);
  });

  it("AuditIssue object matches the shape", () => {
    const issue: AuditIssue = {
      ruleId: "meta.description.tooShort",
      severity: "critical",
      riskLevel: "low",
      page: "https://example.com",
      current: "",
      source: "html-scan",
      estimatedImpact: "high",
    };
    expect(issue.ruleId).toBe("meta.description.tooShort");
  });

  it("AuditReport object matches the shape", () => {
    const report: AuditReport = {
      url: "https://example.com",
      finalUrl: "https://example.com/",
      httpStatus: 200,
      scannedAt: new Date().toISOString(),
      healthScore: 89,
      healthScoreMultiDim: {
        overall: 89,
        technical: 88,
        content: 93,
        authority: 72,
        ux: 90,
        accessibility: 98,
        security: 100,
        aeo: 94,
        geo: 87,
      },
      issues: [],
    };
    expect(report.healthScore).toBe(report.healthScoreMultiDim.overall);
  });
});
