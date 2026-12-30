import type { Rule } from "../types.js";
import { httpErrorRules } from "./http-error.js";
import { noindexRule } from "./noindex.js";
import { robotsDisallowRule } from "./robots-disallow.js";

export const httpStatusRules: Rule[] = [
  ...httpErrorRules,
  noindexRule,
  robotsDisallowRule,
];
