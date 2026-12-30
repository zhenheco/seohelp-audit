import type { Rule } from "../types.js";

export const contentMissingTopicRule: Rule = {
  id: "content.missing-topic",
  category: "content",
  defaultSeverity: "info",
  run(ctx) {
    const keywordsContent =
      ctx.$('meta[name="keywords"]').attr("content") ?? "";
    const keywords = keywordsContent
      .split(/[,，]/)
      .map((keyword) => keyword.trim())
      .filter(
        (keyword, index, all) => keyword && all.indexOf(keyword) === index,
      );

    if (keywords.length === 0) {
      return [];
    }

    const blogLinkCount = ctx
      .$('a[href^="/blog/"], a[href*="://"][href*="/blog/"]')
      .map((_index, element) => ctx.$(element).attr("href")?.trim() ?? "")
      .get()
      .filter(Boolean).length;

    if (blogLinkCount >= 3) {
      return [];
    }

    return keywords.map((keyword) => ({
      ruleId: "content.missing-topic",
      severity: "info",
      riskLevel: "medium",
      page: ctx.pageUrl,
      selector: 'meta[name="keywords"]',
      current: keyword,
      suggested: `/blog/${slugifyKeyword(keyword)}`,
      source: "html-scan",
      estimatedImpact: "high",
    }));
  },
};

function slugifyKeyword(keyword: string): string {
  const slug = keyword
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || encodeURIComponent(keyword.trim());
}
