import type { Rule } from "../types.js";
import { brokenLinkRateRule } from "./broken-rate.js";

export const internalLinkRules: Rule[] = [brokenLinkRateRule];
