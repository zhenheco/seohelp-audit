import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { AuditIssue } from "../../types.js";
import { hreflangConsistencyRule } from "./consistency.js";

function run(head: string, pageUrl = "https://example.com/en"): AuditIssue[] {
  const html = `<html><head>${head}</head><body></body></html>`;
  const $ = cheerio.load(html);
  return hreflangConsistencyRule.run({ pageUrl, html, $ }) as AuditIssue[];
}

describe("hreflangConsistencyRule", () => {
  it("flags hreflang sets missing a self-reference", () => {
    const issues = run(`
      <link rel="alternate" hreflang="zh-TW" href="https://example.com/zh">
      <link rel="alternate" hreflang="x-default" href="https://example.com">
    `);

    expect(issues[0]?.ruleId).toBe("hreflang.mismatch");
    expect(issues[0]?.severity).toBe("warning");
  });

  it("does not flag a complete self-reference and x-default set", () => {
    const issues = run(`
      <link rel="alternate" hreflang="en" href="https://example.com/en">
      <link rel="alternate" hreflang="zh-TW" href="https://example.com/zh">
      <link rel="alternate" hreflang="x-default" href="https://example.com">
    `);

    expect(issues).toEqual([]);
  });

  it("flags missing x-default", () => {
    const issues = run(`
      <link rel="alternate" hreflang="en" href="https://example.com/en">
      <link rel="alternate" hreflang="zh-TW" href="https://example.com/zh">
    `);

    expect(
      issues.some((issue) => issue.ruleId === "hreflang.missing-x-default"),
    ).toBe(true);
  });

  it("does not require x-default for a single hreflang variant", () => {
    const issues = run(`
      <link rel="alternate" hreflang="en" href="https://example.com/en">
    `);

    expect(issues).toEqual([]);
  });

  it("flags hreflang alternates missing href", () => {
    const issues = run(`
      <link rel="alternate" hreflang="zh-TW">
    `);

    expect(
      issues.some(
        (issue) =>
          issue.ruleId === "hreflang.mismatch" &&
          issue.current === "empty href",
      ),
    ).toBe(true);
  });

  it("flags hreflang alternates with empty hreflang", () => {
    const issues = run(`
      <link rel="alternate" hreflang="" href="https://example.com/zh">
    `);

    expect(
      issues.some(
        (issue) =>
          issue.ruleId === "hreflang.mismatch" &&
          issue.current === "empty hreflang",
      ),
    ).toBe(true);
  });

  it("does not emit malformed hreflang issues for well-formed alternates", () => {
    const issues = run(`
      <link rel="alternate" hreflang="en" href="https://example.com/en">
    `);

    expect(
      issues.some(
        (issue) =>
          issue.current === "empty href" ||
          issue.current === "empty hreflang",
      ),
    ).toBe(false);
  });
});
