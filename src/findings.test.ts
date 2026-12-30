import { describe, expect, it } from "vitest";
import { cleanText } from "./clean-text.js";
import { rankFindings } from "./findings.js";
import type { AuditIssue } from "./types.js";

function issue(
  ruleId: string,
  severity: AuditIssue["severity"],
  estimatedImpact: AuditIssue["estimatedImpact"],
  extra: Partial<AuditIssue> = {},
): AuditIssue {
  return {
    ruleId,
    severity,
    estimatedImpact,
    riskLevel: "low",
    page: "https://shop.example/",
    current: "",
    source: "html-scan",
    ...extra,
  };
}

const image = (index: number) =>
  issue("alt.missing", "warning", "medium", { selector: `img[src="/${index}.jpg"]:nth-of-type(${index})` });

describe("rankFindings", () => {
  it("ranks by severity, then impact, then the engine's order", () => {
    const ranked = rankFindings(
      [
        issue("geo.freshness.missing", "info", "high"),
        issue("canonical.missing", "warning", "medium"),
        issue("og.title.missing", "warning", "medium"),
        issue("og.image.missing", "warning", "high"),
        issue("h1.missing", "critical", "low"),
      ],
      "en",
    );
    expect(ranked.map((finding) => finding.ruleId)).toEqual([
      "h1.missing",
      "og.image.missing",
      "canonical.missing",
      "og.title.missing",
      "geo.freshness.missing",
    ]);
  });

  it("makes one entry of a rule found on 12 images, with 3 examples", () => {
    const images = Array.from({ length: 12 }, (_, index) => image(index + 1));
    const ranked = rankFindings([...images, issue("h1.duplicate", "warning", "medium")], "zh-TW");
    expect(ranked).toHaveLength(2);
    expect(ranked[0]).toMatchObject({
      ruleId: "alt.missing",
      count: 12,
      found: "沒有設定替代文字。圖片：/1.jpg",
      examples: ["/1.jpg", "/2.jpg", "/3.jpg"].map((src) => `沒有設定替代文字。圖片：${src}`),
    });
    expect(ranked[0]!.selectors).toHaveLength(3);
  });

  it("ranks a rule by its worst finding", () => {
    const [first] = rankFindings(
      [
        issue("canonical.missing", "warning", "high"),
        issue("meta.description.tooShort", "warning", "medium", { current: "short" }),
        issue("meta.description.tooShort", "critical", "high"),
      ],
      "en",
    );
    expect(first).toMatchObject({ ruleId: "meta.description.tooShort", severity: "critical", count: 2 });
  });

  it("keeps the different fixes of one rule and drops repeated ones", () => {
    const [finding] = rankFindings(
      ["甲", "甲", "乙"].map((suggested) => issue("hreflang.mismatch", "warning", "medium", { suggested })),
      "zh-TW",
    );
    expect(finding).toMatchObject({ count: 3, howToFix: "甲\n乙" });
    expect(finding!.examples).toHaveLength(1);
  });

  it("cleans and shortens text taken from the page", () => {
    const [finding] = rankFindings(
      [
        issue("security.mixed-content", "critical", "high", {
          current: `http://x.example/\u001b[31m\u202e${"a".repeat(5000)}`,
          selector: `img\u0007${"b".repeat(5000)}`,
        }),
      ],
      "en",
    );
    expect(finding!.found).toMatch(/^http:\/\/x\.example\/a+\.\.\.$/);
    expect(finding!.found.length).toBeLessThan(350);
    expect(finding!.selectors[0]).toMatch(/^imgb+\.\.\.$/);
  });
});

describe("cleanText", () => {
  it.each([
    ["colour", "a\u001b[31mb\u001b[0mc", "abc"],
    ["window title", "a\u001b]0;evil\u0007b", "ab"],
    ["single-byte CSI", "a\u009b31mb", "ab"],
    ["C0, DEL and C1", "a\u0000\u0008\u007f\u0085b", "ab"],
    ["bidi overrides and isolates", "a\u202e\u2066\u200f\u061cb", "ab"],
    ["line breaks", "a\r\nb\u2028c\td", "a b c d"],
  ])("removes %s", (_name, input, expected) => {
    expect(cleanText(input)).toBe(expected);
  });

  it("does not split an emoji or a rare character when shortening", () => {
    expect(cleanText("𠮷".repeat(10), 4)).toBe("𠮷𠮷𠮷𠮷...");
  });
});
