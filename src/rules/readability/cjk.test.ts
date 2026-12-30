import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { cjkReadabilityRule } from "./cjk.js";

function run(body: string) {
  const html = `<html><body>${body}</body></html>`;
  const $ = cheerio.load(html);
  return cjkReadabilityRule.run({ pageUrl: "https://example.com", html, $ });
}

describe("cjkReadabilityRule", () => {
  it("flags long CJK paragraphs", () => {
    const long = "這是一段很長的中文內容".repeat(30);
    const issues = run(`<p>${long}</p>`);
    expect(
      issues.some((issue) => issue.ruleId === "readability.cjk.long-paragraph"),
    ).toBe(true);
  });

  it("does not flag concise CJK paragraphs with connectors", () => {
    const issues = run("<p>首先，這段文字清楚說明重點。因此，讀者可以快速理解。</p>");
    expect(issues).toEqual([]);
  });

  it("flags medium CJK paragraphs with no connector words", () => {
    const text = "這段內容描述產品功能與服務流程".repeat(8);
    const issues = run(`<p>${text}</p>`);
    expect(
      issues.some((issue) => issue.ruleId === "readability.cjk.no-connector"),
    ).toBe(true);
  });

  it("detects CJK characters in mixed Chinese and English paragraphs", () => {
    const text = `${"SEOHelp 平台可以協助團隊整理網站內容與技術問題".repeat(5)} Next steps`;
    const issues = run(`<p>${text}</p>`);
    expect(
      issues.some((issue) => issue.ruleId === "readability.cjk.no-connector"),
    ).toBe(true);
  });
});
