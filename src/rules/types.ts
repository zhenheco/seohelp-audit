import type * as cheerio from "cheerio/slim";
import type { AuditIssue, AuditSeverity } from "../types.js";
import type { ScoreCategory } from "./score-category.js";

export interface LinkCheck {
  url: string;
  ok: boolean;
  status?: number;
}

export interface RuleContext {
  pageUrl: string;
  html: string;
  $: cheerio.CheerioAPI;
  response?: Response;
  robotsTxt?: string | null;
  linkChecks?: LinkCheck[];
  fetch?: typeof fetch;
}

export interface Rule {
  id: string;
  category: ScoreCategory;
  defaultSeverity: AuditSeverity;
  run(ctx: RuleContext): AuditIssue[] | Promise<AuditIssue[]>;
}
