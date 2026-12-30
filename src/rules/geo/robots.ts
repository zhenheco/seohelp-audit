import type { Rule, RuleContext } from "../types.js";
import {
  DEFAULT_MAX_METADATA_RESPONSE_BYTES,
  fetchTextWithLimits,
} from "../../fetch-limits.js";

const SEARCH_CITATION_BOTS = [
  "OAI-SearchBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Meta-WebIndexer",
  "Applebot",
] as const;
const TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Meta-ExternalAgent",
  "Applebot-Extended",
] as const;

const robotsCache = new WeakMap<RuleContext, Promise<string | null>>();

interface RobotsGroup {
  agents: string[];
  disallows: string[];
  allows: string[];
}

function robotsUrl(pageUrl: string): string | null {
  try {
    return new URL("/robots.txt", pageUrl).href;
  } catch {
    return null;
  }
}

async function fetchRobots(ctx: RuleContext): Promise<string | null> {
  const cached = robotsCache.get(ctx);
  if (cached) {
    return cached;
  }

  const robotsPromise = readRobots(ctx);
  robotsCache.set(ctx, robotsPromise);
  return robotsPromise;
}

async function readRobots(ctx: RuleContext): Promise<string | null> {
  if (ctx.robotsTxt !== undefined) {
    return ctx.robotsTxt;
  }

  if (!ctx.fetch) {
    return null;
  }

  const url = robotsUrl(ctx.pageUrl);
  if (!url) {
    return null;
  }

  try {
    const { response, text } = await fetchTextWithLimits(
      ctx.fetch,
      url,
      undefined,
      {
        maxBytes: DEFAULT_MAX_METADATA_RESPONSE_BYTES,
        tooLargeErrorCode: "robots_too_large",
      },
    );
    if (!response.ok) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

export function parseRobots(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let currentHasRules = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#")[0]?.trim() ?? "";
    if (!line) {
      current = null;
      currentHasRules = false;
      continue;
    }

    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();

    if (key === "user-agent") {
      if (!current || currentHasRules) {
        current = { agents: [], disallows: [], allows: [] };
        groups.push(current);
        currentHasRules = false;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }

    if (key === "disallow" && current) {
      current.disallows.push(value);
      currentHasRules = true;
      continue;
    }

    if (key === "allow" && current) {
      current.allows.push(value);
      currentHasRules = true;
    }
  }

  return groups;
}

function ruleMatches(pattern: string, path: string): boolean {
  // Simplified robots.txt matching: wildcard `*` and end marker `$` are treated
  // as literal characters, so rules are prefix-only matches.
  return pattern.length > 0 && path.startsWith(pattern);
}

export function isPathBlocked(group: RobotsGroup, path: string): boolean {
  let longestMatch: { pattern: string; allow: boolean } | null = null;

  for (const pattern of group.disallows) {
    if (!ruleMatches(pattern, path)) {
      continue;
    }
    if (!longestMatch || pattern.length > longestMatch.pattern.length) {
      longestMatch = { pattern, allow: false };
    }
  }

  for (const pattern of group.allows) {
    if (!ruleMatches(pattern, path)) {
      continue;
    }
    if (!longestMatch || pattern.length >= longestMatch.pattern.length) {
      longestMatch = { pattern, allow: true };
    }
  }

  return longestMatch ? !longestMatch.allow : false;
}

export function allowedPrefixes(group: RobotsGroup): string[] {
  return [...new Set(group.allows.filter((path) => path.length > 0))];
}

function selectGroupsForBot(groups: RobotsGroup[], bot: string): RobotsGroup[] {
  const normalized = bot.toLowerCase();
  const exactGroups = groups.filter((group) => group.agents.includes(normalized));

  if (exactGroups.length > 0) {
    return exactGroups;
  }

  return groups.filter((group) => group.agents.includes("*"));
}

function mergeGroups(groups: RobotsGroup[]): RobotsGroup {
  return {
    agents: [...new Set(groups.flatMap((group) => group.agents))],
    disallows: groups.flatMap((group) => group.disallows),
    allows: groups.flatMap((group) => group.allows),
  };
}

interface BlockedBotsStatus {
  bots: string[];
  fullyBlockedBots: string[];
  partiallyAllowedBots: string[];
  allowedPrefixes: string[];
}

function blockedBots(robotsText: string, bots: readonly string[]): BlockedBotsStatus {
  const groups = parseRobots(robotsText);
  const blocked: string[] = [];
  const fullyBlocked: string[] = [];
  const partiallyAllowed: string[] = [];
  const allowed: string[] = [];

  for (const bot of bots) {
    const selectedGroups = selectGroupsForBot(groups, bot);

    if (selectedGroups.length === 0) {
      continue;
    }

    const mergedGroup = mergeGroups(selectedGroups);
    if (!isPathBlocked(mergedGroup, "/")) {
      continue;
    }

    blocked.push(bot);
    const botAllowedPrefixes = allowedPrefixes(mergedGroup);
    if (botAllowedPrefixes.length > 0) {
      partiallyAllowed.push(bot);
      allowed.push(...botAllowedPrefixes);
    } else {
      fullyBlocked.push(bot);
    }
  }

  return {
    bots: blocked,
    fullyBlockedBots: fullyBlocked,
    partiallyAllowedBots: partiallyAllowed,
    allowedPrefixes: [...new Set(allowed)],
  };
}

function formatAllowedPrefixes(prefixes: string[]): string {
  return prefixes.slice(0, 3).join(", ");
}

function hasPartialAllowance(status: BlockedBotsStatus): boolean {
  return status.allowedPrefixes.length > 0;
}

function allBlockedBotsHavePartialAllowance(status: BlockedBotsStatus): boolean {
  return status.bots.length > 0 && status.fullyBlockedBots.length === 0 && hasPartialAllowance(status);
}

function searchCrawlersCurrent(status: BlockedBotsStatus): string {
  if (status.fullyBlockedBots.length > 0 && status.partiallyAllowedBots.length > 0) {
    return `robots.txt 全面封鎖 AI 搜尋與引用 bot：${status.fullyBlockedBots.join(", ")}；部分路徑開放（Allow: ${formatAllowedPrefixes(status.allowedPrefixes)}）：${status.partiallyAllowedBots.join(", ")}。`;
  }

  if (status.partiallyAllowedBots.length > 0) {
    return `robots.txt 封鎖 AI 搜尋與引用 bot，但部分路徑開放（Allow: ${formatAllowedPrefixes(status.allowedPrefixes)}）：${status.bots.join(", ")}。`;
  }

  return `robots.txt 全面封鎖 AI 搜尋與引用 bot：${status.bots.join(", ")}。`;
}

function trainingBotsCurrent(status: BlockedBotsStatus): string {
  if (status.fullyBlockedBots.length > 0 && status.partiallyAllowedBots.length > 0) {
    return `robots.txt 全面封鎖 AI 訓練 bot：${status.fullyBlockedBots.join(", ")}；部分路徑開放（Allow: ${formatAllowedPrefixes(status.allowedPrefixes)}）：${status.partiallyAllowedBots.join(", ")}。`;
  }

  if (status.partiallyAllowedBots.length > 0) {
    return `robots.txt 封鎖 AI 訓練 bot，但部分路徑開放（Allow: ${formatAllowedPrefixes(status.allowedPrefixes)}）：${status.bots.join(", ")}。`;
  }

  return `robots.txt 全面封鎖 AI 訓練 bot：${status.bots.join(", ")}。`;
}

function searchCrawlersSuggested(status: BlockedBotsStatus): string {
  if (allBlockedBotsHavePartialAllowance(status)) {
    return "若希望 AI 搜尋或引用能涵蓋更多內容，請確認 robots.txt 的 Allow 範圍是否足夠，並避免只開放少數路徑。";
  }

  return "若希望內容被 AI 搜尋或引用，請改用更精準的 robots.txt 規則，不要對這些 bot 設定 Disallow: /。";
}

function trainingBotsSuggested(status: BlockedBotsStatus): string {
  if (allBlockedBotsHavePartialAllowance(status)) {
    return "這可能是站方政策選擇；若希望 AI 訓練 bot 能理解更多內容，可評估是否放寬 robots.txt 或擴大 Allow 路徑。";
  }

  return "這可能是站方政策選擇；若希望提升 AI 模型理解與品牌覆蓋，可評估是否放寬訓練 bot 規則。";
}

export const aiCrawlersBlockedRule: Rule = {
  id: "geo.ai-crawlers.blocked",
  category: "geo",
  defaultSeverity: "critical",
  async run(ctx) {
    const robotsText = await fetchRobots(ctx);
    if (!robotsText) {
      return [];
    }

    const blocked = blockedBots(robotsText, SEARCH_CITATION_BOTS);
    if (blocked.bots.length === 0) {
      return [];
    }

    const partialAllowance = allBlockedBotsHavePartialAllowance(blocked);

    return [
      {
        ruleId: "geo.ai-crawlers.blocked",
        severity: partialAllowance ? "warning" : "critical",
        riskLevel: partialAllowance ? "medium" : "high",
        page: ctx.pageUrl,
        current: searchCrawlersCurrent(blocked),
        suggested: searchCrawlersSuggested(blocked),
        source: "html-scan",
        estimatedImpact: partialAllowance ? "medium" : "high",
      },
    ];
  },
};

export const aiTrainingBotsBlockedRule: Rule = {
  id: "geo.ai-training-bots.blocked",
  category: "geo",
  defaultSeverity: "info",
  async run(ctx) {
    const robotsText = await fetchRobots(ctx);
    if (!robotsText) {
      return [];
    }

    const blocked = blockedBots(robotsText, TRAINING_BOTS);
    if (blocked.bots.length === 0) {
      return [];
    }

    return [
      {
        ruleId: "geo.ai-training-bots.blocked",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: trainingBotsCurrent(blocked),
        suggested: trainingBotsSuggested(blocked),
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
