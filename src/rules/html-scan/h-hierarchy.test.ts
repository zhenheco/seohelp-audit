import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { headingHierarchyRule } from "./h-hierarchy.js";

function run(body: string) {
  const html = `<html><body>${body}</body></html>`;
  const $ = cheerio.load(html);
  const result = headingHierarchyRule.run({
    pageUrl: "https://example.com",
    html,
    $,
  });

  if (result instanceof Promise) {
    throw new Error("Expected headingHierarchyRule to be synchronous");
  }

  return result;
}

describe("headingHierarchyRule", () => {
  it("flags H1 to H3 skipped levels", () => {
    const issues = run("<h1>Title</h1><h3>Details</h3>");
    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("heading.hierarchy.skip");
    expect(issues[0]?.severity).toBe("warning");
  });

  it("uses per-tag nth-of-type selectors for mixed heading types", () => {
    const issues = run("<h1>Title</h1><h3>Details</h3>");
    expect(issues[0]?.selector).toBe("h3:nth-of-type(1)");
  });

  it("does not flag a valid H1 to H2 to H3 hierarchy", () => {
    const issues = run("<h1>Title</h1><h2>Section</h2><h3>Detail</h3>");
    expect(issues).toEqual([]);
  });

  it("flags empty heading text", () => {
    const issues = run("<h1>Title</h1><h2> </h2>");
    expect(issues).toHaveLength(1);
    expect(issues[0]?.ruleId).toBe("heading.empty");
  });
});
