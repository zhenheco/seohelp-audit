import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { ogTitleRule } from "./og-title.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("ogTitleRule", () => {
  it("flags missing og:title as warning", () => {
    const issues = ogTitleRule.run(ctx("<html><head></head></html>")) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("og.title.missing");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.estimatedImpact).toBe("medium");
  });

  it("flags blank og:title content as warning", () => {
    const issues = ogTitleRule.run(
      ctx('<html><head><meta property="og:title" content="   "></head></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.current).toBe("");
  });

  it("does not flag present og:title content", () => {
    const issues = ogTitleRule.run(
      ctx('<html><head><meta property="og:title" content="Example Title"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
