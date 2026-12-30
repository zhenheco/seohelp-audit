import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { AuditIssue } from "../../types.js";
import type { RuleContext } from "../types.js";
import { imageOptimisationRule } from "./optimisation.js";

function ctx(body: string): RuleContext {
  const html = `<html><body>${body}</body></html>`;
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

function run(body: string): AuditIssue[] {
  return imageOptimisationRule.run(ctx(body)) as AuditIssue[];
}

describe("imageOptimisationRule", () => {
  it("flags legacy image format, missing lazy, and missing dimensions", () => {
    const issues = run(`
      <img src="/hero.avif" alt="Hero" width="1200" height="630">
      <img src="/card.jpg" alt="Card">
    `);

    expect(issues.map((issue) => issue.ruleId)).toEqual([
      "image.legacy-format",
      "image.no-lazy",
      "image.no-dimensions",
    ]);
    expect(issues.map((issue) => issue.severity)).toEqual([
      "info",
      "info",
      "warning",
    ]);
    expect(issues.map((issue) => issue.estimatedImpact)).toEqual([
      "medium",
      "low",
      "medium",
    ]);
  });

  it("exempts the first image in DOM order from lazy loading", () => {
    const issues = run(`
      <img src="/hero.avif" alt="Hero" width="1200" height="630">
      <img src="/second.avif" alt="Second" width="800" height="450">
    `);

    expect(issues.map((issue) => issue.ruleId)).toEqual(["image.no-lazy"]);
    expect(issues[0]?.selector).toBe('img[src="/second.avif"]');
  });

  it("does not flag modern responsive images with lazy loading and dimensions", () => {
    const issues = run(
      '<img src="/hero.avif" alt="Hero" loading="lazy" width="1200" height="630">',
    );

    expect(issues).toEqual([]);
  });

  it("flags dimensions when width is present but height is missing", () => {
    const issues = run(
      '<img src="/hero.avif" alt="Hero" loading="lazy" width="1200">',
    );

    expect(
      issues.some((issue) => issue.ruleId === "image.no-dimensions"),
    ).toBe(true);
  });

  it("flags dimensions when height is present but width is missing", () => {
    const issues = run(
      '<img src="/hero.avif" alt="Hero" loading="lazy" height="630">',
    );

    expect(
      issues.some((issue) => issue.ruleId === "image.no-dimensions"),
    ).toBe(true);
  });

  it("does not treat data URLs as legacy file formats", () => {
    const issues = run(
      '<img src="data:image/png;base64,abc" loading="lazy" width="1" height="1">',
    );

    expect(
      issues.some((issue) => issue.ruleId === "image.legacy-format"),
    ).toBe(false);
  });

  it("does not flag legacy picture fallback when WebP and AVIF sources exist", () => {
    const issues = run(`
      <picture>
        <source srcset="/hero.avif" type="image/avif">
        <source srcset="/hero.webp" type="image/webp">
        <img src="/hero.jpg" alt="Hero" loading="lazy" width="1200" height="630">
      </picture>
    `);

    expect(issues).toEqual([]);
  });

  it("flags legacy picture fallback without WebP source", () => {
    const issues = run(`
      <picture>
        <source srcset="/hero.avif" type="image/avif">
        <img src="/hero.png" alt="Hero" loading="lazy" width="1200" height="630">
      </picture>
    `);

    expect(issues.map((issue) => issue.ruleId)).toEqual([
      "image.legacy-format",
    ]);
  });
});
