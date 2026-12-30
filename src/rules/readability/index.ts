import type { Rule } from "../types.js";
import { cjkReadabilityRule } from "./cjk.js";
import { fleschReadabilityRule } from "./flesch.js";
import { thinContentRule } from "./thin-content.js";

export const readabilityRules: Rule[] = [
  fleschReadabilityRule,
  cjkReadabilityRule,
  thinContentRule,
];
