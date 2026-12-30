import type { AuditIssue, HealthScore } from "./types.js";
import type { ScoreCategory } from "./rules/score-category.js";
import { SCORE_CATEGORIES } from "./rules/score-category.js";

// Limits how much one repeated problem can lower a category.
const MAX_COUNTED_PER_RULE = 3;
const MAX_DEDUCTION_PER_SOURCE = 100;
const MAX_DEDUCTION_PER_ISSUE = 40;
const FATAL_CLASS_DEDUCTION = 90;
const CONTENT_CLUSTER_SCORE_CAP = 50;
const ACCESSIBILITY_CLUSTER_SCORE_CAP = 25;
const CONTENT_CLUSTER_MIN_WARNING_OR_CRITICAL = 3;
const ACCESSIBILITY_CLUSTER_MIN_WARNING_OR_CRITICAL = 3;

const SEVERITY_WEIGHT: Record<AuditIssue["severity"], number> = {
  critical: 25,
  warning: 10,
  info: 2,
};

const FATAL_CLASS_RULE_IDS = new Set([
  "indexability.noindex",
  "http.4xx",
  "http.5xx",
  "indexability.robots-disallow",
]);

// Relative weights; scoreOverall divides by their sum, which is not 1.
const CATEGORY_WEIGHT_FOR_OVERALL: Record<ScoreCategory, number> = {
  technical: 0.22,
  content: 0.22,
  accessibility: 0.15,
  security: 0.13,
  aeo: 0.04,
  ux: 0.03,
  authority: 0.015,
  geo: 0.005,
};

interface CategorySeverityCount {
  critical: number;
  warningOrCritical: number;
}

interface ScoreHealthMultiDimOptions {
  overallCap?: number;
}

const RULE_CATEGORY: Record<string, ScoreCategory> = {
  "meta.description.tooShort": "content",
  "og.image.missing": "content",
  "og.title.missing": "content",
  "canonical.missing": "technical",
  "h1.missing": "technical",
  "h1.duplicate": "technical",
  "heading.hierarchy.skip": "technical",
  "heading.empty": "technical",
  "alt.missing": "accessibility",
  "structured-data.missing": "technical",
  "sitemap.inconsistent": "technical",
  "content.missing-topic": "content",
  "schema.invalid": "technical",
  "schema.missing-required-prop": "technical",
  "readability.too-hard": "content",
  "readability.cjk.long-paragraph": "content",
  "readability.cjk.no-connector": "content",
  "content.thin": "content",
  "security.missing-csp": "security",
  "security.mixed-content": "security",
  "security.missing-hsts": "security",
  "security.missing-x-frame-options": "security",
  "security.missing-referrer-policy": "security",
  "image.legacy-format": "ux",
  "image.no-lazy": "ux",
  "image.no-dimensions": "ux",
  "hreflang.mismatch": "authority",
  "hreflang.missing-x-default": "authority",
  "http.4xx": "technical",
  "http.5xx": "technical",
  "indexability.noindex": "technical",
  "indexability.robots-disallow": "technical",
  "links.broken-rate": "technical",
};

export const KNOWN_ISSUE_IDS = Object.keys(RULE_CATEGORY);

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function categoryForRule(ruleId: string): ScoreCategory {
  const category = RULE_CATEGORY[ruleId];
  if (category) {
    return category;
  }

  if (ruleId.startsWith("aeo.")) {
    return "aeo";
  }

  if (ruleId.startsWith("geo.")) {
    return "geo";
  }

  return "content";
}

export function scoreHealthMultiDim(
  issues: AuditIssue[],
  options: ScoreHealthMultiDimOptions = {},
): HealthScore {
  const deductions: Record<ScoreCategory, number> = {
    technical: 0,
    content: 0,
    authority: 0,
    ux: 0,
    accessibility: 0,
    security: 0,
    aeo: 0,
    geo: 0,
  };
  const deductionBySource = new Map<string, number>();
  const categorySeverityCounts: Record<ScoreCategory, CategorySeverityCount> = {
    technical: { critical: 0, warningOrCritical: 0 },
    content: { critical: 0, warningOrCritical: 0 },
    authority: { critical: 0, warningOrCritical: 0 },
    ux: { critical: 0, warningOrCritical: 0 },
    accessibility: { critical: 0, warningOrCritical: 0 },
    security: { critical: 0, warningOrCritical: 0 },
    aeo: { critical: 0, warningOrCritical: 0 },
    geo: { critical: 0, warningOrCritical: 0 },
  };
  const issuesByRule = new Map<
    string,
    Array<{
      issue: AuditIssue;
      category: ScoreCategory;
      originalIndex: number;
    }>
  >();

  for (const [originalIndex, issue] of issues.entries()) {
    const category = categoryForRule(issue.ruleId);
    const ruleKey = `${category}:${issue.ruleId}`;
    const groupedIssues = issuesByRule.get(ruleKey) ?? [];
    groupedIssues.push({ issue, category, originalIndex });
    issuesByRule.set(ruleKey, groupedIssues);
  }

  const countedIssues = Array.from(issuesByRule.values())
    .flatMap((groupedIssues) =>
      [...groupedIssues]
        .sort(
          (left, right) =>
            SEVERITY_WEIGHT[right.issue.severity] -
              SEVERITY_WEIGHT[left.issue.severity] ||
            left.originalIndex - right.originalIndex,
        )
        .slice(0, MAX_COUNTED_PER_RULE),
    )
    .sort((left, right) => left.originalIndex - right.originalIndex);

  for (const { issue, category } of countedIssues) {
    if (issue.severity === "critical") {
      categorySeverityCounts[category].critical += 1;
    }
    if (issue.severity === "critical" || issue.severity === "warning") {
      categorySeverityCounts[category].warningOrCritical += 1;
    }

    const sourceKey = `${category}:${issue.source}`;
    const sourceDeduction = deductionBySource.get(sourceKey) ?? 0;
    const remainingSourceDeduction =
      MAX_DEDUCTION_PER_SOURCE - sourceDeduction;
    if (remainingSourceDeduction <= 0) {
      continue;
    }

    const issueDeduction = FATAL_CLASS_RULE_IDS.has(issue.ruleId)
      ? FATAL_CLASS_DEDUCTION
      : Math.min(SEVERITY_WEIGHT[issue.severity], MAX_DEDUCTION_PER_ISSUE);
    const deduction = Math.min(issueDeduction, remainingSourceDeduction);
    deductionBySource.set(sourceKey, sourceDeduction + deduction);
    deductions[category] += deduction;
  }

  const categoryScores = SCORE_CATEGORIES.reduce<Record<ScoreCategory, number>>(
    (acc, category) => {
      acc[category] = applyCategoryScoreCap(
        category,
        clampScore(100 - deductions[category]),
        categorySeverityCounts[category],
      );
      return acc;
    },
    {
      technical: 100,
      content: 100,
      authority: 100,
      ux: 100,
      accessibility: 100,
      security: 100,
      aeo: 100,
      geo: 100,
    },
  );

  const overall = scoreOverall(categoryScores, options);

  return {
    overall,
    technical: categoryScores.technical,
    content: categoryScores.content,
    authority: categoryScores.authority,
    ux: categoryScores.ux,
    accessibility: categoryScores.accessibility,
    security: categoryScores.security,
    aeo: categoryScores.aeo,
    geo: categoryScores.geo,
  };
}

function applyCategoryScoreCap(
  category: ScoreCategory,
  score: number,
  severityCount: CategorySeverityCount,
): number {
  if (
    category === "content" &&
    severityCount.warningOrCritical >= CONTENT_CLUSTER_MIN_WARNING_OR_CRITICAL
  ) {
    return Math.min(score, CONTENT_CLUSTER_SCORE_CAP);
  }

  if (
    category === "accessibility" &&
    (severityCount.critical >= 1 ||
      severityCount.warningOrCritical >=
        ACCESSIBILITY_CLUSTER_MIN_WARNING_OR_CRITICAL)
  ) {
    return Math.min(score, ACCESSIBILITY_CLUSTER_SCORE_CAP);
  }

  return score;
}

function scoreOverall(
  categoryScores: Record<ScoreCategory, number>,
  options: ScoreHealthMultiDimOptions,
): number {
  const includedWeight = SCORE_CATEGORIES.reduce(
    (total, category) => total + CATEGORY_WEIGHT_FOR_OVERALL[category],
    0,
  );
  const weightedScore = SCORE_CATEGORIES.reduce(
    (total, category) =>
      total + categoryScores[category] * CATEGORY_WEIGHT_FOR_OVERALL[category],
    0,
  );
  const overall = clampScore(weightedScore / includedWeight);

  return options.overallCap === undefined
    ? overall
    : Math.min(overall, options.overallCap);
}
