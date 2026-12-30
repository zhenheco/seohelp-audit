import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const CONNECTORS = [
  "而且",
  "因為",
  "所以",
  "但是",
  "然而",
  "此外",
  "另外",
  "首先",
  "其次",
  "最後",
  "總之",
  "因此",
] as const;
const LONG_PARAGRAPH_CJK_THRESHOLD = 200;
const CONNECTOR_CHECK_CJK_THRESHOLD = 80;
const MIN_CJK_RATIO = 0.2;

function cjkCount(text: string): number {
  return text.match(CJK_RE)?.length ?? 0;
}

function connectorCount(text: string): number {
  return CONNECTORS.reduce((count, word) => {
    const matches = text.match(new RegExp(word, "g"));
    return count + (matches?.length ?? 0);
  }, 0);
}

function cjkRatio(text: string, count: number): number {
  const visibleLength = Array.from(text.replace(/\s+/g, "")).length;
  return visibleLength === 0 ? 0 : count / visibleLength;
}

export const cjkReadabilityRule = {
  id: "readability.cjk.long-paragraph",
  category: "content",
  defaultSeverity: "info",
  run(ctx) {
    const issues: AuditIssue[] = [];
    // Not cheerio's own map(), which copies its whole result for every element.
    const paragraphs = ctx.$("p")
      .toArray()
      .map((element) => ctx.$(element).text().trim().replace(/\s+/g, " "))
      .filter(Boolean);

    paragraphs.forEach((paragraph, index) => {
      const count = cjkCount(paragraph);
      const ratio = cjkRatio(paragraph, count);
      if (count > LONG_PARAGRAPH_CJK_THRESHOLD && ratio >= MIN_CJK_RATIO) {
        issues.push({
          ruleId: "readability.cjk.long-paragraph",
          severity: "info",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector: `p:nth-of-type(${index + 1})`,
          current: `cjk_chars=${count}`,
          suggested: "將中文長段落拆成 2 到 3 段，並加入小標或轉折句。",
          source: "readability",
          estimatedImpact: "low",
        });
      }
      if (
        count >= CONNECTOR_CHECK_CJK_THRESHOLD &&
        ratio >= MIN_CJK_RATIO &&
        connectorCount(paragraph) === 0
      ) {
        issues.push({
          ruleId: "readability.cjk.no-connector",
          severity: "info",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector: `p:nth-of-type(${index + 1})`,
          current: "connectors=0",
          suggested: "加入「因此」、「此外」、「然而」等連接詞，改善中文閱讀節奏。",
          source: "readability",
          estimatedImpact: "low",
        });
      }
    });

    return issues;
  },
} satisfies Rule;
