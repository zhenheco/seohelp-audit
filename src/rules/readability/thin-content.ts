import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

const MIN_CONTENT_UNITS = 80;
const CJK_RANGES: Array<[number, number]> = [
  [0x3040, 0x30ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xac00, 0xd7af],
  [0xf900, 0xfaff],
  [0x20000, 0x2a6df],
  [0x2a700, 0x2b73f],
  [0x2b740, 0x2b81f],
  [0x2b820, 0x2ceaf],
  [0x2ceb0, 0x2ebef],
  [0x30000, 0x3134f],
  [0x31350, 0x323af],
];

const wordSegmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : null;

function isCjkCodePoint(codePoint: number): boolean {
  return CJK_RANGES.some(([start, end]) => codePoint >= start && codePoint <= end);
}

function cjkCount(text: string): number {
  let count = 0;
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint !== undefined && isCjkCodePoint(codePoint)) {
      count += 1;
    }
  }
  return count;
}

function containsCjk(text: string): boolean {
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint !== undefined && isCjkCodePoint(codePoint)) {
      return true;
    }
  }
  return false;
}

function wordCount(text: string): number {
  if (wordSegmenter) {
    return [...wordSegmenter.segment(text)].filter(
      (segment) => segment.isWordLike && !containsCjk(segment.segment),
    ).length;
  }

  return text.match(/[\p{L}\p{N}]+/gu)?.filter((word) => !containsCjk(word))
    .length ?? 0;
}

function contentText(ctx: Parameters<Rule["run"]>[0]): string {
  const main = ctx.$("main,article").first();
  const root = main.length > 0 ? main : ctx.$("body");
  return root.text().replace(/\s+/g, " ").trim();
}

function contentUnitCount(text: string): number {
  return cjkCount(text) + wordCount(text);
}

export const thinContentRule = {
  id: "content.thin",
  category: "content",
  defaultSeverity: "warning",
  run(ctx) {
    const units = contentUnitCount(contentText(ctx));
    if (units >= MIN_CONTENT_UNITS) {
      return [];
    }

    return [
      {
        ruleId: "content.thin",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        current: `content_units=${units}`,
        suggested: "補足可索引主內容，加入具體說明、案例、FAQ 或下一步行動。",
        source: "readability",
        estimatedImpact: "medium",
      } satisfies AuditIssue,
    ];
  },
} satisfies Rule;
