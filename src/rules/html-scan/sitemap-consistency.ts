import type { Rule } from "../types.js";

export const sitemapConsistencyRule: Rule = {
  id: "sitemap.inconsistent",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const canonicalHref =
      ctx.$('link[rel="canonical"]').attr("href")?.trim() ?? "";
    if (!canonicalHref) {
      return [];
    }

    let canonicalUrl: URL;
    let currentPageUrl: URL;
    try {
      currentPageUrl = new URL(ctx.pageUrl);
      canonicalUrl = new URL(canonicalHref, currentPageUrl);
    } catch {
      return [];
    }

    if (canonicalUrl.host === currentPageUrl.host) {
      return [];
    }

    return [
      {
        ruleId: "sitemap.inconsistent",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'link[rel="canonical"]',
        current: canonicalUrl.href,
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
