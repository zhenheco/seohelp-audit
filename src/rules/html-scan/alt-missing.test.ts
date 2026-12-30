import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { altMissingRule } from "./alt-missing.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("altMissingRule", () => {
  it("flags an image without alt as warning", () => {
    const issues = altMissingRule.run(
      ctx('<html><body><img src="/a.png"></body></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("alt.missing");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.selector).toBe('img[src="/a.png"]:nth-of-type(1)');
  });

  it("flags blank alt text as missing", () => {
    const issues = altMissingRule.run(
      ctx('<html><body><img src="/a.png" alt="   "></body></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.current).toBe("");
  });

  it("does not flag images with non-empty alt text", () => {
    const issues = altMissingRule.run(
      ctx('<html><body><img src="/a.png" alt="A description"></body></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
