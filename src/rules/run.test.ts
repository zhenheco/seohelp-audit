import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import type { AuditIssue } from "../types.js";
import { ALL_RULES, htmlScanRules } from "./index.js";
import { hreflangRules } from "./hreflang/index.js";
import { imageRules } from "./images/index.js";
import { readabilityRules } from "./readability/index.js";
import { runRules } from "./run.js";
import { securityRules } from "./security/index.js";
import { schemaRules } from "./schema/index.js";
import { aeoRules } from "./aeo/index.js";
import { geoRules } from "./geo/index.js";
import { httpStatusRules } from "./http-status/index.js";
import { internalLinkRules } from "./internal-links/index.js";
import type { Rule, RuleContext } from "./types.js";

function ctx(html: string): RuleContext {
  return {
    pageUrl: "https://example.com/",
    html,
    $: cheerio.load(html),
  };
}

function issue(ruleId: string): AuditIssue {
  return {
    ruleId,
    severity: "warning",
    riskLevel: "low",
    page: "https://example.com/",
    current: "",
    source: "html-scan",
    estimatedImpact: "medium",
  };
}

describe("runRules", () => {
  it("returns a sync array when all rules are sync", () => {
    const rules: Rule[] = [
      {
        id: "sync.one",
        category: "technical",
        defaultSeverity: "warning",
        run: () => [issue("sync.one")],
      },
    ];

    const result = runRules(ctx("<html></html>"), rules);

    expect(result).not.toBeInstanceOf(Promise);
    expect(result).toEqual([issue("sync.one")]);
  });

  it("returns a promise when any rule is async", async () => {
    const rules: Rule[] = [
      {
        id: "sync.one",
        category: "technical",
        defaultSeverity: "warning",
        run: () => [issue("sync.one")],
      },
      {
        id: "async.one",
        category: "technical",
        defaultSeverity: "warning",
        run: async () => [issue("async.one")],
      },
    ];

    const result = runRules(ctx("<html></html>"), rules);

    expect(result).toBeInstanceOf(Promise);
    await expect(result).resolves.toEqual([
      issue("sync.one"),
      issue("async.one"),
    ]);
  });
});

describe("ALL_RULES", () => {
  it("registers html-scan, readability, security, internal-link, schema, image, and hreflang rule IDs once", () => {
    expect(htmlScanRules.map((rule) => rule.id)).toEqual([
      "meta.description.tooShort",
      "og.image.missing",
      "og.title.missing",
      "canonical.missing",
      "h1.missing",
      "h1.duplicate",
      "heading.hierarchy.skip",
      "alt.missing",
      "structured-data.missing",
      "sitemap.inconsistent",
      "content.missing-topic",
    ]);
    expect(readabilityRules.map((rule) => rule.id)).toEqual([
      "readability.too-hard",
      "readability.cjk.long-paragraph",
      "content.thin",
    ]);
    expect(securityRules.map((rule) => rule.id)).toEqual([
      "security.missing-csp",
    ]);
    expect(internalLinkRules.map((rule) => rule.id)).toEqual([
      "links.broken-rate",
    ]);
    expect(schemaRules.map((rule) => rule.id)).toEqual(["schema.invalid"]);
    expect(imageRules.map((rule) => rule.id)).toEqual([
      "image.legacy-format",
    ]);
    expect(hreflangRules.map((rule) => rule.id)).toEqual([
      "hreflang.mismatch",
    ]);
    expect(httpStatusRules.map((rule) => rule.id)).toEqual([
      "http.4xx",
      "http.5xx",
      "indexability.noindex",
      "indexability.robots-disallow",
    ]);
    expect(ALL_RULES).toEqual([
      ...htmlScanRules,
      ...readabilityRules,
      ...securityRules,
      ...internalLinkRules,
      ...schemaRules,
      ...imageRules,
      ...hreflangRules,
      ...aeoRules,
      ...geoRules,
      ...httpStatusRules,
    ]);
    expect(new Set(ALL_RULES.map((rule) => rule.id)).size).toBe(
      ALL_RULES.length,
    );
  });
});
