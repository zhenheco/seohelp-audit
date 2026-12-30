import { cleanText } from "./clean-text.js";
import { issueText } from "./issue-text.js";
import type { WordingLang } from "./rule-titles.js";
import type { AuditImpact, AuditIssue, AuditSeverity } from "./types.js";

const MAX_EXAMPLES = 3;
const SEVERITY_ORDER: AuditSeverity[] = ["critical", "warning", "info"];
const IMPACT_ORDER: AuditImpact[] = ["high", "medium", "low"];

/** Everything one rule found, in the shape that --json prints. */
export interface Finding {
  ruleId: string;
  severity: AuditSeverity;
  impact: AuditImpact;
  title: string;
  explanation: string;
  found: string;
  howToFix: string;
  count: number;
  examples: string[];
  selectors: string[];
}

function firstDistinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].slice(0, MAX_EXAMPLES);
}

/** One entry per rule, most important first. The first three are the top fixes. */
export function rankFindings(issues: AuditIssue[], lang: WordingLang): Finding[] {
  const sorted = [...issues].sort(
    (a, b) =>
      SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
      IMPACT_ORDER.indexOf(a.estimatedImpact) - IMPACT_ORDER.indexOf(b.estimatedImpact),
  );
  const byRule = new Map<string, AuditIssue[]>();
  for (const issue of sorted) {
    const group = byRule.get(issue.ruleId);
    if (group) group.push(issue);
    else byRule.set(issue.ruleId, [issue]);
  }

  return [...byRule.values()].map((group) => {
    const worst = group[0]!;
    const texts = group.map((issue) => issueText(issue, lang));
    const examples = firstDistinct(texts.map((text) => cleanText(text.current)));
    return {
      ruleId: worst.ruleId,
      severity: worst.severity,
      impact: worst.estimatedImpact,
      title: texts[0]!.title,
      explanation: texts[0]!.explanation,
      found: examples[0] ?? "",
      howToFix: firstDistinct(texts.map((text) => cleanText(text.suggested))).join("\n"),
      count: group.length,
      examples,
      selectors: firstDistinct(group.map((issue) => cleanText(issue.selector ?? ""))),
    };
  });
}
