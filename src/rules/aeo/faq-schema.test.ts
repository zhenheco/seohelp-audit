import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { faqSchemaRule } from "./faq-schema.js";

function ctx(head: string): RuleContext {
  const html = `<html><head>${head}</head><body><main><h1>Guide</h1></main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("faqSchemaRule", () => {
  it("flags pages without FAQPage, QAPage, or HowTo JSON-LD", () => {
    const issues = faqSchemaRule.run(
      ctx(`
        <script type="application/ld+json">
          {"@context":"https://schema.org","@type":"Article","headline":"Guide"}
        </script>
      `),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "aeo.faq-schema.missing",
        severity: "warning",
        current: expect.stringContaining("缺少 FAQPage、QAPage 或 HowTo"),
      }),
    ]);
  });

  it("does not flag FAQPage, QAPage, or HowTo JSON-LD including @graph nodes", () => {
    expect(
      faqSchemaRule.run(
        ctx('<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script>'),
      ),
    ).toEqual([]);
    expect(
      faqSchemaRule.run(
        ctx('<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"HowTo","name":"Setup"}]}</script>'),
      ),
    ).toEqual([]);
  });
});
