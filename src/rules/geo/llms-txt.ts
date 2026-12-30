import type { Rule } from "../types.js";
import { fetchWithTimeout } from "../../fetch-limits.js";

function llmsTxtUrl(pageUrl: string): string | null {
  try {
    return new URL("/llms.txt", pageUrl).href;
  } catch {
    return null;
  }
}

export const llmsTxtRule: Rule = {
  id: "geo.llms-txt.missing",
  category: "geo",
  defaultSeverity: "info",
  async run(ctx) {
    if (!ctx.fetch) {
      return [];
    }

    const url = llmsTxtUrl(ctx.pageUrl);
    if (!url) {
      return [];
    }

    let response: Response;
    try {
      response = await fetchWithTimeout(ctx.fetch, url);
    } catch {
      return [];
    }

    if (response.ok) {
      return [];
    }

    return [
      {
        ruleId: "geo.llms-txt.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: `找不到可成功讀取的 llms.txt，目前 ${url} 回傳 HTTP ${response.status}。`,
        suggested: "在網站根目錄提供 llms.txt，整理重要頁面、品牌實體與引用政策，方便 AI 系統理解內容。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
