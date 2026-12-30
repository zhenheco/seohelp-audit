import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { robotsDisallowRule } from "./robots-disallow.js";

function ctx(robotsTxt?: string): RuleContext {
  const html = "<html><body></body></html>";
  return {
    pageUrl: "https://example.com/path",
    html,
    $: cheerio.load(html),
    robotsTxt,
  };
}

describe("robotsDisallowRule", () => {
  it("flags a wildcard Disallow root directive as critical", async () => {
    const issues = await robotsDisallowRule.run(
      ctx("User-agent: *\nDisallow: /"),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "indexability.robots-disallow",
        severity: "critical",
        riskLevel: "high",
        page: "https://example.com/path",
        current: "User-agent: * blocks /",
        estimatedImpact: "high",
      }),
    ]);
  });

  it("does not flag when root is explicitly allowed", async () => {
    await expect(
      robotsDisallowRule.run(ctx("User-agent: *\nDisallow: /\nAllow: /")),
    ).resolves.toEqual([]);
  });

  it("does not fetch or flag when robots.txt is absent from context", async () => {
    await expect(robotsDisallowRule.run(ctx())).resolves.toEqual([]);
  });
});
