import type { Rule } from "../types.js";

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flattenJsonLd(value: unknown): JsonObject[] {
  const roots = Array.isArray(value) ? value : [value];
  const nodes: JsonObject[] = [];

  for (const root of roots) {
    if (!isObject(root)) {
      continue;
    }
    nodes.push(root);
    const graph = root["@graph"];
    if (Array.isArray(graph)) {
      nodes.push(...graph.filter(isObject));
    }
  }

  return nodes;
}

function hasDateField(node: JsonObject): boolean {
  return node.datePublished !== undefined || node.dateModified !== undefined;
}

export const freshnessRule: Rule = {
  id: "geo.freshness.missing",
  category: "geo",
  defaultSeverity: "info",
  run(ctx) {
    if (ctx.$("time[datetime]").length > 0) {
      return [];
    }

    const hasJsonLdDate = ctx
      .$('script[type="application/ld+json"]')
      .toArray()
      .some((element) => {
        try {
          return flattenJsonLd(JSON.parse(ctx.$(element).text()) as unknown).some(hasDateField);
        } catch {
          return false;
        }
      });

    if (hasJsonLdDate) {
      return [];
    }

    return [
      {
        ruleId: "geo.freshness.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: "頁面缺少 JSON-LD datePublished/dateModified，也沒有 <time datetime>。",
        suggested: "為文章或主要內容補上發布日與更新日，讓 AI 系統判斷資訊新鮮度。",
        source: "schema",
        estimatedImpact: "low",
      },
    ];
  },
};
