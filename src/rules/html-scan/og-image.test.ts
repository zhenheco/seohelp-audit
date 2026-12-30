import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { ogImageRule } from "./og-image.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("ogImageRule", () => {
  it("flags missing og:image as warning", () => {
    const issues = ogImageRule.run(ctx("<html><head></head></html>")) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("og.image.missing");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.estimatedImpact).toBe("high");
  });

  it("flags blank og:image content as warning", () => {
    const issues = ogImageRule.run(
      ctx('<html><head><meta property="og:image" content="   "></head></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.current).toBe("");
  });

  it("does not flag present og:image content", () => {
    const issues = ogImageRule.run(
      ctx('<html><head><meta property="og:image" content="https://example.com/og.png"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
