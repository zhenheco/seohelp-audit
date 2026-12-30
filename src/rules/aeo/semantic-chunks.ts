import { findByTag } from "../../page-dom.js";
import type { Rule } from "../types.js";

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const LONG_PAGE_WORD_THRESHOLD = 600;
const LONG_SECTION_AVERAGE_THRESHOLD = 300;

function wordCount(text: string): number {
  const cjk = text.match(CJK_RE)?.length ?? 0;
  const words = text
    .replace(CJK_RE, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return cjk + words;
}

export const semanticChunksRule: Rule = {
  id: "aeo.semantic-chunks.poor",
  category: "aeo",
  defaultSeverity: "info",
  run(ctx) {
    const root = ctx.$("main").first();
    const container = root.length > 0 ? root : ctx.$("body").first();
    const h2Count = findByTag(container, "h2").length;
    const totalWords = wordCount(container.text());

    if (totalWords > LONG_PAGE_WORD_THRESHOLD && h2Count <= 1) {
      return [
        {
          ruleId: "aeo.semantic-chunks.poor",
          severity: "info",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector: "h2",
          current: `全文超過 600 字但 H2 不足，目前約 ${totalWords} 字、${h2Count} 個 H2。`,
          suggested: "將長內容拆成多個 134-167 字左右的小節，並用 H2 標示每個語意區塊。",
          source: "html-scan",
          estimatedImpact: "low",
        },
      ];
    }

    const sections: number[] = [];
    let currentSection = "";
    let seenH2 = false;

    for (const child of container.children().toArray()) {
      const tagName = (child as { tagName?: string }).tagName?.toLowerCase();
      if (tagName === "h2") {
        if (seenH2) {
          sections.push(wordCount(currentSection));
        }
        seenH2 = true;
        currentSection = "";
        continue;
      }
      if (seenH2) {
        currentSection += ` ${ctx.$(child).text()}`;
      }
    }

    if (sections.length === 0) {
      return [];
    }

    const average = sections.reduce((sum, count) => sum + count, 0) / sections.length;
    if (average <= LONG_SECTION_AVERAGE_THRESHOLD) {
      return [];
    }

    return [
      {
        ruleId: "aeo.semantic-chunks.poor",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        selector: "h2",
        current: `H2 區塊平均超過 300 字，目前平均約 ${Math.round(average)} 字。`,
        suggested: "縮短相鄰 H2 之間的段落，讓每個小節聚焦一個可引用答案。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
