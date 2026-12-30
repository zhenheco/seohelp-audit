import { cleanText } from "./clean-text.js";
import { rankFindings, type Finding } from "./findings.js";
import type { WordingLang } from "./rule-titles.js";
import { wording, type Wording } from "./rule-wording.js";
import type { ScoreCategory } from "./rules/score-category.js";
import type { AuditReport, AuditSeverity } from "./types.js";

const TOP_COUNT = 3;

/** Named for what the rules check: "accessibility" is only alt text, and so on. */
const CATEGORIES: Array<{ key: string; category: ScoreCategory; name: Wording }> = [
  {
    key: "pageBasics",
    category: "technical",
    name: wording("網頁基本設定（標題層級、收錄、站內連結、資料標記）", "Page basics (headings, indexing, internal links, structured data)"),
  },
  {
    key: "contentAndSharing",
    category: "content",
    name: wording("文字內容和分享設定", "Text content and sharing settings"),
  },
  { key: "imageAltText", category: "accessibility", name: wording("圖片替代文字", "Image alt text") },
  {
    key: "security",
    category: "security",
    name: wording("安全設定和不安全的 http 網址", "Security settings and insecure http addresses"),
  },
  {
    key: "answerFormat",
    category: "aeo",
    name: wording("方便引用的寫法（開頭回答、問句標題、分段）", "Easy to quote (opening answer, question headings, sections)"),
  },
  {
    key: "imageSettings",
    category: "ux",
    name: wording("圖片設定（格式、尺寸、延遲載入）", "Image settings (format, size, lazy loading)"),
  },
  {
    key: "languageVersions",
    category: "authority",
    name: wording("多語言設定（hreflang）", "Language version settings (hreflang)"),
  },
  {
    key: "aiInfo",
    category: "geo",
    name: wording("給 AI 服務看的資訊", "Information for AI services"),
  },
];

const SEVERITY_NAMES: Array<[AuditSeverity, Wording]> = [
  ["critical", wording("嚴重", "Serious")],
  ["warning", wording("建議修正", "Worth fixing")],
  ["info", wording("可以更好", "Could be better")],
];

const TEXT = {
  "zh-TW": {
    title: "SEOHelp 網頁檢查報告",
    address: "網址：",
    finalAddress: "轉址後實際檢查的網址：",
    top: (count: number) => `最該先修的 ${count} 件事`,
    none: "這次檢查的項目裡，沒有發現需要修的地方。",
    places: (count: number) => `，共 ${count} 處`,
    more: (count: number) => `另外還有 ${count} 處`,
    found: "發現的情況：",
    why: "為什麼重要：",
    fix: "怎麼修：",
    score: (score: number) => `整體分數：${score} / 100`,
    cap: "這個工具不測量載入速度，所以整體分數最高 89 分。",
    categories: "各項分數（滿分 100）",
    category: (name: string, score: number) => `${name}：${score}`,
    notUsed: "頁面沒有圖片或多語言版本時，那幾項會顯示 100，表示沒有發現問題。",
    rest: "其他發現",
    severity: (name: string, count: number) => `${name}（${count} 項）`,
    link: "更多 SEO 說明與工具：https://seohelp.zhenheai.com",
  },
  en: {
    title: "SEOHelp page report",
    address: "Address: ",
    finalAddress: "Address checked after redirects: ",
    top: (count: number) => (count === 1 ? "Fix this first" : `Fix these ${count} things first`),
    none: "Nothing to fix was found in the checks this tool runs.",
    places: (count: number) => `, ${count} places`,
    more: (count: number) => `and ${count} more`,
    found: "What was found: ",
    why: "Why it matters: ",
    fix: "How to fix it: ",
    score: (score: number) => `Overall score: ${score} / 100`,
    cap: "This tool does not measure loading speed, so the overall score is at most 89.",
    categories: "Scores by area (out of 100)",
    category: (name: string, score: number) => `${name}: ${score}`,
    notUsed: "On a page without images or language versions, those areas show 100, meaning no problem was found.",
    rest: "Other findings",
    severity: (name: string, count: number) => `${name} (${count})`,
    link: "More SEO help and tools: https://seohelp.zhenheai.com",
  },
};

/** One value stays on the label's line; several become a list below it. */
function labelled(label: string, values: string[]): string[] {
  return values.length === 1
    ? [`   ${label}${values[0]}`]
    : [`   ${label.trimEnd()}`, ...values.map((value) => `   - ${value}`)];
}

function findingLines(
  marker: string,
  finding: Finding,
  lang: WordingLang,
  withReason: boolean,
): string[] {
  const text = TEXT[lang];
  const { count, examples } = finding;
  // With fewer examples than the limit, the other places say the same thing.
  const hidden = examples.length > 1 ? count - examples.length : 0;
  return [
    `${marker} ${finding.title}${count > 1 ? text.places(count) : ""}`,
    ...labelled(text.found, hidden > 0 ? [...examples, text.more(hidden)] : examples),
    ...(withReason ? labelled(text.why, [finding.explanation]) : []),
    ...labelled(text.fix, finding.howToFix.split("\n")),
    "",
  ];
}

export function textReport(report: AuditReport, lang: WordingLang): string {
  const text = TEXT[lang];
  const findings = rankFindings(report.issues, lang);
  const top = findings.slice(0, TOP_COUNT);
  const rest = findings.slice(TOP_COUNT);

  const lines = [text.title, `${text.address}${cleanText(report.url)}`];
  if (report.finalUrl !== report.url) {
    lines.push(`${text.finalAddress}${cleanText(report.finalUrl)}`);
  }
  lines.push("", top.length > 0 ? `== ${text.top(top.length)} ==` : text.none, "");
  top.forEach((finding, index) => lines.push(...findingLines(`${index + 1}.`, finding, lang, true)));

  lines.push(`== ${text.score(report.healthScore)} ==`, text.cap, "", text.categories);
  for (const { category, name } of CATEGORIES) {
    lines.push(`- ${text.category(name[lang], report.healthScoreMultiDim[category])}`);
  }
  lines.push(text.notUsed, "");

  if (rest.length > 0) {
    lines.push(`== ${text.rest} ==`, "");
  }
  for (const [severity, name] of SEVERITY_NAMES) {
    const group = rest.filter((finding) => finding.severity === severity);
    if (group.length === 0) continue;
    lines.push(text.severity(name[lang], group.length), "");
    for (const finding of group) lines.push(...findingLines("* ", finding, lang, false));
  }

  lines.push(text.link);
  return `${lines.join("\n")}\n`;
}

/** The documented --json shape; see README.md before changing it. */
export function jsonReport(report: AuditReport, lang: WordingLang): string {
  const issues = rankFindings(report.issues, lang);
  return `${JSON.stringify(
    {
      topFixes: issues.slice(0, TOP_COUNT),
      url: report.url,
      finalUrl: report.finalUrl,
      checkedAt: report.scannedAt,
      score: report.healthScore,
      scores: Object.fromEntries(
        CATEGORIES.map(({ key, category }) => [key, report.healthScoreMultiDim[category]]),
      ),
      issues,
    },
    null,
    2,
  )}\n`;
}
