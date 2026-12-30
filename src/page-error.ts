import type { WordingLang } from "./rule-titles.js";
import { wording, type Wording } from "./rule-wording.js";

type PageErrorCode =
  | "dns_not_found"
  | "connection_failed"
  | "certificate"
  | "timeout"
  | "too_large"
  | "redirect_loop"
  | "not_html"
  | "http_error"
  | "unknown";

export interface PageError {
  code: PageErrorCode;
  message: string;
  httpStatus?: number;
}

const MESSAGES: Record<Exclude<PageErrorCode, "http_error">, Wording> = {
  dns_not_found: wording(
    "找不到這個網址。請檢查網址有沒有打錯，並確認電腦已經連上網路。",
    "This address could not be found. Check the spelling, and check that your computer is online.",
  ),
  connection_failed: wording(
    "連不上這個網站。網站可能暫時停機，或是拒絕了連線。請先用瀏覽器打開看看，過幾分鐘再試一次。",
    "The tool could not connect to this site. It may be down, or it refused the connection. Try opening it in your browser, then try again in a few minutes.",
  ),
  certificate: wording(
    "無法和這個網站建立安全連線。它的安全憑證（SSL）可能過期、設定錯誤，或網站沒有支援 https。請聯絡主機商檢查憑證。如果網站本來就只用 http，請把網址開頭改成 http:// 再試一次。",
    "A secure connection to this site could not be made. Its security certificate (SSL) may have expired or be set up wrongly, or the site may not support https. Ask your hosting company to check the certificate. If the site only uses http, start the address with http:// and try again.",
  ),
  timeout: wording(
    "網站太久沒有回應，已經停止等待。請先用瀏覽器打開看看，過幾分鐘再試一次。",
    "The site took too long to answer, so the tool stopped waiting. Try opening it in your browser, then try again in a few minutes.",
  ),
  too_large: wording(
    "這個網頁的檔案太大（超過 5 MB），無法檢查。請改檢查網站的另一頁，或請工程師縮小這一頁的 HTML。",
    "This page is too large to check (over 5 MB). Check another page of the site, or ask your developer to make this page's HTML smaller.",
  ),
  redirect_loop: wording(
    "這個網址一直轉址，沒有停在任何一頁。請檢查網站的轉址設定，或改用瀏覽器最後停留的網址。",
    "This address keeps redirecting and never reaches a page. Check the redirect settings of the site, or use the address your browser ends up on.",
  ),
  not_html: wording(
    "這個網址不是網頁，可能是 PDF、圖片或其他檔案。請改用一般網頁的網址。",
    "This address is not a web page. It may be a PDF, an image or another file. Use the address of a normal web page.",
  ),
  unknown: wording(
    "讀不到這個網頁。請檢查網址，先用瀏覽器打開看看，再試一次。",
    "This page could not be read. Check the address, try opening it in your browser, then try again.",
  ),
};

/** Collects the codes and messages of an error and everything that caused it. */
function errorDetails(error: unknown): string[] {
  const details: string[] = [];
  let current = error;
  for (let depth = 0; current instanceof Error && depth < 10; depth += 1) {
    const { code } = current as { code?: unknown };
    if (typeof code === "string") details.push(code);
    details.push(current.message);
    current = current.cause;
  }
  return details;
}

const PATTERNS: Array<[RegExp, keyof typeof MESSAGES]> = [
  [/^audit_response_too_large/, "too_large"],
  [/^audit_not_html$/, "not_html"],
  [/^redirect count exceeded$/, "redirect_loop"],
  [/^(fetch_timeout|ETIMEDOUT$|UND_ERR_(CONNECT|HEADERS|BODY)_TIMEOUT$)/, "timeout"],
  [/^(ENOTFOUND|EAI_\w+|ENODATA)$/, "dns_not_found"],
  [/^(CERT_|ERR_TLS_|ERR_SSL_|UNABLE_TO_|DEPTH_ZERO_|SELF_SIGNED_|EPROTO$)/, "certificate"],
  [/^(ECONN\w+|EPIPE|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN|UND_ERR_SOCKET)$/, "connection_failed"],
];

export function fetchPageError(error: unknown, lang: WordingLang): PageError {
  const details = errorDetails(error);
  const status = /^audit_http_error: (\d+)$/.exec(details[0] ?? "")?.[1];
  if (status) return httpPageError(Number(status), lang);
  const match = PATTERNS.find(([pattern]) => details.some((detail) => pattern.test(detail)));
  const code = match?.[1] ?? "unknown";
  return { code, message: MESSAGES[code][lang] };
}

function statusWording(status: number): Wording {
  if ([403, 429, 503].includes(status)) {
    return wording(
      `網站拒絕了這次讀取（錯誤代碼 ${status}）。它可能擋掉了自動檢查工具，也可能暫時太忙。如果瀏覽器打得開這一頁，請過一陣子再試，或請主機商放行。`,
      `The site refused this request (error code ${status}). It may be blocking automated tools, or it may be too busy right now. If the page opens in your browser, try again later or ask your hosting company to allow the tool.`,
    );
  }
  if (status === 404 || status === 410) {
    return wording(
      `找不到這一頁（錯誤代碼 ${status}）。請檢查網址有沒有打錯，或這一頁是不是已經刪除。`,
      `This page does not exist (error code ${status}). Check the spelling of the address, and whether the page was removed.`,
    );
  }
  if (status === 401) {
    return wording(
      `這一頁需要登入才能看（錯誤代碼 ${status}）。請改檢查不用登入就能打開的網頁。`,
      `This page requires a login (error code ${status}). Check a page that opens without one.`,
    );
  }
  if (status >= 500) {
    return wording(
      `網站主機出錯，頁面打不開（錯誤代碼 ${status}）。請過幾分鐘再試，如果一直這樣，請聯絡主機商。`,
      `The page did not open because the server has a problem (error code ${status}). Try again in a few minutes, and contact your hosting company if it continues.`,
    );
  }
  return wording(
    `網站沒有正常送出這一頁（錯誤代碼 ${status}）。請先用瀏覽器確認網址打得開，再試一次。`,
    `The site did not deliver this page normally (error code ${status}). Check that the address opens in your browser, then try again.`,
  );
}

function httpPageError(status: number, lang: WordingLang): PageError {
  return { code: "http_error", message: statusWording(status)[lang], httpStatus: status };
}
