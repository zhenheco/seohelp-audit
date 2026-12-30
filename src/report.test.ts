import { describe, expect, it } from "vitest";
import { textReport } from "./report.js";
import type { AuditIssue, AuditReport } from "./types.js";

function report(ruleIds: string[]): AuditReport {
  const all = 100;
  return {
    url: "https://a.example/",
    finalUrl: "https://a.example/",
    httpStatus: 200,
    scannedAt: "2026-01-01T00:00:00.000Z",
    healthScore: 89,
    healthScoreMultiDim: {
      overall: 89, technical: all, content: all, authority: all, ux: all,
      accessibility: all, security: all, aeo: all, geo: all,
    },
    issues: ruleIds.map((ruleId): AuditIssue => ({
      ruleId, severity: "warning", riskLevel: "low", page: "", current: "",
      source: "html-scan", estimatedImpact: "low",
    })),
  };
}

describe("textReport with few findings", () => {
  it.each([
    [["h1.missing", "og.title.missing"], "最該先修的 2 件事", "Fix these 2 things first"],
    [["h1.missing"], "最該先修的 1 件事", "Fix this first"],
    [[], "沒有發現需要修的地方", "Nothing to fix was found"],
  ])("adapts the heading to %j", (ids, zh, en) => {
    expect(textReport(report(ids), "zh-TW")).toContain(zh);
    expect(textReport(report(ids), "zh-TW")).not.toContain("其他發現");
    expect(textReport(report(ids), "en")).toContain(en);
  });
});
