import * as cheerio from "cheerio/slim";
import { describe, expect, it, vi } from "vitest";
import type { RuleContext } from "../types.js";
import { okfRule } from "./okf.js";

function ctx(fetchFn?: typeof fetch): RuleContext {
  const html = "<html><body><main>Guide</main></body></html>";
  return {
    pageUrl: "https://example.com/path",
    html,
    $: cheerio.load(html),
    ...(fetchFn && { fetch: fetchFn }),
  };
}

describe("okfRule", () => {
  it("flags missing OKF when the origin returns non-2xx", async () => {
    const fetchFn = vi.fn(async () => new Response("missing", { status: 404 })) as unknown as typeof fetch;

    const issues = await okfRule.run(ctx(fetchFn));

    expect(fetchFn).toHaveBeenCalledWith("https://example.com/okf/index.md", {
      signal: expect.any(AbortSignal),
    });
    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.okf.missing",
        severity: "info",
        current: expect.stringContaining("OKF"),
      }),
    ]);
  });

  it("skips when OKF is present", async () => {
    await expect(
      okfRule.run(ctx((async () => new Response("ok", { status: 200 })) as typeof fetch)),
    ).resolves.toEqual([]);
  });

  it("skips when fetch is unavailable", async () => {
    await expect(okfRule.run(ctx())).resolves.toEqual([]);
  });
});
