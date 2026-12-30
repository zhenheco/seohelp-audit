import { describe, expect, it, vi } from "vitest";
import { main, normalizeUrl } from "./cli.js";

const CJK = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
const PAGE = `<!doctype html><html lang="en"><head><title>Shop</title></head><body>
  <h1>Garden chairs</h1><h3>Prices</h3>
  ${Array.from({ length: 12 }, (_, index) => `<img src="/${index}.jpg">`).join("")}
</body></html>`;

const html = (body: string, status = 200, type = "text/html") =>
  new Response(body, { status, headers: { "content-type": type } });

const serve = (page: () => Response): typeof fetch =>
  (async (input) =>
    new URL(String(input)).pathname === "/" ? page() : html("", 404)) as typeof fetch;

async function run(args: string[], fetchFn: typeof fetch = serve(() => html(PAGE))) {
  let stdout = "";
  let stderr = "";
  const code = await main(args, {
    fetch: fetchFn,
    now: () => new Date("2026-01-02T03:04:05Z"),
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
  });
  return { code, stdout, stderr };
}

/** Shaped like what Node's fetch throws. */
const fetchError = (cause: Error & { code?: string }) => new TypeError("fetch failed", { cause });
const coded = (code: string, message = code) => fetchError(Object.assign(new Error(message), { code }));

describe("arguments", () => {
  it("prints bilingual usage for --help", async () => {
    const { code, stdout } = await run(["--help"]);
    expect(code).toBe(0);
    expect(stdout).toContain("用法");
    expect(stdout).toContain("Usage");
  });

  it.each([
    [[], "請加上要檢查的網址", "Please add the address"],
    [["a.example", "b.example"], "一次只能檢查一個網址", "one address at a time"],
    [["a.example", "--nope"], "不認得這個選項：--nope", "Unknown option: --nope"],
    [["a.example", "--json=1"], "不認得這個選項：--json=1", "Unknown option: --json=1"],
    [["ftp://a.example"], "無法檢查這個網址：ftp://a.example", "This address cannot be checked: ftp://a.example"],
  ])("explains %j and prints usage", async (args, zh, en) => {
    const fetchFn = vi.fn() as unknown as typeof fetch;
    for (const [lang, message] of [["zh", zh], ["en", en]] as const) {
      const result = await run([...args, "--lang", lang], fetchFn);
      expect(result).toMatchObject({ code: 1, stdout: "" });
      expect(result.stderr).toContain(message);
      expect(result.stderr).toContain("Usage");
    }
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it.each([["--lang", "fr"], ["--lang=fr"], ["--lang"], ["--lang", "--json"]])(
    "rejects a bad --lang (%s %s)",
    async (...lang) => {
      const { code, stderr, stdout } = await run(["a.example", ...lang]);
      expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
      expect(stderr).toContain("--lang 只能填 zh 或 en");
    },
  );

  it.each([
    ["example.com", "https://example.com/"],
    [" example.com/a?b=1 ", "https://example.com/a?b=1"],
    ["example.com/a?b=1#top", "https://example.com/a?b=1"],
    ["https://example.com/#", "https://example.com/"],
    ["localhost:3000", "https://localhost:3000/"],
    ["http://127.0.0.1:8080/x", "http://127.0.0.1:8080/x"],
    ["HTTP://Example.com", "http://example.com/"],
    ["http:example.com", "http://example.com/"],
    ["ftp://example.com", undefined],
    ["file:///etc/passwd", undefined],
    ["javascript:alert(1)", undefined],
    ["https://", undefined],
    ["two words", undefined],
    ["C:\\site\\index.html", undefined],
    ["/Users/me/index.html", undefined],
    ["https://user:secret@example.com", undefined],
  ])("reads the address %s as %s", (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });
});

describe("pages that cannot be read", () => {
  const cases: Array<[string, () => Response, string, string]> = [
    ["dns_not_found", () => { throw coded("ENOTFOUND"); }, "找不到這個網址", "could not be found"],
    ["dns_not_found", () => { throw coded("EAI_AGAIN"); }, "找不到這個網址", "could not be found"],
    ["connection_failed", () => { throw coded("ECONNREFUSED"); }, "連不上", "could not connect"],
    ["connection_failed", () => { throw coded("ECONNRESET"); }, "連不上", "could not connect"],
    ["connection_failed", () => { throw coded("UND_ERR_SOCKET", "other side closed"); }, "連不上", "could not connect"],
    ["certificate", () => { throw coded("CERT_HAS_EXPIRED"); }, "安全憑證", "security certificate"],
    ["certificate", () => { throw coded("DEPTH_ZERO_SELF_SIGNED_CERT"); }, "安全憑證", "security certificate"],
    ["certificate", () => { throw coded("ERR_TLS_CERT_ALTNAME_INVALID"); }, "安全憑證", "security certificate"],
    ["certificate", () => { throw coded("UNABLE_TO_VERIFY_LEAF_SIGNATURE"); }, "安全憑證", "security certificate"],
    ["certificate", () => { throw coded("ERR_SSL_WRONG_VERSION_NUMBER"); }, "安全憑證", "security certificate"],
    ["timeout", () => { throw new Error("fetch_timeout: exceeded 10000ms"); }, "太久", "too long"],
    ["timeout", () => { throw coded("UND_ERR_CONNECT_TIMEOUT"); }, "太久", "too long"],
    ["redirect_loop", () => { throw fetchError(new Error("redirect count exceeded")); }, "一直轉址", "keeps redirecting"],
    ["too_large", () => html("x".repeat(5 * 1024 * 1024 + 1)), "太大", "too large"],
    ["not_html", () => html("%PDF-1.7", 200, "application/pdf"), "不是網頁", "not a web page"],
    ["unknown", () => { throw fetchError(new Error("some_internal_detail")); }, "讀不到", "could not be read"],
  ];

  it.each(cases)("explains %s", async (code, page, zh, en) => {
    for (const [lang, words] of [["zh", zh], ["en", en]] as const) {
      const text = await run(["a.example", "--lang", lang], serve(page));
      expect(text).toMatchObject({ code: 1, stdout: "" });
      expect(text.stderr).toContain(words);
      expect(text.stderr).not.toMatch(/\bat .*:\d+|Error:|E[A-Z]{5,}|_/);
      if (lang === "en") expect(text.stderr).not.toMatch(CJK);

      const json = await run(["a.example", "--json", "--lang", lang], serve(page));
      expect(json.code).toBe(1);
      expect(JSON.parse(json.stdout)).toEqual({
        error: { code, message: expect.stringContaining(words) },
        url: "https://a.example/",
      });
    }
  });

  it.each([
    [403, "可能擋掉了自動檢查工具", "may be blocking automated tools"],
    [429, "可能擋掉了自動檢查工具", "may be blocking automated tools"],
    [503, "可能擋掉了自動檢查工具", "may be blocking automated tools"],
    [404, "找不到這一頁", "page does not exist"],
    [410, "找不到這一頁", "page does not exist"],
    [401, "需要登入", "requires a login"],
    [418, "錯誤代碼 418", "error code 418"],
    [500, "網站主機出錯", "server has a problem"],
  ])("gives no report for HTTP %i", async (status, zh, en) => {
    const fetchFn = serve(() => html("<h2>Oops</h2>", status));
    for (const [lang, words] of [["zh", zh], ["en", en]] as const) {
      const text = await run(["a.example", "--lang", lang], fetchFn);
      expect(text).toMatchObject({ code: 1, stdout: "" });
      expect(text.stderr).toContain(words);
      expect(text.stderr).toContain(String(status));
      expect(text.stderr).not.toMatch(/H1/);
      const json = await run(["a.example", "--json", "--lang", lang], fetchFn);
      expect(JSON.parse(json.stdout)).toEqual({
        error: { code: "http_error", httpStatus: status, message: expect.stringContaining(words) },
        url: "https://a.example/",
      });
    }
  });
});

describe("text report", () => {
  it("puts the three fixes before the score, then the rest and the link", async () => {
    const { code, stdout, stderr } = await run(["a.example"]);
    expect(code).toBe(0);
    expect(stderr).toContain("檢查中");
    const order = [
      "https://a.example/",
      "最該先修的 3 件事",
      "為什麼重要：",
      "怎麼修：",
      "整體分數：",
      "最高 89 分",
      "圖片替代文字",
      "其他發現",
      "https://seohelp.zhenheai.com",
    ].map((text) => stdout.indexOf(text));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(stdout.match(/圖片缺少文字說明/g)).toHaveLength(1);
    expect(stdout).toContain("共 12 處");
    expect(stdout).toContain("另外還有 9 處");
  });

  it("has no Chinese in English when the page has none", async () => {
    const { stdout, stderr } = await run(["a.example", "--lang", "en"]);
    expect(stdout).toContain("Fix these 3 things first");
    expect(stdout).toContain("at most 89");
    expect(stdout).toContain("12 places");
    expect(stdout + stderr).not.toMatch(CJK);
  });

  it("prints no control characters from the page", async () => {
    const page = '<h1>a\u001b[2J\u202eb</h1><h1>c\u009b31md</h1>';
    const { stdout } = await run(["a.example"], serve(() => html(page)));
    expect(stdout).toContain("ab｜cd");
    // eslint-disable-next-line no-control-regex
    expect(stdout).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/);
  });

  it("shows where a redirect ended", async () => {
    const fetchFn = serve(() => {
      const response = html(PAGE);
      Object.defineProperty(response, "url", { value: "https://a.example/home" });
      return response;
    });
    expect((await run(["a.example"], fetchFn)).stdout).toContain("https://a.example/home");
    expect(JSON.parse((await run(["a.example", "--json"], fetchFn)).stdout)).toMatchObject({
      url: "https://a.example/",
      finalUrl: "https://a.example/home",
    });
  });
});

describe("--json", () => {
  it("prints one document of a fixed shape", async () => {
    const { code, stdout } = await run(["a.example", "--json", "--lang", "en"]);
    expect(code).toBe(0);
    expect(stdout).not.toMatch(CJK);
    const report = JSON.parse(stdout);
    expect(Object.keys(report)).toEqual([
      "topFixes", "url", "finalUrl", "checkedAt", "score", "scores", "issues",
    ]);
    expect(report.checkedAt).toBe("2026-01-02T03:04:05.000Z");
    expect(Object.keys(report.scores)).toEqual([
      "pageBasics", "contentAndSharing", "imageAltText", "security",
      "answerFormat", "imageSettings", "languageVersions", "aiInfo",
    ]);
    expect(report.topFixes).toEqual(report.issues.slice(0, 3));
    expect(new Set(report.issues.map((issue: { ruleId: string }) => issue.ruleId)).size).toBe(report.issues.length);
    for (const issue of report.issues) {
      expect(Object.keys(issue)).toEqual([
        "ruleId", "severity", "impact", "title", "explanation", "found",
        "howToFix", "count", "examples", "selectors",
      ]);
    }
  });
});
