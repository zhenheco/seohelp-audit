import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { AuditIssue } from "../../types.js";
import type { RuleContext } from "../types.js";
import { schemaValidateRule } from "./validate.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com",
    html,
    $: cheerio.load(html),
  };
}

function run(script: string): AuditIssue[] {
  const html = `<html><head>${script}</head><body></body></html>`;
  return schemaValidateRule.run(ctx(html)) as AuditIssue[];
}

describe("schemaValidateRule", () => {
  it("flags invalid JSON-LD", () => {
    const issues = run('<script type="application/ld+json">{bad}</script>');

    expect(issues[0]?.ruleId).toBe("schema.invalid");
    expect(issues[0]?.severity).toBe("warning");
  });

  it("skips schema types without required property rules", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"WebSite","url":"https://example.com"}
      </script>
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Person","name":"A"}
      </script>
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"https://schema.org/Article","headline":"Guide"}
      </script>
    `);

    expect(issues).toEqual([]);
  });

  it("flags missing @type", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","headline":"Guide"}
      </script>
    `);

    expect(issues[0]?.ruleId).toBe("schema.invalid");
    expect(issues[0]?.current).toBe("JSON-LD node is missing @type");
  });

  it("flags malformed @type shape", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":{"name":"Article"},"headline":"Guide"}
      </script>
    `);

    expect(issues[0]?.ruleId).toBe("schema.invalid");
    expect(issues[0]?.current).toBe("JSON-LD @type must be a string or array of strings");
  });

  it("does not flag valid Article JSON-LD with required properties", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Article","headline":"Guide","author":{"@type":"Person","name":"A"}}
      </script>
    `);

    expect(issues).toEqual([]);
  });

  it("flags missing required property for known schema type", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Article","author":{"@type":"Person","name":"A"}}
      </script>
    `);

    expect(issues[0]?.ruleId).toBe("schema.missing-required-prop");
    expect(issues[0]?.current).toContain("Article.headline");
  });

  it("validates multiple JSON-LD blocks independently", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Article","headline":"Guide"}
      </script>
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Product"}
      </script>
    `);

    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("schema.missing-required-prop");
    expect(issues[0]?.current).toBe("Product.name");
  });

  it("validates nodes inside @graph arrays", () => {
    const issues = run(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@graph":[{"@type":"Organization"}]}
      </script>
    `);

    expect(issues[0]?.ruleId).toBe("schema.missing-required-prop");
    expect(issues[0]?.current).toBe("Organization.name");
  });
});
