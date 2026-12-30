import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { freshnessRule } from "./freshness.js";

function ctx(markup: string): RuleContext {
  const html = `<html><head></head><body><main>${markup}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("freshnessRule", () => {
  it("flags pages without JSON-LD dates or time datetime", () => {
    const issues = freshnessRule.run(ctx("<article><h1>Guide</h1></article>"));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.freshness.missing",
        severity: "info",
        current: expect.stringContaining("datePublished/dateModified"),
      }),
    ]);
  });

  it("does not flag JSON-LD dates or time datetime", () => {
    expect(
      freshnessRule.run(
        ctx('<script type="application/ld+json">{"@type":"Article","dateModified":"2026-01-01"}</script>'),
      ),
    ).toEqual([]);
    expect(freshnessRule.run(ctx('<time datetime="2026-01-01">2026/01/01</time>'))).toEqual([]);
  });
});
