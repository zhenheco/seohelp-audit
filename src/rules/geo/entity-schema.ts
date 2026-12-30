import type { Rule, RuleContext } from "../types.js";

type JsonObject = Record<string, unknown>;

const ENTITY_TYPES = new Set(["Organization", "Person"]);
const AUTHORITATIVE_DOMAINS = [
  "wikipedia.org",
  "wikidata.org",
  "crunchbase.com",
  "linkedin.com",
  "github.com",
] as const;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeSchemaType(type: string): string {
  return type.replace(/^https?:\/\/schema\.org\//, "").trim();
}

function schemaTypes(node: JsonObject): string[] {
  const type = node["@type"];
  if (typeof type === "string") {
    return [normalizeSchemaType(type)];
  }
  if (Array.isArray(type)) {
    return type.filter((item): item is string => typeof item === "string").map(normalizeSchemaType);
  }
  return [];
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

function jsonLdNodes(ctx: RuleContext): JsonObject[] {
  const nodes: JsonObject[] = [];
  ctx.$('script[type="application/ld+json"]').each((_index, element) => {
    try {
      nodes.push(...flattenJsonLd(JSON.parse(ctx.$(element).text()) as unknown));
    } catch {
      // Other schema validation rules handle malformed JSON-LD.
    }
  });
  return nodes;
}

function entitySameAsNodes(ctx: RuleContext): JsonObject[] {
  return jsonLdNodes(ctx).filter((node) => {
    const sameAs = node.sameAs;
    return (
      schemaTypes(node).some((type) => ENTITY_TYPES.has(type)) &&
      Array.isArray(sameAs) &&
      sameAs.length > 0
    );
  });
}

function sameAsLinks(node: JsonObject): string[] {
  return Array.isArray(node.sameAs)
    ? node.sameAs.filter((item): item is string => typeof item === "string")
    : [];
}

function isAuthoritativeSameAs(link: string): boolean {
  try {
    const hostname = new URL(link).hostname.toLowerCase();
    return (
      hostname.endsWith(".gov") ||
      AUTHORITATIVE_DOMAINS.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
      )
    );
  } catch {
    return false;
  }
}

export const entitySchemaRule: Rule = {
  id: "geo.entity-schema.missing",
  category: "geo",
  defaultSeverity: "warning",
  run(ctx) {
    if (entitySameAsNodes(ctx).length > 0) {
      return [];
    }

    return [
      {
        ruleId: "geo.entity-schema.missing",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'script[type="application/ld+json"]',
        current: "缺少帶 sameAs 陣列的 Organization 或 Person 實體 schema。",
        suggested: "新增 Organization 或 Person JSON-LD，並用 sameAs 連到品牌、創辦人或官方權威資料頁。",
        source: "schema",
        estimatedImpact: "medium",
      },
    ];
  },
};

export const sameAsLowQualityRule: Rule = {
  id: "geo.sameas-low-quality",
  category: "geo",
  defaultSeverity: "info",
  run(ctx) {
    const links = entitySameAsNodes(ctx).flatMap(sameAsLinks);
    if (links.length === 0 || links.some(isAuthoritativeSameAs)) {
      return [];
    }

    return [
      {
        ruleId: "geo.sameas-low-quality",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: 'script[type="application/ld+json"]',
        current: "sameAs 未連到權威網域，目前缺少 Wikipedia、Wikidata、LinkedIn、GitHub、Crunchbase 或 .gov 來源。",
        suggested: "至少補上一個可信第三方或官方權威頁面，強化 AI 對品牌實體的辨識與引用信心。",
        source: "schema",
        estimatedImpact: "low",
      },
    ];
  },
};
