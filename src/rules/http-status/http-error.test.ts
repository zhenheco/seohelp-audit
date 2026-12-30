import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import { httpErrorRules } from "./http-error.js";

function ctx(status: number): RuleContext {
  const html = "<html><body></body></html>";
  return {
    pageUrl: "https://example.com/missing",
    html,
    $: cheerio.load(html),
    response: new Response(html, { status }),
  };
}

function run(status: number) {
  return httpErrorRules.flatMap((rule) => {
    const issues = rule.run(ctx(status));

    if (issues instanceof Promise) {
      throw new Error("httpErrorRules must be synchronous");
    }

    return issues;
  });
}

function ruleIds() {
  return httpErrorRules.map((rule) => rule.id);
}

describe("httpErrorRules", () => {
  it("registers separate rules for 4xx and 5xx classes", () => {
    expect(ruleIds()).toEqual(["http.4xx", "http.5xx"]);
  });

  it("flags 4xx responses as critical", () => {
    expect(run(404)).toEqual([
      expect.objectContaining({
        ruleId: "http.4xx",
        severity: "critical",
        riskLevel: "high",
        page: "https://example.com/missing",
        current: "HTTP 404",
        estimatedImpact: "high",
      }),
    ]);
  });

  it("flags 5xx responses as critical", () => {
    expect(run(503)).toEqual([
      expect.objectContaining({
        ruleId: "http.5xx",
        severity: "critical",
        riskLevel: "high",
        page: "https://example.com/missing",
        current: "HTTP 503",
        estimatedImpact: "high",
      }),
    ]);
  });

  it("does not flag successful responses", () => {
    expect(run(200)).toEqual([]);
  });
});
