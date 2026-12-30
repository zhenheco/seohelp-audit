export type ScoreCategory =
  | "technical"
  | "content"
  | "authority"
  | "ux"
  | "accessibility"
  | "security"
  | "aeo"
  | "geo";

export const SCORE_CATEGORIES: readonly ScoreCategory[] = [
  "technical",
  "content",
  "authority",
  "ux",
  "accessibility",
  "security",
  "aeo",
  "geo",
] as const;
