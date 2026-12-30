import type { AuditIssue } from "../types.js";
import type { Rule, RuleContext } from "./types.js";

export function runRules(
  ctx: RuleContext,
  rules: Rule[],
): AuditIssue[] | Promise<AuditIssue[]> {
  const results: (AuditIssue[] | Promise<AuditIssue[]>)[] = [];
  let hasAsync = false;

  for (const rule of rules) {
    const result = rule.run(ctx);

    if (result instanceof Promise) {
      hasAsync = true;
    }

    results.push(result);
  }

  if (!hasAsync) {
    return (results as AuditIssue[][]).flat();
  }

  return Promise.all(results).then((arr) => arr.flat());
}
