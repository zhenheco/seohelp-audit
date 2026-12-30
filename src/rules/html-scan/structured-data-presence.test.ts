import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { structuredDataPresenceRule } from "./structured-data-presence.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("structuredDataPresenceRule", () => {
  it("flags missing JSON-LD structured data as warning", () => {
    const issues = structuredDataPresenceRule.run(
      ctx("<html><head></head></html>"),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("structured-data.missing");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.estimatedImpact).toBe("medium");
  });

  it("does not flag when a JSON-LD script is present", () => {
    const issues = structuredDataPresenceRule.run(
      ctx('<html><head><script type="application/ld+json">{}</script></head></html>'),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });

  it("does not treat other script types as structured data", () => {
    const issues = structuredDataPresenceRule.run(
      ctx('<html><head><script type="application/json">{}</script></head></html>'),
    ) as AuditIssue[];

    expect(issues[0]?.ruleId).toBe("structured-data.missing");
  });
});
