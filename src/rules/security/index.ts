import { securityHeadersRule } from "./headers.js";

export const securityRules = [securityHeadersRule] as const;
