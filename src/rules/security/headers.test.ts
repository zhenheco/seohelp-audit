import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { securityHeadersRule } from "./headers.js";

function run(
  markup: string,
  response?: Response,
  pageUrl = "https://example.com",
) {
  const html = `<html><head></head><body>${markup}</body></html>`;
  const $ = cheerio.load(html);
  const issues = securityHeadersRule.run({ pageUrl, html, $, response });

  if (issues instanceof Promise) {
    throw new Error("securityHeadersRule must be synchronous");
  }

  return issues;
}

function secureResponse() {
  return new Response("", {
    headers: {
      "content-security-policy": "default-src 'self'",
      "strict-transport-security": "max-age=31536000",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
  });
}

describe("securityHeadersRule", () => {
  it("flags missing security headers on HTTPS responses", () => {
    const issues = run("", new Response("", { headers: {} }));

    expect(issues.map((issue) => issue.ruleId)).toEqual([
      "security.missing-csp",
      "security.missing-hsts",
      "security.missing-x-frame-options",
      "security.missing-referrer-policy",
    ]);
  });

  it("does not flag when headers are present with mixed case names", () => {
    const response = new Response("", {
      headers: {
        "Content-Security-Policy": "default-src 'self'",
        "Strict-Transport-Security": "max-age=31536000",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      },
    });

    expect(run("", response)).toEqual([]);
  });

  it("flags mixed content assets on HTTPS pages", () => {
    const issues = run(
      '<script src="http://cdn.example.com/a.js"></script><link href="http://cdn.example.com/a.css"><img src="http://cdn.example.com/a.png">',
      secureResponse(),
    );

    expect(issues.map((issue) => issue.ruleId)).toEqual([
      "security.mixed-content",
      "security.mixed-content",
      "security.mixed-content",
    ]);
    expect(issues.every((issue) => issue.severity === "critical")).toBe(true);
  });

  it.each([
    ["iframe", '<iframe src="http://cdn.example.com/a.html"></iframe>'],
    ["video", '<video src="http://cdn.example.com/a.mp4"></video>'],
    ["audio", '<audio src="http://cdn.example.com/a.mp3"></audio>'],
    ["source", '<source src="http://cdn.example.com/a.webm">'],
    ["embed", '<embed src="http://cdn.example.com/a.swf">'],
    ["object", '<object data="http://cdn.example.com/a.pdf"></object>'],
  ])("flags mixed content %s resources on HTTPS pages", (_tag, markup) => {
    const issues = run(markup, secureResponse());

    expect(issues.map((issue) => issue.ruleId)).toEqual([
      "security.mixed-content",
    ]);
    expect(issues[0]?.severity).toBe("critical");
  });

  it("ignores HTTPS subresources on HTTPS pages", () => {
    const issues = run(
      [
        '<script src="https://cdn.example.com/a.js"></script>',
        '<link href="https://cdn.example.com/a.css">',
        '<img src="https://cdn.example.com/a.png">',
        '<iframe src="https://cdn.example.com/a.html"></iframe>',
        '<video src="https://cdn.example.com/a.mp4"></video>',
        '<audio src="https://cdn.example.com/a.mp3"></audio>',
        '<source src="https://cdn.example.com/a.webm">',
        '<embed src="https://cdn.example.com/a.swf">',
        '<object data="https://cdn.example.com/a.pdf"></object>',
      ].join(""),
      secureResponse(),
    );

    expect(issues).toEqual([]);
  });

  it("ignores non-asset HTTP links on HTTPS pages", () => {
    expect(
      run('<a href="http://example.com">Example</a>', secureResponse()),
    ).toEqual([]);
  });

  it("does not require HSTS on HTTP pages", () => {
    const response = new Response("", {
      headers: {
        "content-security-policy": "default-src 'self'",
        "x-frame-options": "DENY",
        "referrer-policy": "strict-origin-when-cross-origin",
      },
    });

    expect(run("", response, "http://example.com")).toEqual([]);
  });

  it("accepts frame-ancestors in multi-directive CSP with quoted sources", () => {
    const response = new Response("", {
      headers: {
        "content-security-policy":
          "default-src 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self' https://partner.example.com",
        "strict-transport-security": "max-age=31536000",
        "referrer-policy": "strict-origin-when-cross-origin",
      },
    });

    expect(run("", response)).toEqual([]);
  });

  it("skips evaluation when response is absent", () => {
    expect(run('<img src="http://cdn.example.com/a.png">')).toEqual([]);
  });
});
