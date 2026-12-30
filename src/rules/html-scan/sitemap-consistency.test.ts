import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { sitemapConsistencyRule } from "./sitemap-consistency.js";
import type { RuleContext } from "../types.js";

function ctx(html: string, pageUrl = "https://example.com/"): RuleContext {
  return {
    pageUrl,
    html,
    $: cheerio.load(html),
  };
}

describe("sitemapConsistencyRule", () => {
  it("flags canonical pointing to a different host as warning", () => {
    const issues = sitemapConsistencyRule.run(
      ctx('<html><head><link rel="canonical" href="https://other.example/x"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("sitemap.inconsistent");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.current).toBe("https://other.example/x");
  });

  it("does not flag canonical URLs on the same host", () => {
    const issues = sitemapConsistencyRule.run(
      ctx('<html><head><link rel="canonical" href="/x"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });

  it("does not flag pages without a canonical URL", () => {
    const issues = sitemapConsistencyRule.run(ctx("<html><head></head></html>")) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
