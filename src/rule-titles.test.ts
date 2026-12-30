import { describe, expect, it } from "vitest";

import { ALL_RULES } from "./rules/index.js";
import { RULE_TITLES, RULE_TITLES_EN, ruleTitle } from "./rule-titles.js";
import { RULE_WORDING } from "./rule-wording.js";
import { KNOWN_ISSUE_IDS } from "./score.js";

describe("ruleTitle", () => {
  it("returns human-readable Traditional Chinese titles for mapped rule ids", () => {
    expect(ruleTitle("h1.missing")).toBe("頁面沒有主標題（H1）");
    expect(ruleTitle("og.title.missing")).toMatch(/[\u4e00-\u9fff]/);
  });

  it("returns undefined for unmapped rule ids", () => {
    expect(ruleTitle("unknown.x")).toBeUndefined();
  });

  it("has a non-empty title for every registered and scored issue id", () => {
    const issueIds = new Set([
      ...ALL_RULES.map((rule) => rule.id),
      ...KNOWN_ISSUE_IDS,
    ]);

    for (const issueId of issueIds) {
      expect(RULE_TITLES[issueId], issueId).toEqual(expect.any(String));
      expect(RULE_TITLES[issueId]?.trim(), issueId).not.toBe("");
    }
  });

  it("covers the same rules in both title lists and the wording list", () => {
    const zhIds = Object.keys(RULE_TITLES).sort();
    expect(Object.keys(RULE_TITLES_EN).sort()).toEqual(zhIds);
    expect(Object.keys(RULE_WORDING).sort()).toEqual(zhIds);
  });
});
