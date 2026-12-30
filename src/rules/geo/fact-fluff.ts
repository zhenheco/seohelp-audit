import type { Rule, RuleContext } from "../types.js";
import { numericSignalsPer100Words } from "./stat-density.js";

const MARKETING_TERMS = [
  "顛覆",
  "革命性",
  "業界領先",
  "極致",
  "最強",
  "神器",
  "revolutionary",
  "game-changing",
  "world-class",
  "cutting-edge",
  "best-in-class",
  "groundbreaking",
] as const;

function mainText(ctx: RuleContext): string {
  const root = ctx.$("main").first();
  const container = root.length > 0 ? root : ctx.$("body").first();
  return container.text();
}

function marketingTermCount(text: string): number {
  const lower = text.toLowerCase();
  return MARKETING_TERMS.reduce((count, term) => {
    const matches = lower.match(new RegExp(term.toLowerCase(), "g"));
    return count + (matches?.length ?? 0);
  }, 0);
}

export const factFluffRule: Rule = {
  id: "geo.fact-fluff.high",
  category: "geo",
  defaultSeverity: "info",
  run(ctx) {
    const text = mainText(ctx);
    const termCount = marketingTermCount(text);
    const stats = numericSignalsPer100Words(text);

    if (termCount < 3 || stats.density >= 1) {
      return [];
    }

    return [
      {
        ruleId: "geo.fact-fluff.high",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: `行銷形容詞出現 ${termCount} 次，但數字訊號密度只有 ${stats.density.toFixed(1)} 個/100字。`,
        suggested: "把「革命性」、「業界領先」這類描述改成可驗證事實、數據、案例或時間脈絡，讓內容更接近百科語氣。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
