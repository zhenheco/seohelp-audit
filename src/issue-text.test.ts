import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";

import { auditWebsite } from "./audit-website.js";
import { issueText } from "./issue-text.js";
import { ruleTitle } from "./rule-titles.js";
import { ALL_RULES } from "./rules/index.js";
import type { RuleContext } from "./rules/types.js";
import { KNOWN_ISSUE_IDS } from "./score.js";
import type { AuditIssue } from "./types.js";

const CJK = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
const PAGE = "https://shop.example/page";
const LANGS = ["zh-TW", "en"] as const;

function scannedRuleIds(): string[] {
  const root = import.meta.dirname;
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .flatMap((file) =>
      [
        ...readFileSync(join(root, file), "utf8").matchAll(
          /(?:ruleId: |\bid: |createHttpErrorRule\(\s*)(["'`])([a-z0-9-]+(?:\.[a-zA-Z0-9-]+)+)\1/g,
        ),
      ].map((match) => match[2]!),
    );
}

const scanned = scannedRuleIds();
const ids = [
  ...new Set([
    ...ALL_RULES.map((rule) => rule.id),
    ...KNOWN_ISSUE_IDS,
    ...scanned,
  ]),
];

function issue(overrides: Partial<AuditIssue>): AuditIssue {
  return {
    ruleId: "h1.missing",
    severity: "warning",
    riskLevel: "low",
    page: PAGE,
    current: "",
    source: "html-scan",
    estimatedImpact: "low",
    ...overrides,
  };
}

async function runEverything(
  html: string,
  extra: Partial<RuleContext> = {},
): Promise<AuditIssue[]> {
  const ctx: RuleContext = {
    pageUrl: PAGE,
    html,
    $: cheerio.load(html),
    ...extra,
  };
  const results = await Promise.all(
    ALL_RULES.map((rule) => rule.run(ctx)),
  );
  return results.flat();
}

const notFound = (async () =>
  new Response("", { status: 404 })) as unknown as typeof fetch;
const sentence = "we sell plain things to people ";
const ld = (value: string) =>
  `<script type="application/ld+json">${value}</script>`;

async function realIssues(): Promise<AuditIssue[]> {
  const report = await auditWebsite(PAGE, {
    fetch: (async () =>
      new Response("<html><body></body></html>", {
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch,
  });
  const robots = (search: string) => runEverything("<main></main>", { robotsTxt: search });
  const batches = await Promise.all([
    runEverything("<body></body>", {
      fetch: notFound,
      response: new Response("", { status: 404, headers: { "x-robots-tag": "noindex" } }),
      linkChecks: [
        { url: `${PAGE}/a`, ok: false },
        { url: `${PAGE}/b`, ok: true },
      ],
    }),
    runEverything("<body></body>", { response: new Response("", { status: 503 }) }),
    runEverything(
      `<head><meta name="description" content="Short"><meta name="keywords" content="garden chairs">
       <link rel="canonical" href="https://other.example/">
       <link rel="alternate" hreflang="en" href=""><link rel="alternate" hreflang="" href="/x">
       <link rel="alternate" hreflang="fr" href="http://[bad"><link rel="alternate" hreflang="de" href="/de">
       ${ld("{bad")}${ld("1")}${ld('{"a":1}')}${ld('{"@type":5}')}
       ${ld('{"@type":["Article","BlogPosting","Organization","Product","FAQPage","HowTo","BreadcrumbList"],"sameAs":["https://blog.example"]}')}
       </head><body><h1>One</h1><h1>Two</h1><h3>Deep</h3><h2></h2><h2>Prices</h2>
       <img src="/a.jpg"><img src="/b.png" loading="eager"><img src="http://x.example/c.webp"></body>`,
      { response: new Response("") },
    ),
    runEverything(`<main><h2>Prices</h2><p>${sentence.repeat(200)}</p><h2>More</h2></main>`),
    runEverything(`<main><p>${sentence.repeat(200)} revolutionary world-class cutting-edge</p></main>`),
    runEverything(`<body><p>${"extraordinarily incomprehensible internationalization ".repeat(40)}</p></body>`),
    runEverything(`<main><p>${"我們賣花園椅子".repeat(40)}</p></main>`),
    robots("User-agent: *\nDisallow: /"),
    robots("User-agent: *\nDisallow: /\nAllow: /blog/"),
    robots(
      "User-agent: OAI-SearchBot\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: PerplexityBot\nUser-agent: ClaudeBot\nDisallow: /\nAllow: /blog/",
    ),
  ]);

  return [
    ...report.issues,
    ...batches.flat(),
  ];
}

/** Rules whose `current` is the page's own content and must be shown untouched. */
const PAGE_CONTENT_IDS = new Set([
  "content.missing-topic",
  "image.legacy-format",
  "meta.description.tooShort",
  "security.mixed-content",
  "sitemap.inconsistent",
]);

describe("wording coverage", () => {
  it("really found the ids that only exist as literals", () => {
    expect(scanned).toEqual(
      expect.arrayContaining([
        "http.4xx",
        "heading.empty",
        "image.no-dimensions",
      ]),
    );
  });

  it.each([...ids])("%s has a title, explanation and how-to in both languages", (ruleId) => {
    const zh = issueText(issue({ ruleId }), "zh-TW");
    const en = issueText(issue({ ruleId }), "en");
    expect(ruleTitle(ruleId, "zh-TW")).toBe(zh.title);
    expect(ruleTitle(ruleId, "en")).toBe(en.title);
    for (const key of ["title", "explanation", "suggested"] as const) {
      expect(zh[key], key).toMatch(CJK);
      expect(en[key]?.trim(), key).toBeTruthy();
      expect(en[key], key).not.toMatch(CJK);
      expect(zh[key]).not.toContain("業主");
    }
    expect(zh.current.trim()).not.toBe("");
    expect(en.current.trim()).not.toBe("");
    expect(en.current).not.toMatch(CJK);
  });
});

describe("issueText on what the real rules produce", () => {
  it("translates every current and suggested value", async () => {
    const issues = await realIssues();
    const seen = new Set(issues.map((item) => item.ruleId));
    expect(ids.filter((id) => !seen.has(id))).toEqual([]);

    for (const item of issues) {
      const label = `${item.ruleId}: ${item.current} / ${item.suggested}`;
      const zh = issueText(item, "zh-TW");
      const en = issueText(item, "en");
      expect(en.current, label).not.toMatch(CJK);
      expect(en.suggested, label).not.toMatch(CJK);
      expect(zh.suggested, label).toMatch(CJK);
      if (PAGE_CONTENT_IDS.has(item.ruleId) && item.current) {
        expect(zh.current, label).toBe(item.current);
        expect(en.current, label).toBe(item.current);
      } else {
        expect(zh.current, label).toMatch(CJK);
        expect(zh.current, label).not.toBe(item.current);
        expect(en.current, label).not.toBe(item.current);
      }
      // A changed rule string must break here, not silently show the raw text.
      if (item.suggested) {
        expect(en.suggested, label).not.toBe(item.suggested);
      }
    }
  });

  it("keeps the numbers, bot names and paths", async () => {
    const texts = (await realIssues()).map((item) => ({
      id: item.ruleId,
      ...issueText(item, "en"),
    }));
    const currents = (id: string) =>
      texts.filter((text) => text.id === id).map((text) => text.current).join("\n");

    expect(currents("links.broken-rate")).toMatch(/1 of the 2.*50%/);
    expect(currents("http.4xx")).toContain("404");
    expect(currents("geo.ai-crawlers.blocked")).toMatch(/OAI-SearchBot[\s\S]*\/blog\/[\s\S]*PerplexityBot/);
    expect(currents("schema.missing-required-prop")).toContain("mainEntity");
    expect(currents("heading.hierarchy.skip")).toMatch(/H1.*H3.*Deep/);
  });
});

describe("wording that must not claim more than the rules know", () => {
  const both = (overrides: Partial<AuditIssue>) =>
    LANGS.map((lang) => issueText(issue(overrides), lang));
  const all = (text: ReturnType<typeof issueText>) => Object.values(text).join("\n");

  it("suggests only linking words the rule accepts", async () => {
    const ruleId = "readability.cjk.no-connector";
    const paragraph = "我們賣花園椅子".repeat(40);
    const found = async (text: string) =>
      (await runEverything(`<p>${text}</p>`)).some((item) => item.ruleId === ruleId);
    expect(await found(paragraph)).toBe(true);

    const zh = issueText(issue({ ruleId, current: "connectors=0" }), "zh-TW");
    const words = [...all(zh).matchAll(/「(.+?)」/g)].map((match) => match[1]!);
    expect(words.length).toBeGreaterThan(0);
    for (const word of words) expect(await found(paragraph + word), word).toBe(false);
    expect(all(zh)).toContain("連接詞");
    expect(all(zh)).not.toContain("承接詞");
  });

  it("limits the robots.txt finding to the default rule", () => {
    const [zh, en] = both({
      ruleId: "indexability.robots-disallow",
      current: "User-agent: * blocks /",
    });
    for (const text of [zh!.title, zh!.explanation, zh!.current]) {
      expect(text).toMatch(/預設規則.*首頁和一般頁面/);
      expect(text).not.toMatch(/整個網站|所有搜尋引擎/);
    }
    for (const text of [en!.title, en!.explanation, en!.current]) {
      expect(text).toMatch(/default rule.*home page and general pages/);
      expect(text).not.toMatch(/whole site|all search engines/i);
    }
    expect(zh!.explanation).toContain("個別搜尋引擎可能有自己的規則");
    expect(en!.explanation).toContain("Some search engines may have their own rules");
  });

  it("does not say every search engine is told noindex", () => {
    const [zh, en] = both({ ruleId: "indexability.noindex", current: "noindex" });
    for (const text of [zh!.title, zh!.explanation, zh!.current]) {
      expect(text).toContain("部分或全部搜尋引擎");
    }
    for (const text of [en!.title, en!.explanation, en!.current]) {
      expect(text).toContain("some or all search engines");
    }
  });

  it("calls mixed content an insecure address, which may not be a loaded file", () => {
    const [zh, en] = both({ ruleId: "security.mixed-content", current: "http://x.example/" });
    expect(zh!.title).toContain("不安全的 http 網址");
    expect(zh!.explanation).toMatch(/如果.*檔案.*瀏覽器可能會擋掉/);
    expect(zh!.suggested).not.toContain("檔案");
    expect(en!.title).toContain("insecure http address");
    expect(en!.explanation).toMatch(/If .*file.*browsers may block/);
    expect(en!.suggested).not.toContain("file");
  });

  it("says a link without a language code can be an RSS feed", async () => {
    const item = (
      await runEverything('<link rel="alternate" type="application/rss+xml" href="/feed/">')
    ).find((found) => found.ruleId === "hreflang.mismatch")!;
    const zh = issueText(item, "zh-TW");
    const en = issueText(item, "en");
    for (const text of [zh.current, zh.suggested]) expect(text).toContain("RSS");
    for (const text of [en.current, en.suggested]) expect(text).toContain("RSS");
    expect(zh.suggested).toContain("可以忽略");
    expect(en.suggested).toContain("ignore");
  });

  it("offers an article as an idea, not as a proven gap", () => {
    const [zh, en] = both({ ruleId: "content.missing-topic", current: "椅子" });
    expect(zh!.title).toBe("可以為這個關鍵字寫一篇專文");
    expect(en!.title).toBe("You could write an article for this keyword");
  });

  it("has its own sentence when there are no subheadings", async () => {
    const item = (
      await runEverything(`<main><p>${sentence.repeat(200)}</p></main>`)
    ).find((found) => found.ruleId === "aeo.semantic-chunks.poor")!;
    expect(issueText(item, "zh-TW").current).toContain("沒有次標題");
    expect(issueText(item, "en").current).toContain("has no subheadings");
  });

  it.each([
    [0, "內容約 700 字，但沒有次標題（H2）。", "The content is about 700 words long but has no subheadings (H2)."],
    [1, "內容約 700 字，卻只有 1 個次標題（H2）。", "The content is about 700 words long but has only 1 subheading (H2)."],
    [10, "內容約 700 字，卻只有 10 個次標題（H2）。", "The content is about 700 words long but has only 10 subheadings (H2)."],
  ])("words a long page with %i subheadings correctly", (count, zhText, enText) => {
    const [zh, en] = both({
      ruleId: "aeo.semantic-chunks.poor",
      current: `全文超過 600 字但 H2 不足，目前約 700 字、${count} 個 H2。`,
    });
    expect(zh!.current).toBe(zhText);
    expect(en!.current).toBe(enText);
  });

  it("puts a space between Chinese and AI in the blocked crawler list", async () => {
    const zh = (await realIssues())
      .filter((item) => /^geo\.ai-.*blocked$/.test(item.ruleId))
      .map((item) => issueText(item, "zh-TW").current);
    expect(zh.length).toBeGreaterThan(0);
    for (const text of zh) expect(text).not.toMatch(/[\u4e00-\u9fff]AI/);
  });
});

describe("issueText fallbacks", () => {
  it("keeps text it does not recognise", () => {
    for (const lang of LANGS) {
      expect(issueText(issue({ ruleId: "content.thin", current: "odd <value>" }), lang).current).toBe("odd <value>");
      expect(issueText(issue({ ruleId: "toString", current: "x", suggested: "y" }), lang)).toMatchObject({
        title: lang === "en" ? "Other check" : "其他檢查項目",
        current: "x",
        suggested: "y",
      });
    }
    expect(ruleTitle("unknown.x")).toBeUndefined();
    expect(ruleTitle("toString")).toBeUndefined();
  });

  it("shows a suggestion it does not recognise as it is", () => {
    const suggested = "手工木椅，免運到府。";
    for (const lang of LANGS) {
      expect(issueText(issue({ ruleId: "meta.description.tooShort", suggested }), lang).suggested).toBe(suggested);
      expect(issueText(issue({ ruleId: "schema.invalid", suggested }), lang).suggested).toBe(suggested);
    }
  });
});
