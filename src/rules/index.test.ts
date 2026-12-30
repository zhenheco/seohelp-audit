import { describe, expect, it } from "vitest";
import { RULE_TITLES } from "../rule-titles.js";
import { ALL_RULES, aeoRules, geoRules } from "./index.js";

describe("rules registry", () => {
  it("registers AEO and GEO rules in ALL_RULES", () => {
    expect(aeoRules.map((rule) => rule.id)).toEqual([
      "aeo.answer-block.missing",
      "aeo.question-headings.missing",
      "aeo.list-structure.missing",
      "aeo.faq-schema.missing",
      "aeo.semantic-chunks.poor",
    ]);
    expect(geoRules.map((rule) => rule.id)).toEqual([
      "geo.ai-crawlers.blocked",
      "geo.ai-training-bots.blocked",
      "geo.llms-txt.missing",
      "geo.okf.missing",
      "geo.entity-schema.missing",
      "geo.sameas-low-quality",
      "geo.stat-density.low",
      "geo.fact-fluff.high",
      "geo.freshness.missing",
      "geo.semantic-html.missing",
    ]);
    expect(ALL_RULES.map((rule) => rule.id)).toEqual(
      expect.arrayContaining([...aeoRules, ...geoRules].map((rule) => rule.id)),
    );
  });

  it("has a catalog title for every registered rule", () => {
    const missingRuleTitleIds = ALL_RULES.map((rule) => rule.id).filter(
      (id) => RULE_TITLES[id] === undefined,
    );

    expect(
      missingRuleTitleIds,
      `RULE_TITLES is missing entries for: ${missingRuleTitleIds.join(", ")}`,
    ).toEqual([]);
  });
});
