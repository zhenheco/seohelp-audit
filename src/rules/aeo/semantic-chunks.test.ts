import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { semanticChunksRule } from "./semantic-chunks.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("semanticChunksRule", () => {
  it("flags pages where adjacent H2 sections are too long on average", async () => {
    const issues = await semanticChunksRule.run(
      ctx(`<h2>第一段</h2><p>${"段落".repeat(151)}</p><h2>第二段</h2><p>短內容</p>`),
    );

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "aeo.semantic-chunks.poor",
        severity: "info",
        current: expect.stringContaining("H2 區塊平均超過 300 字"),
      }),
    ]);
  });

  it("flags long pages with zero or one H2", async () => {
    const issues = await semanticChunksRule.run(
      ctx(`<h2>完整指南</h2><p>${"內容".repeat(301)}</p>`),
    );

    expect(issues[0]).toEqual(
      expect.objectContaining({
        ruleId: "aeo.semantic-chunks.poor",
        current: expect.stringContaining("全文超過 600 字但 H2 不足"),
      }),
    );
  });

  it("does not flag pages split into compact H2 sections", async () => {
    const issues = await semanticChunksRule.run(
      ctx(`<h2>第一段</h2><p>${"段落".repeat(60)}</p><h2>第二段</h2><p>${"內容".repeat(60)}</p>`),
    );

    expect(issues).toEqual([]);
  });
});
