import { findByTag } from "../../page-dom.js";
import type { Rule } from "../types.js";

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const OPENING_CHAR_LIMIT = 600;
const MIN_DIRECT_ANSWER_WORDS = 30;
const MAX_DIRECT_ANSWER_WORDS = 80;
const MIN_DIRECT_ANSWER_CJK = 40;
const MAX_DIRECT_ANSWER_CJK = 120;

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function cjkCount(text: string): number {
  return text.match(CJK_RE)?.length ?? 0;
}

function wordCount(text: string): number {
  return text
    .replace(CJK_RE, " ")
    .split(/\s+/)
    .filter(Boolean).length;
}

function isDirectAnswer(text: string): boolean {
  const cjk = cjkCount(text);
  if (cjk >= MIN_DIRECT_ANSWER_CJK && cjk <= MAX_DIRECT_ANSWER_CJK) {
    return true;
  }

  const words = wordCount(text);
  return words >= MIN_DIRECT_ANSWER_WORDS && words <= MAX_DIRECT_ANSWER_WORDS;
}

export const answerBlockRule: Rule = {
  id: "aeo.answer-block.missing",
  category: "aeo",
  defaultSeverity: "warning",
  run(ctx) {
    const root = ctx.$("main").first();
    const container = root.length > 0 ? root : ctx.$("body").first();
    const openingText = normalizeText(container.text()).slice(0, OPENING_CHAR_LIMIT);
    const hasDirectAnswer = findByTag(container, "p").some((element) => {
      const text = normalizeText(ctx.$(element).text());
      return text.length > 0 && openingText.includes(text) && isDirectAnswer(text);
    });

    if (hasDirectAnswer) {
      return [];
    }

    return [
      {
        ruleId: "aeo.answer-block.missing",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        selector: "main p:first-of-type",
        current: "前段缺少 30-80 字直接答案，或 40-120 個中文字的摘要段落。",
        suggested: "在主內容開頭加入一段可直接回答搜尋者問題的精簡答案，讓答案引擎更容易引用。",
        source: "html-scan",
        estimatedImpact: "medium",
      },
    ];
  },
};
