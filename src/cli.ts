import { parseArgs } from "node:util";
import { auditWebsite } from "./audit-website.js";
import { cleanText } from "./clean-text.js";
import { fetchPageError, httpPageError, type PageError } from "./page-error.js";
import { jsonReport, textReport } from "./report.js";
import type { WordingLang } from "./rule-titles.js";
import { wording, type Wording } from "./rule-wording.js";
import type { AuditWebsiteDeps } from "./types.js";

export interface CliDeps extends AuditWebsiteDeps {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const USAGE = `用法：node audit.mjs <網址> [--lang zh|en] [--json]
  --lang zh|en  報告的語言，預設是 zh（中文）
  --json        輸出 JSON，給其他程式使用
  --help        顯示這段說明
例如：node audit.mjs https://example.com

Usage: node audit.mjs <address> [--lang zh|en] [--json]
  --lang zh|en  language of the report, zh (Chinese) by default
  --json        print JSON for other programs
  --help        show this help
Example: node audit.mjs https://example.com --lang en
`;

const CHECKING = wording(
  "檢查中，請稍候。比較慢的網站可能要等一分鐘左右……",
  "Checking, please wait. A slow site can take about a minute...",
);

interface Options {
  lang: WordingLang;
  json: boolean;
  help: boolean;
  url: string;
  problem?: Wording;
}

/** Returns undefined for anything that is not a usable http or https address. */
export function normalizeUrl(input: string): string | undefined {
  const text = input.trim();
  // A file path, such as C:\site\index.html or /Users/me/index.html.
  if (/^([a-z]:)?[\\/]/i.test(text)) return undefined;
  const hasScheme = /^(https?:|[a-z][a-z0-9+.-]*:\/\/)/i.test(text);
  try {
    const url = new URL(hasScheme ? text : `https://${text}`);
    // fetch refuses addresses that contain a user name or password.
    const usable = /^https?:$/.test(url.protocol) && !url.username && !url.password;
    return usable ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function readOptions(args: string[]): Options {
  const { values, positionals } = parseArgs({
    args,
    options: {
      lang: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: true,
    strict: false,
  });
  const { lang = "zh", json, help, ...unknown } = values;
  const result: Options = {
    lang: lang === "en" ? "en" : "zh-TW",
    json: json === true,
    help: help === true,
    url: "",
  };

  const unknownOptions = Object.keys(unknown).map((name) => (name.length > 1 ? `--${name}` : `-${name}`));
  for (const [name, value] of Object.entries({ json, help })) {
    if (typeof value === "string") unknownOptions.push(`--${name}=${value}`);
  }
  if (lang !== "zh" && lang !== "en") {
    result.problem = wording("--lang 只能填 zh 或 en。", "--lang must be zh or en.");
  } else if (unknownOptions.length > 0) {
    const option = cleanText(unknownOptions[0]!);
    result.problem = wording(`不認得這個選項：${option}`, `Unknown option: ${option}`);
  } else if (positionals.length === 0) {
    result.problem = wording("請加上要檢查的網址。", "Please add the address of the page to check.");
  } else if (positionals.length > 1) {
    result.problem = wording("一次只能檢查一個網址。", "Only one address at a time can be checked.");
  } else {
    const url = normalizeUrl(positionals[0]!);
    if (url) {
      result.url = url;
    } else {
      const shown = cleanText(positionals[0]!);
      result.problem = wording(
        `無法檢查這個網址：${shown}\n網址要以 http:// 或 https:// 開頭，不能包含帳號密碼，例如 https://example.com`,
        `This address cannot be checked: ${shown}\nIt must start with http:// or https:// and contain no user name or password, for example https://example.com`,
      );
    }
  }
  return result;
}

/** Returns the exit code: 0 when the page was checked, 1 when it was not. */
export async function main(args: string[], deps: CliDeps): Promise<number> {
  const { lang, json, help, url, problem } = readOptions(args);
  if (help) {
    deps.stdout(USAGE);
    return 0;
  }
  if (problem) {
    deps.stderr(`${problem[lang]}\n\n${USAGE}`);
    return 1;
  }

  const fail = (error: PageError): number => {
    if (json) deps.stdout(`${JSON.stringify({ error, url }, null, 2)}\n`);
    deps.stderr(`\n${cleanText(url)}\n${error.message}\n`);
    return 1;
  };

  deps.stderr(`${CHECKING[lang]}\n`);
  try {
    const report = await auditWebsite(url, deps);
    if (report.httpStatus < 200 || report.httpStatus > 299) {
      return fail(httpPageError(report.httpStatus, lang));
    }
    deps.stdout(json ? jsonReport(report, lang) : `\n${textReport(report, lang)}`);
    return 0;
  } catch (error) {
    return fail(fetchPageError(error, lang));
  }
}
