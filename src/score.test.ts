import { describe, expect, it } from "vitest";
import { categoryForRule, scoreHealthMultiDim } from "./score.js";
import { ALL_RULES } from "./rules/index.js";
import type { AuditIssue } from "./types.js";

function issue(
  ruleId: string,
  severity: AuditIssue["severity"],
  source: AuditIssue["source"] = "html-scan",
): AuditIssue {
  return {
    ruleId,
    severity,
    riskLevel: "low",
    page: "https://example.com",
    current: "",
    source,
    estimatedImpact: "low",
  };
}

describe("scoreHealthMultiDim", () => {
  it("returns all categories at 100 when no issues exist", () => {
    expect(scoreHealthMultiDim([])).toEqual({
      overall: 100,
      technical: 100,
      content: 100,
      authority: 100,
      ux: 100,
      accessibility: 100,
      security: 100,
      aeo: 100,
      geo: 100,
    });
  });

  it("deducts by category and computes weighted overall", () => {
    const score = scoreHealthMultiDim([
      issue("canonical.missing", "warning"),
      issue("security.mixed-content", "critical"),
      issue("alt.missing", "warning"),
    ]);
    expect(score.technical).toBe(90);
    expect(score.security).toBe(75);
    expect(score.accessibility).toBe(90);
    // 100 - ((10 * .22 technical) + (25 * .13 security) + (10 * .15 accessibility)) / .81 = 91.4 -> 91
    expect(score.overall).toBe(91);
  });

  it("maps unknown rule issues to content", () => {
    const score = scoreHealthMultiDim([issue("unknown.rule.id", "warning")]);
    expect(score.content).toBe(90);
  });

  it("keeps a single non-fatal critical issue within the per-issue cap", () => {
    const score = scoreHealthMultiDim([issue("canonical.missing", "critical")]);

    expect(score.technical).toBe(75);
    // 100 - (25 * .22) / .81 = 93.2 -> 93
    expect(score.overall).toBe(93);
  });

  it("lets fatal indexability issues break the per-issue cap without zeroing overall", () => {
    const score = scoreHealthMultiDim([
      issue("indexability.noindex", "critical"),
    ]);

    expect(score.technical).toBe(10);
    expect(score.overall).toBeGreaterThan(0);
    // Fatal noindex deducts 90, breaking the normal cap: 100 - (90 * .22) / .81 = 75.6 -> 76
    expect(score.overall).toBe(76);
  });

  it("deducts AEO prefix issues from AEO score and overall weight", () => {
    const score = scoreHealthMultiDim([issue("aeo.x", "critical")]);

    expect(score.aeo).toBe(75);
    expect(score.technical).toBe(100);
    expect(score.content).toBe(100);
    expect(score.authority).toBe(100);
    expect(score.ux).toBe(100);
    expect(score.accessibility).toBe(100);
    expect(score.security).toBe(100);
    expect(score.geo).toBe(100);
    // AEO carries .04 of the .81 total weight: 100 - (25 * .04) / .81 = 98.8 -> 99
    expect(score.overall).toBe(99);
  });

  it("maps every registered rule to a score category", () => {
    expect(() => {
      for (const rule of ALL_RULES) {
        categoryForRule(rule.id);
      }
    }).not.toThrow();
  });

  it("falls back to content when a rule has no score category", () => {
    expect(categoryForRule("unknown.rule")).toBe("content");
  });
});

describe("scoreHealthMultiDim deduction caps", () => {
  it("limits the overall score, not the categories, to overallCap", () => {
    const score = scoreHealthMultiDim([], { overallCap: 89 });

    expect(score.overall).toBe(89);
    expect(score.technical).toBe(100);
  });

  it("caps repeated deductions for the same rule in a category", () => {
    const issues = Array.from({ length: 4 }, () =>
      issue("canonical.missing", "critical"),
    );

    expect(scoreHealthMultiDim(issues).technical).toBe(25);
  });

  it("counts the highest severity issues before applying the per-rule cap", () => {
    const warningFirst = [
      issue("canonical.missing", "warning"),
      issue("canonical.missing", "warning"),
      issue("canonical.missing", "warning"),
      issue("canonical.missing", "critical"),
    ];
    const criticalFirst = [
      issue("canonical.missing", "critical"),
      issue("canonical.missing", "warning"),
      issue("canonical.missing", "warning"),
      issue("canonical.missing", "warning"),
    ];

    expect(scoreHealthMultiDim(warningFirst).technical).toBe(55);
    expect(scoreHealthMultiDim(criticalFirst).technical).toBe(55);
  });

  it("caps deductions from one source within a category", () => {
    const issues = Array.from({ length: 200 }, (_, index) =>
      issue(`aeo.rule-${index}`, "critical", "schema"),
    );

    expect(scoreHealthMultiDim(issues).aeo).toBe(0);
  });

  it("applies category deduction caps separately for each source", () => {
    const issues = [
      ...Array.from({ length: 100 }, (_, index) =>
        issue(`aeo.one-${index}`, "critical", "schema"),
      ),
      ...Array.from({ length: 100 }, (_, index) =>
        issue(`aeo.two-${index}`, "critical", "html-scan"),
      ),
    ];

    expect(scoreHealthMultiDim(issues).aeo).toBe(0);
  });

  it("saturates every category when each has enough critical issues", () => {
    const categoryRules: Array<[string, AuditIssue["source"]]> = [
      ["canonical.missing", "html-scan"],
      ["h1.missing", "html-scan"],
      ["h1.duplicate", "html-scan"],
      ["heading.hierarchy.skip", "html-scan"],
      ["heading.empty", "html-scan"],
      ["structured-data.missing", "html-scan"],
      ["sitemap.inconsistent", "schema"],
      ["schema.invalid", "schema"],
      ["schema.missing-required-prop", "schema"],
      ["meta.description.tooShort", "html-scan"],
      ["og.image.missing", "html-scan"],
      ["og.title.missing", "html-scan"],
      ["content.missing-topic", "html-scan"],
      ["readability.too-hard", "readability"],
      ["readability.cjk.long-paragraph", "readability"],
      ["readability.cjk.no-connector", "readability"],
      ["content.cap-extra", "readability"],
      ["hreflang.mismatch", "hreflang"],
      ["hreflang.mismatch", "hreflang"],
      ["hreflang.mismatch", "hreflang"],
      ["hreflang.missing-x-default", "hreflang"],
      ["hreflang.missing-x-default", "hreflang"],
      ["image.legacy-format", "image"],
      ["image.legacy-format", "image"],
      ["image.no-lazy", "image"],
      ["image.no-dimensions", "image"],
      ["alt.missing", "html-scan"],
      ["alt.missing", "html-scan"],
      ["alt.missing", "html-scan"],
      ["security.missing-csp", "security"],
      ["security.missing-csp", "security"],
      ["security.mixed-content", "security"],
      ["security.missing-hsts", "security"],
      ["security.missing-x-frame-options", "security"],
      ["security.missing-referrer-policy", "security"],
      ["security.mixed-content", "html-scan"],
      ["security.missing-hsts", "html-scan"],
      ["security.missing-x-frame-options", "html-scan"],
      ["security.missing-referrer-policy", "html-scan"],
      ["aeo.faq-schema.missing", "html-scan"],
      ["aeo.answer-block.missing", "html-scan"],
      ["aeo.list-structure.missing", "html-scan"],
      ["aeo.question-headings.missing", "html-scan"],
      ["aeo.semantic-chunks.poor", "html-scan"],
      ["aeo.cap-0", "html-scan"],
      ["aeo.cap-1", "schema"],
      ["aeo.cap-2", "schema"],
      ["aeo.cap-3", "schema"],
      ["aeo.cap-4", "schema"],
      ["geo.ai-crawlers.blocked", "html-scan"],
      ["geo.ai-training-bots.blocked", "html-scan"],
      ["geo.entity-schema.missing", "html-scan"],
      ["geo.sameas-low-quality", "html-scan"],
      ["geo.llms-txt.missing", "html-scan"],
      ["geo.semantic-html.missing", "html-scan"],
      ["geo.stat-density.low", "schema"],
      ["geo.fact-fluff.high", "schema"],
      ["geo.freshness.missing", "schema"],
      ["geo.cap-0", "schema"],
    ];
    const many = categoryRules.map(([ruleId, source]) =>
      issue(ruleId, "critical", source),
    );
    const score = scoreHealthMultiDim(many);

    expect(score).toEqual({
      // Only accessibility keeps points: (25 * .15) / .81 = 4.6 -> 5
      overall: 5,
      technical: 0,
      content: 0,
      authority: 0,
      ux: 0,
      // alt.missing is the only accessibility rule and counts three times.
      accessibility: 25,
      security: 0,
      aeo: 0,
      geo: 0,
    });
  });

  it("never returns negative", () => {
    const many = [
      ...Array.from({ length: 1000 }, () =>
        issue("canonical.missing", "critical"),
      ),
      ...Array.from({ length: 1000 }, () =>
        issue("content.missing-topic", "critical"),
      ),
      ...Array.from({ length: 1000 }, () =>
        issue("hreflang.mismatch", "critical"),
      ),
      ...Array.from({ length: 1000 }, () =>
        issue("image.no-lazy", "critical"),
      ),
      ...Array.from({ length: 1000 }, () => issue("alt.missing", "critical")),
      ...Array.from({ length: 1000 }, () =>
        issue("security.mixed-content", "critical"),
      ),
    ];
    expect(scoreHealthMultiDim(many).overall).toBeGreaterThanOrEqual(0);
  });
});
