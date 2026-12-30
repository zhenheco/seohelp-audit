import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { questionHeadingsRule } from "./question-headings.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("questionHeadingsRule", () => {
  it("flags pages when all H2 and H3 headings lack question patterns", () => {
    const issues = questionHeadingsRule.run(
      ctx(`
        <h2>服務比較</h2>
        <h3>導入流程</h3>
      `),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "aeo.question-headings.missing",
        severity: "info",
        current: expect.stringContaining("H2/H3 缺少問句型標題"),
      }),
    ]);
  });

  it("does not flag Chinese or English question headings", () => {
    expect(questionHeadingsRule.run(ctx("<h2>如何選擇 AI SEO 顧問</h2>"))).toEqual([]);
    expect(questionHeadingsRule.run(ctx("<h3>What should a SEO audit include?</h3>"))).toEqual([]);
  });
});
