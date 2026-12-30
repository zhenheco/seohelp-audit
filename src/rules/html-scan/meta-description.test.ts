import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { metaDescriptionRule } from "./meta-description.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("metaDescriptionRule", () => {
  it("flags missing meta description as critical", () => {
    const issues = metaDescriptionRule.run(
      ctx("<html><head></head><body></body></html>"),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("meta.description.tooShort");
    expect(issues[0]?.severity).toBe("critical");
    expect(issues[0]?.estimatedImpact).toBe("high");
  });

  it("flags short meta description as warning", () => {
    const issues = metaDescriptionRule.run(
      ctx('<html><head><meta name="description" content="too short"></head></html>'),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("meta.description.tooShort");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.current).toBe("too short");
  });

  it("does not flag meta description with at least 50 characters", () => {
    const desc = "A".repeat(60);
    const issues = metaDescriptionRule.run(
      ctx(`<html><head><meta name="description" content="${desc}"></head></html>`),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
