import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { factFluffRule } from "./fact-fluff.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("factFluffRule", () => {
  it("flags repeated marketing claims when stat density is low", () => {
    const issues = factFluffRule.run(
      ctx("<p>這是一套顛覆市場的革命性工具，提供業界領先體驗，協助品牌打造極致內容流程。</p>"),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.fact-fluff.high",
        severity: "info",
        current: expect.stringContaining("行銷形容詞"),
      }),
    ]);
  });

  it("does not flag when claims are backed by enough numeric signals", () => {
    const issues = factFluffRule.run(
      ctx("<p>這是一套顛覆市場的革命性工具，提供業界領先體驗。2024 年完成 12 次測試，提升 35%，支援 8 個流程。</p>"),
    );

    expect(issues).toEqual([]);
  });
});
