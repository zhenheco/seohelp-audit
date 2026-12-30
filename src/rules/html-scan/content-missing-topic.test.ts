import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { contentMissingTopicRule } from "./content-missing-topic.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("contentMissingTopicRule", () => {
  it("flags each keyword when meta keywords exist but blog links are sparse", () => {
    const issues = contentMissingTopicRule.run(
      ctx('<html><head><meta name="keywords" content="seo,audit"></head><body></body></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(2);
    expect(issues[0]?.ruleId).toBe("content.missing-topic");
    expect(issues[0]?.severity).toBe("info");
    expect(issues[0]?.current).toBe("seo");
    expect(issues[0]?.suggested).toBe("/blog/seo");
    expect(issues[1]?.suggested).toBe("/blog/audit");
  });

  it("deduplicates trimmed keywords split by comma variants", () => {
    const issues = contentMissingTopicRule.run(
      ctx('<html><head><meta name="keywords" content="seo, seo，audit"></head></html>'),
    ) as AuditIssue[];

    expect(issues.map((issue) => issue.current)).toEqual(["seo", "audit"]);
  });

  it("keeps the first of each repeated keyword, in page order", () => {
    const issues = contentMissingTopicRule.run(
      ctx('<meta name="keywords" content="b,,a, b ,c,a，SEO,seo">'),
    ) as AuditIssue[];

    expect(issues.map((issue) => issue.current)).toEqual(["b", "a", "c", "SEO", "seo"]);
  });

  it("does not flag when at least three blog links exist", () => {
    const issues = contentMissingTopicRule.run(
      ctx(
        '<html><head><meta name="keywords" content="seo,audit"></head><body><a href="/blog/a"></a><a href="/blog/b"></a><a href="https://example.com/blog/c"></a></body></html>',
      ),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
