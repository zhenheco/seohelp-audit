import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

function getHeader(response: Response, name: string): string | null {
  return response.headers.get(name);
}

function hasHeader(response: Response, name: string): boolean {
  return getHeader(response, name) !== null;
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function splitCspDirectives(policy: string): string[] {
  const directives: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (const char of policy) {
    if ((char === "'" || char === '"') && quote === null) {
      quote = char;
    } else if (char === quote) {
      quote = null;
    }

    if (char === ";" && quote === null) {
      directives.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  if (current.trim()) {
    directives.push(current.trim());
  }

  return directives;
}

function hasCspDirective(policy: string, name: string): boolean {
  return splitCspDirectives(policy).some((directive) => {
    const directiveName = directive.match(/^\S+/)?.[0].toLowerCase();
    return directiveName === name.toLowerCase();
  });
}

function hasFrameProtection(response: Response): boolean {
  if (hasHeader(response, "x-frame-options")) {
    return true;
  }

  const csp = getHeader(response, "content-security-policy");
  return csp !== null && hasCspDirective(csp, "frame-ancestors");
}

function mixedContentIssues(ctx: Parameters<Rule["run"]>[0]): AuditIssue[] {
  if (!isHttps(ctx.pageUrl)) {
    return [];
  }

  const issues: AuditIssue[] = [];

  ctx
    .$(
      "script[src],link[href],img[src],iframe[src],video[src],audio[src],source[src],embed[src],object[data]",
    )
    .each((_index, element) => {
      const tagName = element.tagName.toLowerCase();
      const attributeName =
        tagName === "link" ? "href" : tagName === "object" ? "data" : "src";
      const value = ctx.$(element).attr(attributeName) ?? "";
      const current = value.trim();

      if (!current.startsWith("http://")) {
        return;
      }

      issues.push({
        ruleId: "security.mixed-content",
        severity: "critical",
        riskLevel: "high",
        page: ctx.pageUrl,
        selector: element.tagName.toLowerCase(),
        current,
        suggested: "將資源改為 HTTPS，或移除不安全來源。",
        source: "security",
        estimatedImpact: "high",
      });
    });

  return issues;
}

export const securityHeadersRule: Rule = {
  id: "security.missing-csp",
  category: "security",
  defaultSeverity: "warning",
  run(ctx) {
    const response = ctx.response;

    if (!response) {
      return [];
    }

    const issues: AuditIssue[] = [];
    const https = isHttps(ctx.pageUrl);

    if (!hasHeader(response, "content-security-policy")) {
      issues.push({
        ruleId: "security.missing-csp",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        current: "Content-Security-Policy missing",
        suggested: "設定 Content-Security-Policy，至少限制 default-src 與 script-src。",
        source: "security",
        estimatedImpact: "medium",
      });
    }

    issues.push(...mixedContentIssues(ctx));

    if (https && !hasHeader(response, "strict-transport-security")) {
      issues.push({
        ruleId: "security.missing-hsts",
        severity: "warning",
        riskLevel: "medium",
        page: ctx.pageUrl,
        current: "Strict-Transport-Security missing",
        suggested: "設定 HSTS，例如 max-age=31536000; includeSubDomains。",
        source: "security",
        estimatedImpact: "medium",
      });
    }

    if (!hasFrameProtection(response)) {
      issues.push({
        ruleId: "security.missing-x-frame-options",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: "X-Frame-Options missing",
        suggested: "設定 X-Frame-Options: DENY、SAMEORIGIN，或 CSP frame-ancestors。",
        source: "security",
        estimatedImpact: "low",
      });
    }

    if (!hasHeader(response, "referrer-policy")) {
      issues.push({
        ruleId: "security.missing-referrer-policy",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: "Referrer-Policy missing",
        suggested: "設定 Referrer-Policy: strict-origin-when-cross-origin。",
        source: "security",
        estimatedImpact: "low",
      });
    }

    return issues;
  },
};
