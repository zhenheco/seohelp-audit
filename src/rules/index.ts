import type { Rule } from "./types.js";
import { altMissingRule } from "./html-scan/alt-missing.js";
import { canonicalRule } from "./html-scan/canonical.js";
import { contentMissingTopicRule } from "./html-scan/content-missing-topic.js";
import { h1DuplicateRule } from "./html-scan/h1-duplicate.js";
import { h1MissingRule } from "./html-scan/h1-missing.js";
import { headingHierarchyRule } from "./html-scan/h-hierarchy.js";
import { imageRules } from "./images/index.js";
import { metaDescriptionRule } from "./html-scan/meta-description.js";
import { ogImageRule } from "./html-scan/og-image.js";
import { ogTitleRule } from "./html-scan/og-title.js";
import { hreflangRules } from "./hreflang/index.js";
import { readabilityRules } from "./readability/index.js";
import { sitemapConsistencyRule } from "./html-scan/sitemap-consistency.js";
import { structuredDataPresenceRule } from "./html-scan/structured-data-presence.js";
import { securityRules } from "./security/index.js";
import { schemaRules } from "./schema/index.js";
import { aeoRules } from "./aeo/index.js";
import { geoRules } from "./geo/index.js";
import { httpStatusRules } from "./http-status/index.js";
import { internalLinkRules } from "./internal-links/index.js";

export const htmlScanRules: Rule[] = [
  metaDescriptionRule,
  ogImageRule,
  ogTitleRule,
  canonicalRule,
  h1MissingRule,
  h1DuplicateRule,
  headingHierarchyRule,
  altMissingRule,
  structuredDataPresenceRule,
  sitemapConsistencyRule,
  contentMissingTopicRule,
];

export const ALL_RULES: Rule[] = [
  ...htmlScanRules,
  ...readabilityRules,
  ...securityRules,
  ...internalLinkRules,
  ...schemaRules,
  ...imageRules,
  ...hreflangRules,
  ...aeoRules,
  ...geoRules,
  ...httpStatusRules,
];

export { runRules } from "./run.js";
export { aeoRules } from "./aeo/index.js";
export { geoRules } from "./geo/index.js";
