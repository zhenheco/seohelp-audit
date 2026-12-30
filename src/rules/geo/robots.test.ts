import * as cheerio from "cheerio/slim";
import { describe, expect, it } from "vitest";
import type { RuleContext } from "../types.js";
import {
  aiCrawlersBlockedRule,
  aiTrainingBotsBlockedRule,
  allowedPrefixes,
  isPathBlocked,
  parseRobots,
} from "./robots.js";

function ctx(robotsTxt?: string | null): RuleContext {
  const html = "<html><body><main>Guide</main></body></html>";
  return {
    pageUrl: "https://example.com/path",
    html,
    $: cheerio.load(html),
    robotsTxt,
  };
}

describe("parseRobots", () => {
  it("blocks root when the matching group disallows root", () => {
    const [group] = parseRobots("User-agent: *\nDisallow: /");

    expect(group).toBeDefined();
    expect(isPathBlocked(group!, "/")).toBe(true);
  });

  it("keeps root blocked while exposing narrower allowed prefixes", () => {
    const [group] = parseRobots("User-agent: *\nDisallow: /\nAllow: /blog");

    expect(group).toBeDefined();
    expect(isPathBlocked(group!, "/")).toBe(true);
    expect(allowedPrefixes(group!)).toContain("/blog");
  });

  it("lets equal length Allow override Disallow", () => {
    const [group] = parseRobots("User-agent: *\nDisallow: /\nAllow: /");

    expect(group).toBeDefined();
    expect(isPathBlocked(group!, "/")).toBe(false);
  });
});

describe("aiCrawlersBlockedRule", () => {
  it("flags search and citation bots fully blocked by robots.txt", async () => {
    const robotsTxt = `
          User-agent: OAI-SearchBot
          User-agent: PerplexityBot
          Disallow: /
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "critical",
        current: expect.stringContaining("OAI-SearchBot, PerplexityBot"),
      }),
    ]);
  });

  it("skips when robots.txt is not given or cannot be read", async () => {
    await expect(aiCrawlersBlockedRule.run(ctx())).resolves.toEqual([]);
    await expect(aiCrawlersBlockedRule.run(ctx(null))).resolves.toEqual([]);
  });

  it("downgrades search bot blocks when some paths are allowed", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          Allow: /blog
          Allow: /docs
          Allow: /news
          Allow: /about
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "warning",
        current: expect.stringContaining("部分路徑開放"),
      }),
    ]);
    expect(issues[0]?.current).toContain("/blog");
    expect(issues[0]?.current).toContain("/docs");
    expect(issues[0]?.current).toContain("/news");
    expect(issues[0]?.current).not.toContain("/about");
  });

  it("uses the exact search bot group instead of wildcard allowances", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          Allow: /blog

          User-agent: OAI-SearchBot
          Disallow: /

          User-agent: Claude-SearchBot
          Allow: /

          User-agent: PerplexityBot
          Allow: /

          User-agent: Meta-WebIndexer
          Allow: /

          User-agent: Applebot
          Allow: /
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "critical",
        current: expect.stringContaining("全面封鎖"),
      }),
    ]);
    expect(issues[0]?.current).toContain("OAI-SearchBot");
    expect(issues[0]?.current).not.toContain("部分路徑開放");
    expect(issues[0]?.current).not.toContain("/blog");
  });

  it("does not block an exact search bot group allowed at root even when wildcard disallows root", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /

          User-agent: OAI-SearchBot
          Allow: /
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "critical",
      }),
    ]);
    expect(issues[0]?.current).not.toContain("OAI-SearchBot");
    expect(issues[0]?.current).toContain("Claude-SearchBot");
  });

  it("starts a new group when a user-agent follows wildcard rules without a blank line", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          User-agent: OAI-SearchBot
          Allow: /
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "critical",
      }),
    ]);
    expect(issues[0]?.current).toContain("PerplexityBot");
    expect(issues[0]?.current).not.toContain("OAI-SearchBot");
  });

  it("merges duplicate exact search bot groups before checking root access", async () => {
    const robotsTxt = `
          User-agent: OAI-SearchBot
          Disallow: /

          User-agent: OAI-SearchBot
          Allow: /
        `;

    await expect(aiCrawlersBlockedRule.run(ctx(robotsTxt))).resolves.toEqual([]);
  });

  it("keeps severity critical when one search bot is fully blocked and another has partial allowance", async () => {
    const robotsTxt = `
          User-agent: OAI-SearchBot
          Disallow: /
          Allow: /blog

          User-agent: Claude-SearchBot
          Disallow: /
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "critical",
      }),
    ]);
    expect(issues[0]?.current).toContain("全面封鎖");
    expect(issues[0]?.current).toContain("Claude-SearchBot");
    expect(issues[0]?.current).toContain("部分路徑開放");
    expect(issues[0]?.current).toContain("OAI-SearchBot");
    expect(issues[0]?.current).toContain("/blog");
  });

  it("continues to use wildcard-only allowances for search bots", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          Allow: /blog
        `;

    const issues = await aiCrawlersBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-crawlers.blocked",
        severity: "warning",
        current: expect.stringContaining("部分路徑開放"),
      }),
    ]);
    expect(issues[0]?.current).toContain("/blog");
  });

  it("skips search bot blocks when root is allowed at the same length", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          Allow: /
        `;

    await expect(aiCrawlersBlockedRule.run(ctx(robotsTxt))).resolves.toEqual([]);
  });
});

describe("aiTrainingBotsBlockedRule", () => {
  it("flags training bots blocked by robots.txt", async () => {
    const robotsTxt = `
          User-agent: OAI-SearchBot
          Disallow: /

          User-agent: GPTBot
          User-agent: Google-Extended
          Disallow: /
        `;

    const issues = await aiTrainingBotsBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-training-bots.blocked",
        severity: "info",
        current: expect.stringContaining("GPTBot, Google-Extended"),
      }),
    ]);
  });

  it("keeps training bot severity info when some paths are allowed", async () => {
    const robotsTxt = `
          User-agent: GPTBot
          Disallow: /
          Allow: /blog
        `;

    const issues = await aiTrainingBotsBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-training-bots.blocked",
        severity: "info",
        current: expect.stringContaining("部分路徑開放"),
      }),
    ]);
    expect(issues[0]?.current).toContain("/blog");
  });

  it("skips training bot blocks when root is allowed at the same length", async () => {
    const robotsTxt = `
          User-agent: GPTBot
          Disallow: /
          Allow: /
        `;

    await expect(aiTrainingBotsBlockedRule.run(ctx(robotsTxt))).resolves.toEqual([]);
  });

  it("keeps wildcard training bots blocked when a later exact user-agent is allowed without a blank line", async () => {
    const robotsTxt = `
          User-agent: *
          Disallow: /
          User-agent: OAI-SearchBot
          Allow: /
        `;

    const issues = await aiTrainingBotsBlockedRule.run(ctx(robotsTxt));

    expect(issues).toEqual([
      expect.objectContaining({
        ruleId: "geo.ai-training-bots.blocked",
        severity: "info",
      }),
    ]);
    expect(issues[0]?.current).toContain("ClaudeBot");
  });
});
