import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { LinkCheck, RuleContext } from "../types.js";
import { brokenLinkRateRule } from "./broken-rate.js";

function ctx(linkChecks: LinkCheck[]): RuleContext {
  const html = "<html><body></body></html>";
  return {
    pageUrl: "https://example.com/page",
    html,
    $: cheerio.load(html),
    linkChecks,
  };
}

function linkChecks(total: number, brokenIndexes: number[]): LinkCheck[] {
  const broken = new Set(brokenIndexes);
  return Array.from({ length: total }, (_, index) => ({
    url: `https://example.com/link-${index + 1}`,
    status: broken.has(index) ? 404 : 200,
    ok: !broken.has(index),
  }));
}

function run(checks: LinkCheck[]) {
  const issues = brokenLinkRateRule.run(ctx(checks));

  if (issues instanceof Promise) {
    throw new Error("brokenLinkRateRule must be synchronous");
  }

  return issues;
}

describe("brokenLinkRateRule", () => {
  it("aggregates broken links into one high-ratio issue", () => {
    const issues = run(linkChecks(10, [0, 2, 5, 8]));

    expect(issues).toHaveLength(1);
    expect(issues[0]).toEqual(
      expect.objectContaining({
        ruleId: "links.broken-rate",
        severity: "critical",
        riskLevel: "high",
        page: "https://example.com/page",
        current: "broken=4 total=10 rate=40%",
        source: "internal-links",
        estimatedImpact: "high",
      }),
    );
  });

  it("does not emit when no checked links are broken", () => {
    expect(run(linkChecks(10, []))).toEqual([]);
  });

  it("downgrades severity for lower broken-link ratios", () => {
    expect(run(linkChecks(10, [1]))).toEqual([
      expect.objectContaining({
        ruleId: "links.broken-rate",
        severity: "warning",
        riskLevel: "medium",
        current: "broken=1 total=10 rate=10%",
      }),
    ]);
  });
});
