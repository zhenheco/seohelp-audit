import type { Rule } from "../types.js";

type JsonObject = Record<string, unknown>;

const ANSWER_SCHEMA_TYPES = new Set(["FAQPage", "QAPage", "HowTo"]);

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeSchemaType(type: string): string {
  return type
    .replace(/^https?:\/\/schema\.org\//, "")
    .trim();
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

export const faqSchemaRule: Rule = {
  id: "aeo.faq-schema.missing",
  category: "aeo",
  defaultSeverity: "warning",
  run(ctx) {
    const hasAnswerSchema = ctx
      .$('script[type="application/ld+json"]')
      .toArray()
      .some((element) => {
        try {
          const parsed = JSON.parse(ctx.$(element).text()) as unknown;
          return flattenJsonLd(parsed).some((node) =>
            schemaTypes(node).some((type) => ANSWER_SCHEMA_TYPES.has(type)),
          );
        } catch {
          return false;
        }
      });

    if (hasAnswerSchema) {
      return [];
    }

    return [
      {
        ruleId: "aeo.faq-schema.missing",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: 'script[type="application/ld+json"]',
        current: "缺少 FAQPage、QAPage 或 HowTo 結構化資料。",
        suggested: "為常見問答、問答頁或教學內容補上對應 JSON-LD，提升答案引擎理解度。",
        source: "schema",
        estimatedImpact: "medium",
      },
    ];
  },
};
