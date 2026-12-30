import type { Rule } from "../types.js";
import { noindexRule } from "./noindex.js";
import { robotsDisallowRule } from "./robots-disallow.js";

export const httpStatusRules: Rule[] = [
  noindexRule,
  robotsDisallowRule,
];
