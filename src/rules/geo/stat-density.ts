import type { Rule, RuleContext } from "../types.js";

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const NUMERIC_SIGNAL_RE = /\b\d+(?:\.\d+)?%?\b/g;
const LONG_BODY_WORD_THRESHOLD = 400;
const MIN_NUMERIC_SIGNALS_PER_100_WORDS = 1;

function visibleWordCount(text: string): number {
  const cjk = text.match(CJK_RE)?.length ?? 0;
  const words = text
    .replace(CJK_RE, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return cjk + words;
}

function numericSignalCount(text: string): number {
  return text.match(NUMERIC_SIGNAL_RE)?.length ?? 0;
}

export function numericSignalsPer100Words(text: string): {
  words: number;
  signals: number;
  density: number;
} {
  const words = visibleWordCount(text);
  const signals = numericSignalCount(text);
  return {
    words,
    signals,
    density: words === 0 ? 0 : (signals / words) * 100,
  };
}

function mainText(ctx: RuleContext): string {
  const root = ctx.$("main").first();
  const container = root.length > 0 ? root : ctx.$("body").first();
  return container.text();
}

export const statDensityRule: Rule = {
  id: "geo.stat-density.low",
  category: "geo",
  defaultSeverity: "info",
  run(ctx) {
    const stats = numericSignalsPer100Words(mainText(ctx));
    if (
      stats.words <= LONG_BODY_WORD_THRESHOLD ||
      stats.density >= MIN_NUMERIC_SIGNALS_PER_100_WORDS
    ) {
      return [];
    }

    return [
      {
        ruleId: "geo.stat-density.low",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: `數字訊號密度低於每 100 字 1 個，目前約 ${stats.density.toFixed(1)} 個/100字。`,
        suggested: "補上年份、百分比、樣本數、成效數據或比較數字，降低空泛敘述並提升 AI 引用可信度。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
