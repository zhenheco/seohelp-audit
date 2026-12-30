import type { AuditIssue } from "./types.js";
import { ruleTitle, type WordingLang } from "./rule-titles.js";
import {
  OTHER_WORDING,
  RULE_WORDING,
  wording,
  type RuleWording,
  type Wording,
} from "./rule-wording.js";

export interface IssueText {
  title: string;
  explanation: string;
  current: string;
  suggested: string;
}

/** Returns undefined when the raw text is not one the rule is known to write. */
type Translate = (raw: string, issue: AuditIssue) => Wording | undefined;

const NUM = String.raw`(-?[\d.]+(?:e[+-]?\d+)?)`;

function pattern(
  source: string,
  build: (...groups: string[]) => Wording,
): Translate {
  const regex = new RegExp(`^${source}$`, "s");
  return (raw) => {
    const match = regex.exec(raw);
    return match ? build(...match.slice(1)) : undefined;
  };
}

function exact(raw: string, zh: string, en: string): Translate {
  return (value) => (value === raw ? wording(zh, en) : undefined);
}

function always(zh: string, en: string): Translate {
  return () => wording(zh, en);
}

function firstOf(...translators: Translate[]): Translate {
  return (raw, issue) => {
    for (const translate of translators) {
      const result = translate(raw, issue);
      if (result) return result;
    }
    return undefined;
  };
}

function plural(count: string, noun: string): string {
  return `${count} ${noun}${count === "1" ? "" : "s"}`;
}

/** Adds which image is meant; the rules only keep it in the selector. */
function withImage(translate: Translate): Translate {
  return (raw, issue) => {
    const text = translate(raw, issue);
    const src = issue.selector
      ?.match(/^img\[src="(.+)"\]/s)?.[1]
      ?.replaceAll('\\"', '"');
    if (!text || !src || src.startsWith("data:")) return text;
    return wording(`${text["zh-TW"]}圖片：${src}`, `${text.en} Image: ${src}`);
  };
}

const AI_BOTS: Record<string, Wording> = {
  搜尋與引用: wording("AI 搜尋服務", "AI search crawlers"),
  訓練: wording("AI 訓練程式", "AI training crawlers"),
};

const blockedBots = firstOf(
  pattern(
    "robots\\.txt 全面封鎖 AI (搜尋與引用|訓練) bot：(.+?)；部分路徑開放（Allow: (.+?)）：(.+)。",
    (kind, full, paths, partial) =>
      wording(
        `robots.txt 完全擋住這些 ${AI_BOTS[kind!]!["zh-TW"]}：${full}；只開放部分路徑（${paths}）給：${partial}`,
        `robots.txt fully blocks these ${AI_BOTS[kind!]!.en}: ${full}. It opens only some paths (${paths}) to: ${partial}`,
      ),
  ),
  pattern(
    "robots\\.txt 封鎖 AI (搜尋與引用|訓練) bot，但部分路徑開放（Allow: (.+?)）：(.+)。",
    (kind, paths, bots) =>
      wording(
        `robots.txt 只開放部分路徑（${paths}）給這些 ${AI_BOTS[kind!]!["zh-TW"]}：${bots}`,
        `robots.txt opens only some paths (${paths}) to these ${AI_BOTS[kind!]!.en}: ${bots}`,
      ),
  ),
  pattern("robots\\.txt 全面封鎖 AI (搜尋與引用|訓練) bot：(.+)。", (kind, bots) =>
    wording(
      `robots.txt 完全擋住這些 ${AI_BOTS[kind!]!["zh-TW"]}：${bots}`,
      `robots.txt fully blocks these ${AI_BOTS[kind!]!.en}: ${bots}`,
    ),
  ),
);

const SCHEMA_NAMES: Record<string, Wording> = {
  Article: wording("文章", "article"),
  BlogPosting: wording("部落格文章", "blog post"),
  Organization: wording("公司或組織", "organization"),
  Product: wording("商品", "product"),
  FAQPage: wording("常見問題", "FAQ"),
  HowTo: wording("教學步驟", "how-to"),
  BreadcrumbList: wording("頁面路徑", "breadcrumb trail"),
  headline: wording("標題", "headline"),
  name: wording("名稱", "name"),
  mainEntity: wording("問答內容", "questions and answers"),
  step: wording("步驟", "steps"),
  itemListElement: wording("路徑項目", "trail items"),
};

function schemaName(code: string, lang: WordingLang): string {
  const name = Object.hasOwn(SCHEMA_NAMES, code) && SCHEMA_NAMES[code]![lang];
  if (!name) return code;
  return lang === "en" ? `${name} (${code})` : `${name}（${code}）`;
}

function headerMissing(name: string): Translate {
  return exact(
    `${name} missing`,
    `網站沒有送出這項安全設定（${name}）。`,
    `Your site does not send this security setting (${name}).`,
  );
}

const missingFile = (name: string, zhName: string, enName: string) =>
  pattern(
    `找不到可成功讀取的 ${name}，目前 (.+) 回傳 HTTP (\\d+)。`,
    (url, status) =>
      wording(
        `找不到${zhName}：${url}（錯誤代碼 ${status}）`,
        `${enName} was not found: ${url} (error code ${status})`,
      ),
  );

const invalidJson: Translate = (_raw, issue) =>
  RULE_WORDING["schema.invalid"]!.replaces!.includes(issue.suggested ?? "")
    ? wording(
        "資料標記的寫法有誤，電腦無法讀取。",
        "The labels contain a typing error, so computers cannot read them.",
      )
    : undefined;

/** `current` values that need translating; anything else is shown as it is. */
const CURRENT: Record<string, Translate> = {
  "heading.hierarchy.skip": pattern("(\\d)->(\\d): (.*)", (from, to, text) =>
    wording(
      `標題從第 ${from} 層（H${from}）直接跳到第 ${to} 層（H${to}）${text ? `：「${text}」` : "。"}`,
      `The headings jump from level ${from} (H${from}) straight to level ${to} (H${to})${text ? `: “${text}”` : "."}`,
    ),
  ),
  "h1.duplicate": (raw) =>
    raw.replaceAll("|", "").trim()
      ? wording(`目前的主標題：${raw.replaceAll("|", "｜")}`, `Current main headings: ${raw.replaceAll("|", " | ")}`)
      : wording("這些主標題都沒有文字。", "None of these main headings has any text."),
  "readability.too-hard": pattern(`estimated_grade=${NUM}`, (grade) =>
    wording(
      `估計要有約 ${grade} 年級（美國學制）的英文程度才容易讀懂。`,
      `Estimated reading level: US school grade ${grade}.`,
    ),
  ),
  "readability.cjk.long-paragraph": pattern("cjk_chars=(\\d+)", (count) =>
    wording(`這一段約有 ${count} 個中文字。`, `This paragraph has about ${count} Chinese characters.`),
  ),
  "readability.cjk.no-connector": exact(
    "connectors=0",
    "這一段沒有「因此」、「另外」這類連接詞。",
    "This paragraph has no linking words such as “therefore” or “also”.",
  ),
  "content.thin": pattern("content_units=(\\d+)", (count) =>
    wording(`主要內容只有約 ${count} 個字。`, `The main content is only about ${plural(count!, "word")} long.`),
  ),
  "security.missing-csp": headerMissing("Content-Security-Policy"),
  "security.missing-hsts": headerMissing("Strict-Transport-Security"),
  "security.missing-x-frame-options": headerMissing("X-Frame-Options"),
  "security.missing-referrer-policy": headerMissing("Referrer-Policy"),
  "http.4xx": firstOf(
    exact("HTTP 404", "網站回應錯誤代碼 404（找不到頁面）。", "The site answered with error code 404 (page not found)."),
    pattern("HTTP (\\d+)", (code) =>
      wording(`網站回應錯誤代碼 ${code}。`, `The site answered with error code ${code}.`),
    ),
  ),
  "http.5xx": pattern("HTTP (\\d+)", (code) =>
    wording(`網站主機回應錯誤代碼 ${code}。`, `The server answered with error code ${code}.`),
  ),
  "indexability.noindex": (raw) =>
    wording(
      `目前設定為「${raw}」，部分或全部搜尋引擎不會收錄這一頁。`,
      `The current setting is “${raw}”, so some or all search engines will not list this page.`,
    ),
  "indexability.robots-disallow": exact(
    "User-agent: * blocks /",
    "robots.txt 的預設規則（User-agent: *）不讓搜尋引擎讀取首頁和一般頁面。",
    "The default rule in robots.txt (User-agent: *) keeps search engines out of the home page and general pages.",
  ),
  "links.broken-rate": pattern(
    "broken=(\\d+) total=(\\d+) rate=(\\d+)%",
    (broken, total, rate) =>
      wording(
        `檢查了 ${total} 個站內連結，有 ${broken} 個沒有正常打開（${rate}%）。`,
        `${broken} of the ${total} internal links checked did not open properly (${rate}%).`,
      ),
  ),
  "schema.invalid": firstOf(
    exact(
      "JSON-LD root is not an object or array of objects",
      "資料標記的最外層格式不正確。",
      "The outermost part of the labels has the wrong format.",
    ),
    exact(
      "JSON-LD node is missing @type",
      "資料標記沒有寫明是哪一種內容（@type）。",
      "The labels do not say what kind of content this is (@type).",
    ),
    exact(
      "JSON-LD @type must be a string or array of strings",
      "資料標記的內容種類（@type）寫法不正確。",
      "The content type in the labels (@type) is written incorrectly.",
    ),
    invalidJson,
  ),
  "schema.missing-required-prop": pattern("(\\w+)\\.(\\w+)", (type, prop) =>
    wording(
      `${schemaName(type!, "zh-TW")}的資料標記少了「${schemaName(prop!, "zh-TW")}」。`,
      `The ${schemaName(type!, "en")} labels are missing: ${schemaName(prop!, "en")}.`,
    ),
  ),
  "image.no-lazy": withImage((raw) =>
    wording(`目前的載入設定是「${raw}」。`, `The current loading setting is “${raw}”.`),
  ),
  "image.no-dimensions": withImage(
    exact("missing width or height", "沒有標示寬度或高度。", "The width or height is not set."),
  ),
  "hreflang.mismatch": firstOf(
    exact("empty href", "有一個語言版本沒有填網址。", "One language version has no address."),
    exact(
      "empty hreflang",
      "有一個連結沒有填語言代碼。它可能是某個語言版本，也可能只是 RSS 訂閱連結。",
      "One link has no language code. It may be a language version, or just an RSS feed link.",
    ),
    exact("invalid hreflang href", "有一個語言版本的網址格式不正確。", "One language version has an invalid address."),
    exact(
      "missing self-referencing hreflang",
      "語言版本清單裡沒有包含這一頁自己。",
      "The list of language versions does not include this page itself.",
    ),
  ),
  "hreflang.missing-x-default": (raw) =>
    wording(
      `目前設定的語言：${raw.replaceAll(",", ", ")}，沒有預設版本。`,
      `Languages set: ${raw.replaceAll(",", ", ")}. There is no default version.`,
    ),
  "aeo.answer-block.missing": exact(
    "前段缺少 30-80 字直接答案，或 40-120 個中文字的摘要段落。",
    "頁面開頭找不到長度適中的回答段落（中文 40 到 120 字，英文 30 到 80 字）。",
    "The opening has no paragraph of a suitable length for an answer (30-80 English words, or 40-120 Chinese characters).",
  ),
  "aeo.question-headings.missing": exact(
    "H2/H3 缺少問句型標題，答案引擎較難判斷頁面回答的具體問題。",
    "目前的小標題（H2、H3）都不是問句。",
    "None of the current subheadings (H2, H3) is a question.",
  ),
  "aeo.list-structure.missing": pattern(
    "正文超過 800 字但沒有清單或表格結構，目前約 (\\d+) 字。",
    (count) =>
      wording(
        `內容約 ${count} 字，但沒有任何清單或表格。`,
        `The content is about ${count} words long but has no list or table.`,
      ),
  ),
  "aeo.faq-schema.missing": exact(
    "缺少 FAQPage、QAPage 或 HowTo 結構化資料。",
    "沒有找到問答或教學的資料標記（FAQPage、QAPage 或 HowTo）。",
    "No question or how-to labels were found (FAQPage, QAPage or HowTo).",
  ),
  "aeo.semantic-chunks.poor": firstOf(
    pattern("全文超過 600 字但 H2 不足，目前約 (\\d+) 字、0 個 H2。", (words) =>
      wording(
        `內容約 ${words} 字，但沒有次標題（H2）。`,
        `The content is about ${words} words long but has no subheadings (H2).`,
      ),
    ),
    pattern("全文超過 600 字但 H2 不足，目前約 (\\d+) 字、(\\d+) 個 H2。", (words, count) =>
      wording(
        `內容約 ${words} 字，卻只有 ${count} 個次標題（H2）。`,
        `The content is about ${words} words long but has only ${plural(count!, "subheading")} (H2).`,
      ),
    ),
    pattern("H2 區塊平均超過 300 字，目前平均約 (\\d+) 字。", (words) =>
      wording(
        `每個小節平均約 ${words} 字，超過 300 字。`,
        `Each section averages about ${words} words, which is over 300.`,
      ),
    ),
  ),
  "geo.ai-crawlers.blocked": blockedBots,
  "geo.ai-training-bots.blocked": blockedBots,
  "geo.llms-txt.missing": missingFile("llms\\.txt", "網站摘要檔", "The site summary file"),
  "geo.okf.missing": missingFile("OKF 知識包", "知識包", "The knowledge pack"),
  "geo.entity-schema.missing": exact(
    "缺少帶 sameAs 陣列的 Organization 或 Person 實體 schema。",
    "沒有找到附上相關網址（sameAs）的公司或個人資料標記（Organization 或 Person）。",
    "No company or person labels (Organization or Person) with related addresses (sameAs) were found.",
  ),
  "geo.sameas-low-quality": exact(
    "sameAs 未連到權威網域，目前缺少 Wikipedia、Wikidata、LinkedIn、GitHub、Crunchbase 或 .gov 來源。",
    "相關網址裡沒有 Wikipedia、Wikidata、LinkedIn、GitHub、Crunchbase 或 .gov 網站。",
    "The related addresses include no Wikipedia, Wikidata, LinkedIn, GitHub, Crunchbase or .gov page.",
  ),
  "geo.stat-density.low": pattern(
    `數字訊號密度低於每 100 字 1 個，目前約 ${NUM} 個/100字。`,
    (density) =>
      wording(
        `平均每 100 字約有 ${density} 個數字，少於 1 個。`,
        `There are about ${density} figures per 100 words, which is fewer than 1.`,
      ),
  ),
  "geo.fact-fluff.high": pattern(
    `行銷形容詞出現 (\\d+) 次，但數字訊號密度只有 ${NUM} 個/100字。`,
    (count, density) =>
      wording(
        `誇飾的形容詞出現 ${count} 次，但平均每 100 字只有 ${density} 個數字。`,
        `Marketing adjectives appear ${count} times, but there are only ${density} figures per 100 words.`,
      ),
  ),
  "geo.freshness.missing": exact(
    "頁面缺少 JSON-LD datePublished/dateModified，也沒有 <time datetime>。",
    "沒有找到搜尋引擎能讀取的發布日或更新日。",
    "No publish or update date that search engines can read was found.",
  ),
  "geo.semantic-html.missing": exact(
    "頁面缺少 <main> 或 <article> 語意容器。",
    "頁面沒有標示主要內容（<main> 或 <article>）。",
    "The page does not mark its main content (<main> or <article>).",
  ),
};

/** What an empty `current` means for each rule that can produce one. */
const EMPTY: Record<string, Translate> = {
  "meta.description.tooShort": always("沒有設定說明文字。", "No description is set."),
  "og.image.missing": always("沒有設定分享預覽圖。", "No preview image is set."),
  "og.title.missing": always("沒有設定分享標題。", "No sharing title is set."),
  "canonical.missing": always("沒有設定正式網址。", "No official address is set."),
  "h1.missing": always("這一頁沒有主標題。", "This page has no main heading."),
  "h1.duplicate": always("這些主標題都沒有文字。", "None of these main headings has any text."),
  "heading.empty": always("這個標題裡沒有文字。", "This heading has no text."),
  "alt.missing": withImage(always("沒有設定替代文字。", "No alt text is set.")),
  "structured-data.missing": always("這一頁沒有資料標記。", "This page has no such labels."),
  "image.no-lazy": withImage(always("沒有設定延遲載入。", "Lazy loading is not set.")),
};
const EMPTY_DEFAULT = wording("沒有更多資料。", "No further details.");

/** Rules with several suggestions, or with values inside them. */
const SUGGESTED: Record<string, Translate> = {
  "heading.hierarchy.skip": pattern(
    "在 (H\\d) 前補上 (H\\d)，或將此標題調整成 (H\\d)。",
    (tag, missing, target) =>
      wording(
        `在這個標題（${tag}）前面補一個 ${missing} 標題，或把它改成 ${target}。`,
        `Add an ${missing} heading before this one (${tag}), or change it to ${target}.`,
      ),
  ),
  "content.missing-topic": (raw, issue) =>
    /^\/blog\/\S+$/.test(raw)
      ? wording(
          `寫一篇介紹「${issue.current}」的文章，網址可以用 ${raw}，再從這一頁連過去。`,
          `Write an article about “${issue.current}”, for example at ${raw}, and link to it from this page.`,
        )
      : undefined,
  "schema.invalid": firstOf(
    exact(
      "JSON-LD 根節點需為物件、物件陣列，或包含 @graph 的物件。",
      "請工程師或外掛廠商把資料標記（JSON-LD）的最外層改成物件、物件陣列，或包含 @graph 的物件。",
      "Ask your developer or plugin provider to make the outermost part of the labels (JSON-LD) an object, a list of objects, or an object containing @graph.",
    ),
    exact(
      "補上 JSON-LD 節點的 @type 欄位。",
      "在資料標記裡補上內容種類（@type），例如 Product（商品）或 Article（文章）。",
      "Add the content type (@type) to the labels, such as Product or Article.",
    ),
    exact(
      "將 JSON-LD @type 改為字串，或只包含字串的陣列。",
      "請工程師把內容種類（@type）改成文字，例如 \"Product\"，或只包含文字的清單。",
      "Ask your developer to make the content type (@type) plain text, such as \"Product\", or a list of plain text values.",
    ),
  ),
  "schema.missing-required-prop": pattern(
    "補上 (\\w+) schema 的 (\\w+) 欄位。",
    (type, prop) =>
      wording(
        `在${schemaName(type!, "zh-TW")}的資料標記裡補上「${schemaName(prop!, "zh-TW")}」，內容要和頁面上看到的一致。`,
        `Add this field to the ${schemaName(type!, "en")} labels, matching what the page shows: ${schemaName(prop!, "en")}.`,
      ),
  ),
  "hreflang.mismatch": firstOf(
    exact(
      "確保每個 hreflang link 都有 href。",
      "在多語言設定（hreflang）裡，為每個語言版本填上網址。",
      "In the language settings (hreflang), enter an address for every version.",
    ),
    exact(
      "確保每個 hreflang link 都有 hreflang。",
      "如果這是 RSS 訂閱連結，可以忽略這一項。如果是語言版本，請在多語言設定（hreflang）填上語言代碼，例如 zh-TW 或 en。",
      "If this is an RSS feed link, you can ignore this item. If it is a language version, enter its language code, such as zh-TW or en, in the language settings (hreflang).",
    ),
    exact(
      "確保每個 hreflang href 都是可解析 URL。",
      "檢查多語言設定（hreflang）裡的網址，改成可以打開的完整網址。",
      "Check the addresses in the language settings (hreflang) and use full addresses that open.",
    ),
    exact(
      "在 hreflang 集合中加入目前頁面的 self-reference。",
      "在多語言設定（hreflang）裡，把這一頁自己的語言和網址也加進去。",
      "In the language settings (hreflang), also add this page's own language and address.",
    ),
  ),
  "aeo.semantic-chunks.poor": firstOf(
    exact(
      "將長內容拆成多個 134-167 字左右的小節，並用 H2 標示每個語意區塊。",
      "把內容拆成幾個小節，每節約 134 到 167 字，並各自加上次標題（H2）。",
      "Split the content into sections of roughly 134-167 words, each with its own subheading (H2).",
    ),
    exact(
      "縮短相鄰 H2 之間的段落，讓每個小節聚焦一個可引用答案。",
      "縮短每個小節，或多加幾個次標題（H2），讓每一節只講一個重點。",
      "Shorten the sections or add more subheadings (H2), so each one makes a single point.",
    ),
  ),
  "geo.ai-crawlers.blocked": exact(
    "若希望 AI 搜尋或引用能涵蓋更多內容，請確認 robots.txt 的 Allow 範圍是否足夠，並避免只開放少數路徑。",
    "如果希望 AI 引用更多內容，請檢查 robots.txt 開放的路徑（Allow），把重要頁面也加進去。",
    "If you want AI answers to cover more of your content, check the paths robots.txt opens (Allow) and add your important pages.",
  ),
  "geo.ai-training-bots.blocked": exact(
    "這可能是站方政策選擇；若希望 AI 訓練 bot 能理解更多內容，可評估是否放寬 robots.txt 或擴大 Allow 路徑。",
    "不希望內容被拿去訓練 AI，就維持現狀。願意開放更多的話，再增加 robots.txt 開放的路徑（Allow）。",
    "If you do not want your content used for AI training, leave this as it is. To allow more, add paths to the Allow rules in robots.txt.",
  ),
};

function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/** Turns an issue into plain words. Unrecognised text is returned as it is. */
export function issueText(issue: AuditIssue, lang: WordingLang): IssueText {
  const { ruleId, current: rawCurrent } = issue;
  const rule: RuleWording = own(RULE_WORDING, ruleId) ?? OTHER_WORDING;

  const current = rawCurrent.trim()
    ? own(CURRENT, ruleId)?.(rawCurrent, issue)
    : (own(EMPTY, ruleId)?.(rawCurrent, issue) ?? EMPTY_DEFAULT);

  const rawSuggested = issue.suggested?.trim();
  const suggested =
    !rawSuggested || rule.replaces?.includes(rawSuggested)
      ? rule.howTo
      : own(SUGGESTED, ruleId)?.(rawSuggested, issue);

  return {
    title:
      ruleTitle(ruleId, lang) ?? (lang === "en" ? "Other check" : "其他檢查項目"),
    explanation: rule.why[lang],
    current: current?.[lang] ?? rawCurrent,
    suggested: suggested?.[lang] ?? rawSuggested ?? "",
  };
}
