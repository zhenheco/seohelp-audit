import type { AuditIssue } from "../../types.js";
import { textWithout } from "../../page-dom.js";
import type { Rule } from "../types.js";

const NOT_MAIN_TEXT = new Set(["nav", "footer", "header", "script", "style"]);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
}

function sentenceCount(text: string): number {
  const sentences = text
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return Math.max(sentences.length, 1);
}

export function countSyllables(word: string): number {
  const normalized = word.toLowerCase().replace(/[^a-z]/g, "");
  let cleaned = normalized.replace(/(?:es|ed)$/, "");
  if (cleaned.endsWith("e") && !/[^aeiouy]le$/.test(cleaned)) {
    cleaned = cleaned.slice(0, -1);
  }
  const matches = cleaned.match(/[aeiouy]+/g);

  return Math.max(matches?.length ?? 1, 1);
}

function estimateGrade(text: string): number | undefined {
  const list = words(text);
  if (list.length < 50) {
    return undefined;
  }

  const syllables = list.reduce(
    (total, word) => total + countSyllables(word),
    0,
  );
  const sentences = sentenceCount(text);

  return (
    0.39 * (list.length / sentences) +
    11.8 * (syllables / list.length) -
    15.59
  );
}

function mainText(ctx: Parameters<Rule["run"]>[0]): string {
  return ctx
    .$("body")
    .toArray()
    .map((body) => textWithout(body, NOT_MAIN_TEXT))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export const fleschReadabilityRule: Rule = {
  id: "readability.too-hard",
  category: "content",
  defaultSeverity: "info",
  run(ctx) {
    const grade = estimateGrade(mainText(ctx));
    if (grade === undefined || grade <= 14) {
      return [];
    }

    const issue: AuditIssue = {
      ruleId: "readability.too-hard",
      severity: "info",
      riskLevel: "low",
      page: ctx.pageUrl,
      current: `estimated_grade=${grade.toFixed(1)}`,
      suggested: "縮短句子、改用常見字，並拆分過長段落。",
      source: "readability",
      estimatedImpact: "low",
    };

    return [issue];
  },
};
