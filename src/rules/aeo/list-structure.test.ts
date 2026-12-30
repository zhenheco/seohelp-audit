import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { listStructureRule } from "./list-structure.js";

function ctx(body: string): RuleContext {
  const html = `<html><body><main>${body}</main></body></html>`;
  return {
    pageUrl: "https://example.com/guide",
    html,
    $: cheerio.load(html),
  };
}

describe("listStructureRule", () => {
  it("flags long body copy without lists or tables", () => {
    const issues = listStructureRule.run(ctx(`<p>${"內容".repeat(401)}</p>`));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "aeo.list-structure.missing",
        severity: "info",
        current: expect.stringContaining("正文超過 800 字"),
      }),
    ]);
  });

  it("does not flag long body copy when a list or table exists", () => {
    expect(
      listStructureRule.run(ctx(`<p>${"內容".repeat(401)}</p><ul><li>步驟一</li></ul>`)),
    ).toEqual([]);
    expect(
      listStructureRule.run(ctx(`<p>${"內容".repeat(401)}</p><table><tr><td>比較</td></tr></table>`)),
    ).toEqual([]);
  });

  it("does not flag short body copy without list structure", () => {
    expect(listStructureRule.run(ctx(`<p>${"內容".repeat(200)}</p>`))).toEqual([]);
  });
});
