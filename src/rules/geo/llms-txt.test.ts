import * as cheerio from "cheerio/slim";
import { describe, expect, it, vi } from "vitest";
import type { RuleContext } from "../types.js";
import { llmsTxtRule } from "./llms-txt.js";

function ctx(fetchFn?: typeof fetch): RuleContext {
  const html = "<html><body><main>Guide</main></body></html>";
  return {
    pageUrl: "https://example.com/path",
    html,
    $: cheerio.load(html),
    ...(fetchFn && { fetch: fetchFn }),
  };
}

describe("llmsTxtRule", () => {
  it("flags missing llms.txt when the origin returns non-2xx", async () => {
    const fetchFn = vi.fn(async () => new Response("missing", { status: 404 })) as unknown as typeof fetch;

    const issues = await llmsTxtRule.run(ctx(fetchFn));

    expect(fetchFn).toHaveBeenCalledWith("https://example.com/llms.txt", {
      signal: expect.any(AbortSignal),
    });
    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.llms-txt.missing",
        severity: "info",
        current: expect.stringContaining("llms.txt"),
      }),
    ]);
  });

  it("skips when llms.txt is present or fetch is unavailable", async () => {
    await expect(
      llmsTxtRule.run(ctx((async () => new Response("ok", { status: 200 })) as typeof fetch)),
    ).resolves.toEqual([]);
    await expect(llmsTxtRule.run(ctx())).resolves.toEqual([]);
  });
});
