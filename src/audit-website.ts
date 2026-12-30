import * as cheerio from "cheerio/slim";
import { scanHtml } from "./scan-html.js";
import { scoreHealthMultiDim } from "./score.js";
import type { AuditReport, AuditWebsiteDeps } from "./types.js";
import { ALL_RULES, htmlScanRules, runRules } from "./rules/index.js";
import type { LinkCheck, RuleContext } from "./rules/types.js";
import {
  DEFAULT_MAX_AUDIT_RESPONSE_BYTES,
  DEFAULT_MAX_METADATA_RESPONSE_BYTES,
  fetchTextWithLimits,
  fetchWithTimeout,
} from "./fetch-limits.js";

const MAX_INTERNAL_LINK_CHECKS = 25;
// Loading speed is not measured, so no page can claim a score of 90 or more.
const OVERALL_CAP_WITHOUT_SPEED = 89;

export async function auditWebsite(
  url: string,
  deps: AuditWebsiteDeps = {},
): Promise<AuditReport> {
  const fetchFn = deps.fetch ?? fetch;
  const now = deps.now ?? (() => new Date());

  let response: Response;
  let html: string;
  try {
    const fetched = await fetchTextWithLimits(fetchFn, url, {
      headers: { "User-Agent": "Mozilla/5.0 (SEOHelp audit)" },
    }, {
      maxBytes: DEFAULT_MAX_AUDIT_RESPONSE_BYTES,
      tooLargeErrorCode: "audit_response_too_large",
      notHtmlErrorCode: "audit_not_html",
    });
    response = fetched.response;
    html = fetched.text;
  } catch (cause) {
    if (isUnusableResponse(cause)) {
      throw cause;
    }
    throw new Error("audit_fetch_failed", { cause });
  }
  const pageUrl = response.url || url;
  const robotsTxt = await fetchRobotsText(fetchFn, pageUrl);
  const $ = cheerio.load(html);
  const htmlIssues = scanHtml({ html, pageUrl: url });
  const ruleCtx: RuleContext = {
    pageUrl,
    html,
    $,
    response,
    robotsTxt,
    linkChecks: [],
    fetch: fetchFn,
  };
  ruleCtx.linkChecks = await collectInternalLinkChecks(ruleCtx, fetchFn);
  const htmlScanRuleIds = new Set(htmlScanRules.map((rule) => rule.id));
  const auditRules = ALL_RULES.filter((rule) => !htmlScanRuleIds.has(rule.id));
  const auditRuleIssues = await Promise.resolve(runRules(ruleCtx, auditRules));
  const issues = [...htmlIssues, ...auditRuleIssues];
  const healthScoreMultiDim = scoreHealthMultiDim(issues, {
    overallCap: OVERALL_CAP_WITHOUT_SPEED,
  });
  const report: AuditReport = {
    url,
    finalUrl: pageUrl,
    httpStatus: response.status,
    scannedAt: now().toISOString(),
    healthScore: healthScoreMultiDim.overall,
    healthScoreMultiDim,
    issues,
  };

  const siteLang = extractHtmlLang(html);
  if (siteLang) {
    report.siteLang = siteLang;
  }

  return report;
}

function extractHtmlLang(rawHtml: string): string | undefined {
  const match = rawHtml.match(/<html\b[^>]*\blang\s*=\s*["']?\s*([a-zA-Z]{2,3}(?:-[a-zA-Z0-9]+)?)/i);
  const value = match?.[1]?.trim();
  return value || undefined;
}

async function collectInternalLinkChecks(
  ctx: RuleContext,
  fetchFn: typeof fetch,
): Promise<LinkCheck[]> {
  const urls = internalLinkUrls(ctx).slice(0, MAX_INTERNAL_LINK_CHECKS);
  return Promise.all(urls.map((url) => checkLink(fetchFn, url)));
}

function internalLinkUrls(ctx: RuleContext): string[] {
  let pageUrl: URL;
  try {
    pageUrl = new URL(ctx.pageUrl);
  } catch {
    return [];
  }

  const urls = new Map<string, string>();
  ctx.$("a[href]").each((_index, element) => {
    const href = ctx.$(element).attr("href");
    if (!href) {
      return;
    }

    try {
      const url = new URL(href, pageUrl);
      if (!["http:", "https:"].includes(url.protocol)) {
        return;
      }
      if (url.origin !== pageUrl.origin) {
        return;
      }
      const dedupeKey = normalizeComparableUrl(url);
      if (!urls.has(dedupeKey)) {
        urls.set(dedupeKey, url.href);
      }
    } catch {
      // Malformed hrefs are ignored by the checker.
    }
  });

  return [...urls.values()];
}

async function checkLink(
  fetchFn: typeof fetch,
  url: string,
): Promise<LinkCheck> {
  try {
    let response = await fetchWithTimeout(fetchFn, url, { method: "HEAD" });
    if (!response.ok) {
      response = await fetchWithTimeout(fetchFn, url, { method: "GET" });
    }

    return { url, status: response.status, ok: response.ok };
  } catch {
    return { url, ok: false };
  }
}

async function fetchRobotsText(
  fetchFn: typeof fetch,
  pageUrl: string,
): Promise<string | null> {
  let robotsUrl: string;
  try {
    robotsUrl = new URL("/robots.txt", pageUrl).href;
  } catch {
    return null;
  }

  try {
    const { response, text } = await fetchTextWithLimits(
      fetchFn,
      robotsUrl,
      undefined,
      {
        maxBytes: DEFAULT_MAX_METADATA_RESPONSE_BYTES,
        tooLargeErrorCode: "robots_too_large",
      },
    );
    return response.ok ? text : null;
  } catch {
    return null;
  }
}

function normalizeComparableUrl(url: URL): string {
  const normalized = new URL(url.href);
  normalized.hash = "";
  return normalized.href.replace(/\/$/, "");
}

function isUnusableResponse(error: unknown): boolean {
  return (
    error instanceof Error &&
    /^audit_(response_too_large:|not_html$)/.test(error.message)
  );
}
