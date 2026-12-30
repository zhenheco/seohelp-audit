import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { statDensityRule } from "./stat-density.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("statDensityRule", () => {
  it("flags long body copy with fewer than one numeric signal per 100 words", () => {
    const issues = statDensityRule.run(
      ctx(`<p>${"內容".repeat(250)} 2026 年提升 5% 並完成 3 項任務。</p>`),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.stat-density.low",
        severity: "info",
        current: expect.stringContaining("數字訊號密度低於每 100 字 1 個"),
      }),
    ]);
  });

  it("does not flag short copy or long copy with enough numeric signals", () => {
    expect(statDensityRule.run(ctx(`<p>${"內容".repeat(100)} 2026 年成長 5%</p>`))).toEqual([]);
    expect(
      statDensityRule.run(
        ctx(`<p>${"內容".repeat(250)} 2020 2021 2022 2023 2024 2025 20% 30%</p>`),
      ),
    ).toEqual([]);
  });
});
