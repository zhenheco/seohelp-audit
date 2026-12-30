import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../../types.js";
import { h1DuplicateRule } from "./h1-duplicate.js";
import type { RuleContext } from "../types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

describe("h1DuplicateRule", () => {
  it("flags duplicate h1 elements as warning", () => {
    const issues = h1DuplicateRule.run(
      ctx("<html><body><h1>A</h1><h1>B</h1></body></html>"),
    ) as AuditIssue[];

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("h1.duplicate");
    expect(issues[0]?.severity).toBe("warning");
    expect(issues[0]?.current).toBe("A|B");
  });

  it("normalizes duplicate h1 text whitespace", () => {
    const issues = h1DuplicateRule.run(
      ctx("<html><body><h1>A   one</h1><h1>B\n two</h1></body></html>"),
    ) as AuditIssue[];

    expect(issues[0]?.current).toBe("A one|B two");
  });

  it("does not flag zero or one h1 elements", () => {
    const withoutH1 = h1DuplicateRule.run(ctx("<html><body></body></html>"));
    const withOneH1 = h1DuplicateRule.run(
      ctx("<html><body><h1>Title</h1></body></html>"),
    );

    expect(withoutH1).toEqual([]);
    expect(withOneH1).toEqual([]);
  });
});
