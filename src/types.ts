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
  scannedAt: string;
  /** Same number as `healthScoreMultiDim.overall`. */
  healthScore: number;
  healthScoreMultiDim: HealthScore;
  issues: AuditIssue[];
}

export interface AuditWebsiteDeps {
  fetch?: typeof fetch;
  now?: () => Date;
}
