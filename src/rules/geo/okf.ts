import type { Rule } from "../types.js";
import { fetchWithTimeout } from "../../fetch-limits.js";

function okfUrl(pageUrl: string): string | null {
  try {
    return new URL("/okf/index.md", pageUrl).href;
  } catch {
    return null;
  }
}

export const okfRule: Rule = {
  id: "geo.okf.missing",
  category: "geo",
  defaultSeverity: "info",
  async run(ctx) {
    if (!ctx.fetch) {
      return [];
    }

    const url = okfUrl(ctx.pageUrl);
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
        ruleId: "geo.okf.missing",
        severity: "info",
        riskLevel: "low",
        page: ctx.pageUrl,
        current: `找不到可成功讀取的 OKF 知識包，目前 ${url} 回傳 HTTP ${response.status}。`,
        suggested:
          "在 /okf/index.md 提供 OKF 知識包，並在 llms.txt 加一行指向它；這是前瞻性 AI-readiness 提示，非排名因子。",
        source: "html-scan",
        estimatedImpact: "low",
      },
    ];
  },
};
