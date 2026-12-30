import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

interface HreflangLink {
  lang: string;
  href: string;
}

function normalizeUrl(value: string, base: string): string | undefined {
  try {
    const url = new URL(value, base);
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

export const hreflangConsistencyRule: Rule = {
  id: "hreflang.mismatch",
  category: "authority",
  defaultSeverity: "warning",
  run(ctx) {
    const parsedLinks: HreflangLink[] = ctx.$('link[rel="alternate"]')
      .map((_index, element) => ({
        lang: ctx.$(element).attr("hreflang")?.trim() ?? "",
        href: ctx.$(element).attr("href")?.trim() ?? "",
      }))
      .get();

    const issues: AuditIssue[] = [];

    for (const link of parsedLinks) {
      if (!link.href) {
        issues.push({
          ruleId: "hreflang.mismatch",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector: 'link[rel="alternate"][hreflang]',
          current: "empty href",
          suggested: "確保每個 hreflang link 都有 href。",
          source: "hreflang",
          estimatedImpact: "medium",
        });
      }

      if (!link.lang) {
        issues.push({
          ruleId: "hreflang.mismatch",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector: 'link[rel="alternate"][hreflang]',
          current: "empty hreflang",
          suggested: "確保每個 hreflang link 都有 hreflang。",
          source: "hreflang",
          estimatedImpact: "medium",
        });
      }
    }

    const links = parsedLinks.filter((link) => link.lang && link.href);

    if (links.length === 0) {
      return issues;
    }

    const pageUrl = normalizeUrl(ctx.pageUrl, ctx.pageUrl);
    const normalizedHrefs = links
      .map((link) => normalizeUrl(link.href, ctx.pageUrl))
      .filter((href): href is string => typeof href === "string");

    if (normalizedHrefs.length !== links.length) {
      issues.push({
        ruleId: "hreflang.mismatch",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'link[rel="alternate"][hreflang]',
        current: "invalid hreflang href",
        suggested: "確保每個 hreflang href 都是可解析 URL。",
        source: "hreflang",
        estimatedImpact: "medium",
      });
    }

    if (pageUrl && !normalizedHrefs.includes(pageUrl)) {
      issues.push({
        ruleId: "hreflang.mismatch",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'link[rel="alternate"][hreflang]',
        current: "missing self-referencing hreflang",
        suggested: "在 hreflang 集合中加入目前頁面的 self-reference。",
        source: "hreflang",
        estimatedImpact: "medium",
      });
    }

    const variants = links.filter(
      (link) => link.lang.toLowerCase() !== "x-default",
    );

    if (
      variants.length >= 2 &&
      !links.some((link) => link.lang.toLowerCase() === "x-default")
    ) {
      issues.push({
        ruleId: "hreflang.missing-x-default",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: 'link[rel="alternate"][hreflang]',
        current: links.map((link) => link.lang).join(","),
        suggested: '補上 hreflang="x-default" 指向預設語言或語言選擇頁。',
        source: "hreflang",
        estimatedImpact: "low",
      });
    }

    return issues;
  },
};
