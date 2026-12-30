import { describe, it, expect, vi } from "vitest";
import * as rulesIndex from "./rules/index.js";
import { scanHtml } from "./scan-html.js";

function html(body: string): string {
  return `<!doctype html><html><head>${body}</head><body><h1>Title</h1></body></html>`;
}

describe("scanHtml", () => {
  it("flags missing meta description as critical", () => {
    const issues = scanHtml({ html: html(""), pageUrl: "https://x.example" });
    expect(issues.find((i) => i.ruleId === "meta.description.tooShort")?.severity).toBe("critical");
  });

  it("flags short meta description as warning", () => {
    const issues = scanHtml({
      html: html(`<meta name="description" content="too short">`),
      pageUrl: "https://x.example",
    });
    const meta = issues.find((i) => i.ruleId === "meta.description.tooShort");
    expect(meta?.severity).toBe("warning");
  });

  it("does not flag meta description >= 50 chars", () => {
    const desc = "A".repeat(60);
    const issues = scanHtml({
      html: html(`<meta name="description" content="${desc}">`),
      pageUrl: "https://x.example",
    });
    expect(issues.find((i) => i.ruleId === "meta.description.tooShort")).toBeUndefined();
  });

  it("flags missing og:image", () => {
    const issues = scanHtml({ html: html(""), pageUrl: "https://x.example" });
    expect(issues.find((i) => i.ruleId === "og.image.missing")?.severity).toBe("warning");
  });

  it("flags missing og:title", () => {
    const issues = scanHtml({ html: html(""), pageUrl: "https://x.example" });
    expect(issues.find((i) => i.ruleId === "og.title.missing")?.severity).toBe("warning");
  });

  it("flags missing canonical", () => {
    const issues = scanHtml({ html: html(""), pageUrl: "https://x.example" });
    expect(issues.find((i) => i.ruleId === "canonical.missing")?.severity).toBe("warning");
  });

  it("flags duplicate h1", () => {
    const issues = scanHtml({
      html: `<!doctype html><html><head></head><body><h1>A</h1><h1>B</h1></body></html>`,
      pageUrl: "https://x.example",
    });
    expect(issues.find((i) => i.ruleId === "h1.duplicate")?.severity).toBe("warning");
  });

  it("flags missing h1 as critical", () => {
    const issues = scanHtml({
      html: `<!doctype html><html><head></head><body><p>nothing</p></body></html>`,
      pageUrl: "https://x.example",
    });
    expect(issues.find((i) => i.ruleId === "h1.missing")?.severity).toBe("critical");
  });

  it("flags img without alt", () => {
    const issues = scanHtml({
      html: `<!doctype html><html><head></head><body><h1>x</h1><img src="/a.png"></body></html>`,
      pageUrl: "https://x.example",
    });
    expect(issues.find((i) => i.ruleId === "alt.missing")?.severity).toBe("warning");
  });

  it("flags missing structured data when no JSON-LD script present", () => {
    const issues = scanHtml({ html: html(""), pageUrl: "https://x.example" });
    expect(issues.find((i) => i.ruleId === "structured-data.missing")?.severity).toBe("warning");
  });

  it("flags canonical pointing to a different host as sitemap.inconsistent", () => {
    const issues = scanHtml({
      html: html(`<link rel="canonical" href="https://other.example/x">`),
      pageUrl: "https://x.example",
    });
    expect(issues.find((i) => i.ruleId === "sitemap.inconsistent")?.severity).toBe("warning");
  });

  it("flags content.missing-topic when meta keywords exist but no blog link", () => {
    const issues = scanHtml({
      html: html(`<meta name="keywords" content="seo,audit">`),
      pageUrl: "https://x.example",
    });
    const topics = issues.filter((i) => i.ruleId === "content.missing-topic");
    expect(topics.length).toBe(2);
    expect(topics[0]?.severity).toBe("info");
  });

  it("throws when any htmlScanRule becomes asynchronous", async () => {
    const spy = vi.spyOn(rulesIndex, "htmlScanRules", "get").mockReturnValue([
      {
        id: "test.async",
        category: "html-scan" as any,
        defaultSeverity: "info",
        run: async () => [],
      } as any,
    ]);

    expect(() =>
      scanHtml({ html: "<html></html>", pageUrl: "https://example.com/" }),
    ).toThrow(/synchronous/);

    spy.mockRestore();
  });
});
