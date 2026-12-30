import type { Rule } from "../types.js";
import { answerBlockRule } from "./answer-block.js";
import { questionHeadingsRule } from "./question-headings.js";
import { listStructureRule } from "./list-structure.js";
import { faqSchemaRule } from "./faq-schema.js";
import { semanticChunksRule } from "./semantic-chunks.js";

export const aeoRules: Rule[] = [
  answerBlockRule,
  questionHeadingsRule,
  listStructureRule,
  faqSchemaRule,
  semanticChunksRule,
];
