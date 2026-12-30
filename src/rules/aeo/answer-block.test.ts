import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { answerBlockRule } from "./answer-block.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("answerBlockRule", () => {
  it("flags pages without a direct answer paragraph near the start", () => {
    const issues = answerBlockRule.run(
      ctx(`
        <h1>AI SEO 顧問怎麼選</h1>
        <p>這篇文章會先說明背景、常見問題、服務比較與導入流程，幫助站主建立完整判斷架構。</p>
        <p>${"後續段落".repeat(80)}</p>
      `),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "aeo.answer-block.missing",
        severity: "warning",
        current: expect.stringContaining("前段缺少 30-80 字直接答案"),
      }),
    ]);
  });

  it("does not flag when the opening content has a concise direct answer", () => {
    const issues = answerBlockRule.run(
      ctx(`
        <h1>AI SEO 顧問怎麼選</h1>
        <p>AI SEO 顧問應先確認能否整合技術檢查、內容修復、搜尋成效追蹤與後續驗證，並用清楚數據交付可執行的改善建議。</p>
        <p>${"後續段落".repeat(80)}</p>
      `),
    );

    expect(issues).toEqual([]);
  });
});
