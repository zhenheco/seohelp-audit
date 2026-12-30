import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { noindexRule } from "./noindex.js";

function ctx(html: string, response?: Response): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
    response,
  };
}

function run(html: string, response?: Response) {
  const issues = noindexRule.run(ctx(html, response));

  if (issues instanceof Promise) {
    throw new Error("noindexRule must be synchronous");
  }

  return issues;
}

describe("noindexRule", () => {
  it("flags pages with a robots noindex meta tag as critical", () => {
    const issues = run(
      '<html><head><meta name="robots" content="index, noindex, follow"></head><body></body></html>',
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toEqual(
      expect.objectContaining({
        ruleId: "indexability.noindex",
        severity: "critical",
        riskLevel: "high",
        page: "https://example.com/",
        source: "html-scan",
        estimatedImpact: "high",
      }),
    );
  });

  it("flags robots meta names case-insensitively", () => {
    const issues = run(
      '<html><head><meta name="Robots" content="noindex"></head><body></body></html>',
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "indexability.noindex",
        severity: "critical",
      }),
    ]);
  });

  it("flags robots none directives as noindex", () => {
    const issues = run(
      '<html><head><meta name="robots" content="none"></head><body></body></html>',
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "indexability.noindex",
        severity: "critical",
      }),
    ]);
  });

  it("flags x-robots-tag noindex response headers", () => {
    const issues = run(
      "<html><head></head><body></body></html>",
      new Response("", { headers: { "X-Robots-Tag": "noindex" } }),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "indexability.noindex",
        severity: "critical",
      }),
    ]);
  });

  it("does not flag indexable pages", () => {
    expect(
      run(
        '<html><head><meta name="robots" content="index, follow"></head><body></body></html>',
      ),
    ).toEqual([]);
  });
});
