import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

type JsonObject = Record<string, unknown>;

const REQUIRED_PROPS: Record<string, readonly string[]> = {
  Article: ["headline"],
  BlogPosting: ["headline"],
  Organization: ["name"],
  Product: ["name"],
  FAQPage: ["mainEntity"],
  HowTo: ["name", "step"],
  BreadcrumbList: ["itemListElement"],
};

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

type SchemaTypeResult =
  | { status: "ok"; types: string[] }
  | { status: "missing" }
  | { status: "malformed" };

function normalizeSchemaType(type: string): string {
  const httpsPrefix = "https://schema.org/";
  const httpPrefix = "http://schema.org/";

  if (type.startsWith(httpsPrefix)) {
    return type.slice(httpsPrefix.length);
  }

  if (type.startsWith(httpPrefix)) {
    return type.slice(httpPrefix.length);
  }

  return type;
}

function schemaTypes(node: JsonObject): SchemaTypeResult {
  const raw = node["@type"];

  if (raw === undefined) {
    return { status: "missing" };
  }

  if (typeof raw === "string") {
    return { status: "ok", types: [normalizeSchemaType(raw)] };
  }

  if (Array.isArray(raw)) {
    if (!raw.every((item): item is string => typeof item === "string")) {
      return { status: "malformed" };
    }

    return { status: "ok", types: raw.map(normalizeSchemaType) };
  }

  return { status: "malformed" };
}

function isGraphContainer(node: JsonObject): boolean {
  return node["@type"] === undefined && Array.isArray(node["@graph"]);
}

function flattenJsonLd(value: unknown): JsonObject[] {
  const nodes: JsonObject[] = [];

  for (const item of asArray(value)) {
    if (!isObject(item)) {
      continue;
    }

    nodes.push(item);

    const graph = item["@graph"];
    if (Array.isArray(graph)) {
      nodes.push(...graph.filter(isObject));
    }
  }

  return nodes;
}

function hasRequiredProp(node: JsonObject, prop: string): boolean {
  const value = node[prop];
  return value !== undefined && value !== "";
}

export const schemaValidateRule: Rule = {
  id: "schema.invalid",
  category: "technical",
  defaultSeverity: "warning",
  run(ctx) {
    const issues: AuditIssue[] = [];

    ctx.$('script[type="application/ld+json"]').each((index, element) => {
      const selector = `script[type="application/ld+json"]:nth-of-type(${index + 1})`;
      const raw = ctx.$(element).text().trim();
      let parsed: unknown;

      try {
        parsed = JSON.parse(raw) as JsonObject;
      } catch (error) {
        issues.push({
          ruleId: "schema.invalid",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector,
          current: error instanceof Error ? error.message : "invalid JSON-LD",
          suggested: "修正 JSON-LD 語法，並用 Schema.org validator 驗證。",
          source: "schema",
          estimatedImpact: "medium",
        });
        return;
      }

      const nodes = flattenJsonLd(parsed);

      if (nodes.length === 0) {
        issues.push({
          ruleId: "schema.invalid",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector,
          current: "JSON-LD root is not an object or array of objects",
          suggested: "JSON-LD 根節點需為物件、物件陣列，或包含 @graph 的物件。",
          source: "schema",
          estimatedImpact: "medium",
        });
        return;
      }

      for (const node of nodes) {
        if (isGraphContainer(node)) {
          continue;
        }

        const typeResult = schemaTypes(node);

        if (typeResult.status === "missing") {
          issues.push({
            ruleId: "schema.invalid",
            severity: "warning",
            riskLevel: "medium",
            page: ctx.pageUrl,
            selector,
            current: "JSON-LD node is missing @type",
            suggested: "補上 JSON-LD 節點的 @type 欄位。",
            source: "schema",
            estimatedImpact: "medium",
          });
          continue;
        }

        if (typeResult.status === "malformed") {
          issues.push({
            ruleId: "schema.invalid",
            severity: "warning",
            riskLevel: "medium",
            page: ctx.pageUrl,
            selector,
            current: "JSON-LD @type must be a string or array of strings",
            suggested: "將 JSON-LD @type 改為字串，或只包含字串的陣列。",
            source: "schema",
            estimatedImpact: "medium",
          });
          continue;
        }

        for (const type of typeResult.types) {
          const required = REQUIRED_PROPS[type];

          if (required === undefined) {
            continue;
          }

          for (const prop of required) {
            if (!hasRequiredProp(node, prop)) {
              issues.push({
                ruleId: "schema.missing-required-prop",
                severity: "warning",
                riskLevel: "medium",
                page: ctx.pageUrl,
                selector,
                current: `${type}.${prop}`,
                suggested: `補上 ${type} schema 的 ${prop} 欄位。`,
                source: "schema",
                estimatedImpact: "medium",
              });
            }
          }
        }
      }
    });

    return issues;
  },
};
