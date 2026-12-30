import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { SCORE_CATEGORIES, type ScoreCategory } from "./score-category.js";
import type { Rule, RuleContext } from "./types.js";

describe("rule foundation types", () => {
  it("allows a typed Rule to run against a RuleContext", () => {
    const $ = cheerio.load("<main><h1>SEOHelp</h1></main>");
    const rule: Rule = {
      id: "test.rule",
      category: "technical",
      defaultSeverity: "warning",
      run(ctx) {
        return ctx.$("body").text().includes("SEOHelp")
          ? []
          : [
              {
                ruleId: "test.rule",
                severity: "warning",
                riskLevel: "low",
                page: ctx.pageUrl,
                current: ctx.html,
                source: "html-scan",
                estimatedImpact: "low",
              },
            ];
      },
    };
    const ctx: RuleContext = {
      pageUrl: "https://example.com",
      html: $.html(),
      $,
    };
    expect(rule.run(ctx)).toEqual([]);
  });

  it("contains every score category used by the score model", () => {
    const categories: ScoreCategory[] = [
      "technical",
      "content",
      "authority",
      "ux",
      "accessibility",
      "security",
      "aeo",
      "geo",
    ];
    expect(SCORE_CATEGORIES).toEqual(categories);
  });
});
