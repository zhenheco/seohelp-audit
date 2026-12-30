import { describe, expect, it } from "vitest";
import { auditWebsite } from "./audit-website.js";
import { rankFindings } from "./findings.js";

const MB = 1024 * 1024;
const repeat = (text: string, size: number) => text.repeat(Math.floor(size / text.length));

const PAGES: Array<[string, () => string]> = [
  [
    "many different keywords",
    () => `<meta name="keywords" content="${Array.from({ length: 300_000 }, (_, i) => i.toString(36)).join()}">`,
  ],
  ["many elements outside any container", () => repeat("<i></i>", 2 * MB)],
  ["many elements in the body", () => `<body>${repeat("<i></i>", 2 * MB)}</body>`],
  ["many navigation blocks", () => `<body>${repeat("<nav></nav>", 2 * MB)}</body>`],
  ["many paragraphs", () => `<main>${repeat("<p>a", 2 * MB)}</main>`],
  ["many main headings", () => repeat("<h1>a</h1>", 2 * MB)],
  ["many language links", () => repeat('<link rel="alternate" hreflang="x" href="/">', 5 * MB - 100)],
  ["many article links", () => `<meta name="keywords" content="a">${repeat('<a href="/blog/"></a>', 5 * MB - 100)}`],
  ["many images in one picture", () => `<picture>${repeat("<source>", MB / 4)}${repeat("<img>", MB / 4)}</picture>`],
];

describe("a page built to be slow", () => {
  // Work that grows with the square of the size takes far longer than this limit.
  it.each(PAGES)("is checked in seconds: %s", async (_name, page) => {
    const html = page();
    const started = performance.now();
    const report = await auditWebsite("https://example.com/", {
      fetch: (async (input) =>
        String(input) === "https://example.com/"
          ? new Response(html, { headers: { "content-type": "text/html" } })
          : new Response("", { status: 404 })) as typeof fetch,
    });
    rankFindings(report.issues, "en");
    expect(performance.now() - started).toBeLessThan(8_000);
  }, 300_000);
});
