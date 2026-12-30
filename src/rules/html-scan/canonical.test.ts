import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { canonicalRule } from "./canonical.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("canonicalRule", () => {
  it("flags missing canonical as warning", () => {
    const issues = canonicalRule.run(ctx("<html><head></head></html>")) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("canonical.missing");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.estimatedImpact).toBe("medium");
  });

  it("flags blank canonical href as warning", () => {
    const issues = canonicalRule.run(
      ctx('<html><head><link rel="canonical" href="   "></head></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.current).toBe("");
  });

  it("does not flag present canonical href", () => {
    const issues = canonicalRule.run(
      ctx('<html><head><link rel="canonical" href="/page"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
