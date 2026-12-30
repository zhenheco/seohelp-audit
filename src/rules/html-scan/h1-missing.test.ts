import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { h1MissingRule } from "./h1-missing.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("h1MissingRule", () => {
  it("flags missing h1 as critical", () => {
    const issues = h1MissingRule.run(
      ctx("<html><body><p>nothing</p></body></html>"),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("h1.missing");
    expect(issues[0]?.severity).toBe("critical");
    expect(issues[0]?.estimatedImpact).toBe("high");
  });

  it("does not flag a single h1", () => {
    const issues = h1MissingRule.run(
      ctx("<html><body><h1>Title</h1></body></html>"),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });

  it("does not emit the missing rule for duplicate h1 elements", () => {
    const issues = h1MissingRule.run(
      ctx("<html><body><h1>A</h1><h1>B</h1></body></html>"),
    ) as AuditIssue[];

    expect(issues).toEqual([]);
  });
});
