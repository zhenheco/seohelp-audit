import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { entitySchemaRule, sameAsLowQualityRule } from "./entity-schema.js";

function ctx(head: string): RuleContext {
  const html = `<html><head>${head}</head><body><main>Guide</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("entitySchemaRule", () => {
  it("flags pages without Organization or Person JSON-LD carrying sameAs", () => {
    const issues = entitySchemaRule.run(
      ctx('<script type="application/ld+json">{"@type":"Organization","name":"Example"}</script>'),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.entity-schema.missing",
        severity: "warning",
        current: expect.stringContaining("Organization 或 Person"),
      }),
    ]);
  });

  it("does not flag Organization or Person sameAs arrays including @graph nodes", () => {
    expect(
      entitySchemaRule.run(
        ctx('<script type="application/ld+json">{"@type":"Person","name":"A","sameAs":["https://github.com/a"]}</script>'),
      ),
    ).toEqual([]);
    expect(
      entitySchemaRule.run(
        ctx('<script type="application/ld+json">{"@graph":[{"@type":"Organization","name":"Example","sameAs":["https://linkedin.com/company/example"]}]}</script>'),
      ),
    ).toEqual([]);
  });
});

describe("sameAsLowQualityRule", () => {
  it("flags sameAs arrays without any authoritative domains", () => {
    const issues = sameAsLowQualityRule.run(
      ctx('<script type="application/ld+json">{"@type":"Organization","sameAs":["https://instagram.com/example","https://example.com/about"]}</script>'),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.sameas-low-quality",
        severity: "info",
        current: expect.stringContaining("sameAs 未連到權威網域"),
      }),
    ]);
  });

  it("does not flag sameAs arrays with an authoritative domain", () => {
    expect(
      sameAsLowQualityRule.run(
        ctx('<script type="application/ld+json">{"@type":"Organization","sameAs":["https://www.linkedin.com/company/example"]}</script>'),
      ),
    ).toEqual([]);
  });
});
