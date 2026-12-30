import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { semanticHtmlRule } from "./semantic-html.js";

function ctx(body: string): RuleContext {
  const html = `<html><body>${body}</body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("semanticHtmlRule", () => {
  it("flags pages without main or article landmarks", () => {
    const issues = semanticHtmlRule.run(ctx("<div><h1>Guide</h1></div>"));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.semantic-html.missing",
        severity: "info",
        current: expect.stringContaining("缺少 <main> 或 <article>"),
      }),
    ]);
  });

  it("does not flag pages with main or article landmarks", () => {
    expect(semanticHtmlRule.run(ctx("<main><h1>Guide</h1></main>"))).toEqual([]);
    expect(semanticHtmlRule.run(ctx("<article><h1>Guide</h1></article>"))).toEqual([]);
  });
});
