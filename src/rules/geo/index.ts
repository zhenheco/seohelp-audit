import type { Rule } from "../types.js";
import { aiCrawlersBlockedRule, aiTrainingBotsBlockedRule } from "./robots.js";
import { llmsTxtRule } from "./llms-txt.js";
import { okfRule } from "./okf.js";
import { entitySchemaRule, sameAsLowQualityRule } from "./entity-schema.js";
import { statDensityRule } from "./stat-density.js";
import { factFluffRule } from "./fact-fluff.js";
import { freshnessRule } from "./freshness.js";
import { semanticHtmlRule } from "./semantic-html.js";

export const geoRules: Rule[] = [
  aiCrawlersBlockedRule,
  aiTrainingBotsBlockedRule,
  llmsTxtRule,
  okfRule,
  entitySchemaRule,
  sameAsLowQualityRule,
  statDensityRule,
  factFluffRule,
  freshnessRule,
  semanticHtmlRule,
];
