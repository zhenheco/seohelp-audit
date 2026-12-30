export type AuditSeverity = "critical" | "warning" | "info";
export type AuditRiskLevel = "low" | "medium" | "high";
export type AuditIssueSource =
  | "html-scan"
  | "schema"
  | "readability"
  | "image"
  | "hreflang"
  | "internal-links"
  | "security";
export type AuditImpact = "high" | "medium" | "low";

export interface AuditIssue {
  ruleId: string;
  severity: AuditSeverity;
  riskLevel: AuditRiskLevel;
  page: string;
  selector?: string;
  current: string;
  suggested?: string;
  source: AuditIssueSource;
  estimatedImpact: AuditImpact;
}

export interface HealthScore {
  overall: number;
  technical: number;
  content: number;
  authority: number;
  ux: number;
  accessibility: number;
  security: number;
  aeo: number;
  geo: number;
}

export interface AuditReport {
  url: string;
  /** The address that answered, after redirects. */
  finalUrl: string;
  /** Outside 200-299 the body is not read, so the page findings mean nothing. */
  httpStatus: number;
  scannedAt: string;
  /** Same number as `healthScoreMultiDim.overall`. */
  healthScore: number;
  healthScoreMultiDim: HealthScore;
  issues: AuditIssue[];
  /** BCP-47 language from `<html lang>`, when present. */
  siteLang?: string;
}

export interface AuditWebsiteDeps {
  fetch?: typeof fetch;
  now?: () => Date;
}
