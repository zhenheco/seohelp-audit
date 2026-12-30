import * as cheerio from "cheerio/slim";
import { htmlScanRules } from "./rules/index.js";
import { runRules } from "./rules/run.js";
import type { RuleContext } from "./rules/types.js";
import type { AuditIssue } from "./types.js";

interface ScanHtmlInput {
  html: string;
  pageUrl: string;
}

export function scanHtml(input: ScanHtmlInput): AuditIssue[] {
  const $ = cheerio.load(input.html);
  const ctx: RuleContext = { pageUrl: input.pageUrl, html: input.html, $ };
  const result = runRules(ctx, htmlScanRules);

  if (result instanceof Promise) {
    throw new Error("scanHtml requires all htmlScanRules to be synchronous");
  }

  return result;
}
