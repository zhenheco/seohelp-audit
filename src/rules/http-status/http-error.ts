import type { Rule } from "../types.js";

function createHttpErrorRule(
  id: "http.4xx" | "http.5xx",
  minStatus: number,
  maxStatus: number,
  suggested: string,
): Rule {
  return {
    id,
    category: "technical",
    defaultSeverity: "critical",
    run(ctx) {
      const status = ctx.response?.status;
      if (status === undefined || status < minStatus || status > maxStatus) {
        return [];
      }

      return [
        {
          ruleId: id,
          severity: "critical",
          riskLevel: "high",
          page: ctx.pageUrl,
          current: `HTTP ${status}`,
          suggested,
          source: "html-scan",
          estimatedImpact: "high",
        },
      ];
    },
  };
}

export const http4xxRule = createHttpErrorRule(
  "http.4xx",
  400,
  499,
  "修正頁面 URL、內部連結或回復有效內容，避免可索引頁面回傳 4xx。",
);

export const http5xxRule = createHttpErrorRule(
  "http.5xx",
  500,
  599,
  "排除伺服器錯誤，讓搜尋引擎取得穩定的 2xx HTML 回應。",
);

export const httpErrorRules: Rule[] = [http4xxRule, http5xxRule];
