import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { thinContentRule } from "./thin-content.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main><p>${body}</p></main></body></html>`;
  return {
    pageUrl: "https://example.com/article",
    html,
    $: cheerio.load(html),
  };
}

function run(body: string) {
  const issues = thinContentRule.run(ctx(body));

  if (issues instanceof Promise) {
    throw new Error("thinContentRule must be synchronous");
  }

  return issues;
}

describe("thinContentRule", () => {
  it("does not flag 200 Chinese characters as thin content", () => {
    expect(run("內容".repeat(100))).toEqual([]);
  });

  it("flags 40 English words as thin content", () => {
    const body = Array.from({ length: 40 }, (_, index) => `word${index}`).join(
      " ",
    );

    expect(run(body)).toEqual([
      expect.objectContaining({
        ruleId: "content.thin",
        severity: "warning",
        riskLevel: "medium",
        current: "content_units=40",
      }),
    ]);
  });

  it("flags 30 Chinese characters as thin content", () => {
    expect(run("內容".repeat(15))).toEqual([
      expect.objectContaining({
        ruleId: "content.thin",
        severity: "warning",
        riskLevel: "medium",
        current: "content_units=30",
      }),
    ]);
  });
});
