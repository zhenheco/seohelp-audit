import { describe, expect, it, vi } from "vitest";
import { auditWebsite } from "./audit-website.js";
import type { HealthScore } from "./types.js";

// A string body would default to text/plain, which the engine rejects.
function htmlResponse(
  body: ConstructorParameters<typeof Response>[0],
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(body, {
    ...init,
    headers: { "content-type": "text/html; charset=utf-8", ...init.headers },
  });
}

const minimalHtml = `<!doctype html><html><head></head><body><h1>x</h1></body></html>`;
const spaShellHtml = `<!doctype html>
<html>
  <head><title>SPA shell</title></head>
  <body><div id="root">載入中</div><script src="/app.js"></script></body>
</html>`;
const difficultEnglishHtml = `<!doctype html>
<html>
  <head>
    <title>Example</title>
    <meta name="description" content="A complete technical overview for advanced search operations and enterprise content governance.">
    <meta property="og:title" content="Example">
    <meta property="og:image" content="https://example.com/og.png">
    <link rel="canonical" href="https://example.com">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"Example"}</script>
  </head>
  <body>
    <h1>Example technical analysis</h1>
    <p>Institutional interoperability, computational interpretability, methodological sophistication, and administrative decentralization create disproportionately complicated operational circumstances for multidisciplinary organizations attempting comprehensive optimization, because continual prioritization, contextual evaluation, procedural transformation, and organizational recalibration require exceptionally deliberate communication. Consequently, stakeholders encounter terminology proliferation, conceptual abstraction, implementation ambiguity, and measurement fragmentation while coordinating strategic initiatives across departmental boundaries, international markets, governance committees, and heterogeneous technology environments.</p>
  </body>
</html>`;
const weakSeoHtml = `<!doctype html>
<html>
  <head>
    <title>Weak page</title>
    <meta name="robots" content="noindex">
  </head>
  <body>
    <main>
      <h3>Details</h3>
      <p>Thin.</p>
      <img src="/hero.jpg">
      <img src="/gallery.png">
    </main>
  </body>
</html>`;
const cleanSeoHtml = `<!doctype html>
<html>
  <head>
    <title>Complete page</title>
    <meta name="description" content="A complete SEO audit reference with practical implementation details for search teams and site owners.">
    <meta property="og:title" content="Complete page">
    <meta property="og:image" content="https://example.com/og.png">
    <link rel="canonical" href="https://example.com/clean">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"Complete page"}</script>
  </head>
  <body>
    <main>
      <h1>Complete SEO audit page</h1>
      <p>This reference covers technical discovery, metadata quality, structured data validation, accessibility checks, security headers, internal links, crawl controls, and measurable Core Web Vitals. Teams use the checklist to prioritize practical fixes, assign owners, verify changes, and keep the audit process consistent across releases.</p>
    </main>
  </body>
</html>`;

const categoryWeights: Record<Exclude<keyof HealthScore, "overall">, number> = {
  technical: 0.22,
  content: 0.22,
  accessibility: 0.15,
  security: 0.13,
  aeo: 0.04,
  ux: 0.03,
  authority: 0.015,
  geo: 0.005,
};

function weightedOverall(score: HealthScore): number {
  let total = 0;
  let weights = 0;
  for (const [category, weight] of Object.entries(categoryWeights)) {
    total += score[category as keyof typeof categoryWeights] * weight;
    weights += weight;
  }
  return Math.round(total / weights);
}

describe("auditWebsite", () => {
  it("cancels page body reading when the response exceeds the byte cap", async () => {
    const oneMiB = new Uint8Array(1024 * 1024);
    let pulls = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(oneMiB);
        if (pulls > 8) {
          controller.close();
        }
      },
      cancel() {
        cancelled = true;
      },
    });

    await expect(
      auditWebsite("https://example.com/large", {
          fetch: (async () =>
            htmlResponse(body, { status: 200 })) as typeof fetch,
        },
      ),
    ).rejects.toThrow("audit_response_too_large");

    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(9);
  });

  it("aborts a hung main fetch at the audit timeout", async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      const fetchFn = vi.fn(((_input, init) => {
        const signal = init?.signal;
        if (signal) {
          signals.push(signal);
        }

        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            reject(new Error("fetch aborted"));
          });
        });
      }) as typeof fetch);

      const auditPromise = auditWebsite("https://example.com/hangs", { fetch: fetchFn },
      );
      const auditErrorPromise = auditPromise.catch((error: unknown) => error);

      await Promise.resolve();
      expect(signals).toHaveLength(1);
      expect(signals[0]?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(10_000);

      await expect(auditErrorPromise).resolves.toMatchObject({
        message: "audit_fetch_failed",
      });
      expect(signals[0]?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns AuditReport with healthScore for a simple page", async () => {
    const report = await auditWebsite("https://example.com", {
        fetch: (async () =>
          htmlResponse(minimalHtml, { status: 200 })) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(report.url).toBe("https://example.com");
    expect(report.healthScore).toBeGreaterThanOrEqual(0);
    expect(report.healthScore).toBeLessThanOrEqual(100);
    expect(report.healthScoreMultiDim).toEqual(
      expect.objectContaining({
        overall: report.healthScore,
        technical: expect.any(Number),
        content: expect.any(Number),
        authority: expect.any(Number),
        ux: expect.any(Number),
        accessibility: expect.any(Number),
        security: expect.any(Number),
      }),
    );
    expect(Array.isArray(report.issues)).toBe(true);
  });

  it("runs non-html-scan rules during single-page audit", async () => {
    const report = await auditWebsite("https://example.com", {
        fetch: (async () =>
          htmlResponse(difficultEnglishHtml, { status: 200 })) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    const ruleIds = report.issues.map((issue) => issue.ruleId);

    expect(ruleIds).toContain("readability.too-hard");
    expect(ruleIds).toContain("security.missing-csp");
    expect(report.healthScoreMultiDim.content).toBeLessThan(100);
    expect(report.healthScoreMultiDim.security).toBeLessThan(100);
  });

  it("passes fetch into non-html rules during single-page audit", async () => {
    const fetchCalls: Array<{ url: string; signal?: AbortSignal }> = [];
    const report = await auditWebsite("https://example.com", {
        fetch: (async (input, init) => {
          const url = String(input);
          fetchCalls.push({ url, signal: init?.signal ?? undefined });
          if (url === "https://example.com") {
            return htmlResponse(minimalHtml, { status: 200 });
          }
          if (url === "https://example.com/robots.txt") {
            return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
          }
          return htmlResponse("missing", { status: 404 });
        }) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(fetchCalls.map((call) => call.url)).toContain(
      "https://example.com/llms.txt",
    );
    expect(
      fetchCalls
        .filter((call) => call.url !== "https://example.com")
        .every((call) => call.signal instanceof AbortSignal),
    ).toBe(true);
    expect(report.issues.map((issue) => issue.ruleId)).toContain("geo.llms-txt.missing");
  });

  it("runs DOM scan rules on the fetched HTML of an SPA shell", async () => {
    const report = await auditWebsite("https://example.com/app", {
      fetch: (async () =>
        htmlResponse(spaShellHtml, { status: 200 })) as typeof fetch,
    });

    expect(report.issues.map((issue) => issue.ruleId)).toContain("h1.missing");
  });

  it("caps a clean page at 89 because loading speed is not measured", async () => {
    const report = await auditWebsite("https://example.com/clean", {
      fetch: (async (input) => {
        const url = String(input);
        if (url === "https://example.com/clean") {
          return htmlResponse(cleanSeoHtml, {
            status: 200,
            headers: {
              "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
              "strict-transport-security": "max-age=31536000",
              "x-frame-options": "DENY",
              "referrer-policy": "strict-origin-when-cross-origin",
            },
          });
        }
        if (url === "https://example.com/robots.txt") {
          return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
        }
        if (url === "https://example.com/llms.txt") {
          return htmlResponse("# Example\n\n- https://example.com/clean", {
            status: 200,
          });
        }
        return htmlResponse("", { status: 404 });
      }) as typeof fetch,
    });

    expect(report.healthScoreMultiDim).toEqual({
      overall: 89,
      technical: 100,
      content: 90,
      authority: 100,
      ux: 100,
      accessibility: 100,
      security: 100,
      aeo: 90,
      geo: 86,
    });
    expect(weightedOverall(report.healthScoreMultiDim)).toBe(97);
    expect(report.healthScore).toBe(89);
  });

  it("scores a weak page from the weighted categories", async () => {
    const report = await auditWebsite("https://example.com/weak", {
      fetch: (async (input) => {
        const url = String(input);
        if (url === "https://example.com/weak") {
          return htmlResponse(weakSeoHtml, { status: 200 });
        }
        if (url === "https://example.com/robots.txt") {
          return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
        }
        return htmlResponse("", { status: 404 });
      }) as typeof fetch,
    });

    expect(report.healthScore).toBeLessThan(89);
    expect(report.healthScore).toBe(weightedOverall(report.healthScoreMultiDim));
  });

  it("throws audit_fetch_failed when the page fetch rejects", async () => {
    await expect(
      auditWebsite("https://example.com/unreachable", {
        fetch: (async () => {
          throw new Error("connection refused");
        }) as typeof fetch,
      }),
    ).rejects.toThrow("audit_fetch_failed");
  });

  it.each([
    ["en", "en"],
    ["en-US", "en-US"],
    ["zh-TW", "zh-TW"],
    ["zh-Hant", "zh-Hant"],
    ["zh-CN", "zh-CN"],
  ] as const)(
    "reads siteLang from raw html lang=%s",
    async (rawLang, expected) => {
      const report = await auditWebsite("https://example.com/lang", {
          fetch: (async () =>
            htmlResponse(
              `<!doctype html><html lang="${rawLang}"><head><title>Lang</title></head><body><h1>x</h1></body></html>`,
              { status: 200 },
            )) as typeof fetch,
          now: () => new Date("2026-01-01T00:00:00Z"),
        },
      );

      expect(report.siteLang).toBe(expected);
    },
  );

  it("omits siteLang when html lang is missing or unusable", async () => {
    for (const html of [
      `<!doctype html><html><head><title>No lang</title></head><body><h1>x</h1></body></html>`,
      `<!doctype html><html lang=""><head><title>Empty</title></head><body><h1>x</h1></body></html>`,
      `<!doctype html><html lang="!!"><head><title>Bad</title></head><body><h1>x</h1></body></html>`,
    ]) {
      const report = await auditWebsite("https://example.com/no-lang", {
          fetch: (async () => htmlResponse(html, { status: 200 })) as typeof fetch,
          now: () => new Date("2026-01-01T00:00:00Z"),
        },
      );

      expect(report.siteLang).toBeUndefined();
    }
  });

  it("feeds checked same-origin links into the broken-link rate rule", async () => {
    const report = await auditWebsite("https://example.com/page", {
        fetch: (async (input) => {
          const url = String(input);
          if (url === "https://example.com/page") {
            return htmlResponse(
              `<!doctype html><html><body>
                <h1>Links</h1>
                <a href="/ok-1">OK 1</a>
                <a href="/ok-2">OK 2</a>
                <a href="/missing">Missing</a>
                <a href="/broken">Broken</a>
                <a href="https://external.example/missing">External</a>
              </body></html>`,
              { status: 200 },
            );
          }
          if (url === "https://example.com/robots.txt") {
            return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
          }
          if (
            url === "https://example.com/missing" ||
            url === "https://example.com/broken"
          ) {
            return htmlResponse("", { status: 404 });
          }
          return htmlResponse("", { status: 200 });
        }) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "links.broken-rate",
          current: "broken=2 total=4 rate=50%",
        }),
      ]),
    );
  });

  it("checks internal links using the original resolved href after dedupe", async () => {
    const fetchCalls: string[] = [];
    const report = await auditWebsite("https://example.com/page", {
        fetch: (async (input) => {
          const url = String(input);
          fetchCalls.push(url);

          if (url === "https://example.com/page") {
            return htmlResponse(
              `<!doctype html><html><body>
                <h1>Links</h1>
                <a href="/docs/">Docs</a>
              </body></html>`,
              { status: 200 },
            );
          }
          if (url === "https://example.com/robots.txt") {
            return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
          }
          if (url === "https://example.com/docs/") {
            return htmlResponse("", { status: 200 });
          }
          if (url === "https://example.com/docs") {
            return htmlResponse("", { status: 404 });
          }
          return htmlResponse("", { status: 404 });
        }) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(fetchCalls).toContain("https://example.com/docs/");
    expect(fetchCalls).not.toContain("https://example.com/docs");
    expect(report.issues.map((issue) => issue.ruleId)).not.toContain(
      "links.broken-rate",
    );
  });

  it("falls back to GET before marking a HEAD-rejected link as broken", async () => {
    const fetchCalls: Array<{ url: string; method?: string }> = [];
    const report = await auditWebsite("https://example.com/page", {
        fetch: (async (input, init) => {
          const url = String(input);
          fetchCalls.push({ url, method: init?.method });

          if (url === "https://example.com/page") {
            return htmlResponse(
              `<!doctype html><html><body>
                <h1>Links</h1>
                <a href="/cdn-head-blocked">CDN gated</a>
              </body></html>`,
              { status: 200 },
            );
          }
          if (url === "https://example.com/robots.txt") {
            return htmlResponse("User-agent: *\nAllow: /", { status: 200 });
          }
          if (
            url === "https://example.com/cdn-head-blocked" &&
            init?.method === "HEAD"
          ) {
            return htmlResponse("", { status: 403 });
          }
          if (
            url === "https://example.com/cdn-head-blocked" &&
            init?.method === "GET"
          ) {
            return htmlResponse("", { status: 200 });
          }
          return htmlResponse("", { status: 404 });
        }) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(fetchCalls).toEqual(
      expect.arrayContaining([
        { url: "https://example.com/cdn-head-blocked", method: "HEAD" },
        { url: "https://example.com/cdn-head-blocked", method: "GET" },
      ]),
    );
    expect(report.issues.map((issue) => issue.ruleId)).not.toContain(
      "links.broken-rate",
    );
  });

  it("uses redirected response URL for audit rule context", async () => {
    const finalUrl = "https://example.com/canonical";
    const response = htmlResponse(minimalHtml, { status: 200 });
    Object.defineProperty(response, "url", { value: finalUrl });

    const report = await auditWebsite("https://example.com/redirected-from", {
        fetch: (async () => response) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    const securityIssue = report.issues.find(
      (issue) => issue.ruleId === "security.missing-hsts",
    );

    expect(securityIssue?.page).toBe(finalUrl);
  });

  it("returns a fatal HTTP issue on non-2xx page responses", async () => {
    const report = await auditWebsite("https://example.com", {
        fetch: (async () =>
          htmlResponse("nope", { status: 500 })) as typeof fetch,
        now: () => new Date("2026-01-01T00:00:00Z"),
      },
    );

    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "http.5xx",
          severity: "critical",
        }),
      ]),
    );
    expect(report.healthScoreMultiDim.technical).toBeLessThan(100);
  });

  it.each(["application/pdf", "image/png", "text/plain; charset=utf-8", "application/json"])(
    "rejects a %s page without reading it",
    async (type) => {
      let cancelled = false;
      const body = new ReadableStream<Uint8Array>({
        pull: (controller) => controller.enqueue(new Uint8Array(1024)),
        cancel: () => {
          cancelled = true;
        },
      });
      await expect(
        auditWebsite("https://example.com/file", {
          fetch: (async () => htmlResponse(body, { headers: { "content-type": type } })) as typeof fetch,
        }),
      ).rejects.toThrow("audit_not_html");
      expect(cancelled).toBe(true);
    },
  );

  it.each(["TEXT/HTML", "text/html;charset=big5", "application/xhtml+xml", undefined])(
    "accepts a page whose content type is %s",
    async (type) => {
      const response = new Response(new TextEncoder().encode(minimalHtml), {
        headers: type ? { "content-type": type } : {},
      });
      const report = await auditWebsite("https://example.com", {
        fetch: (async (input) =>
          String(input) === "https://example.com" ? response : htmlResponse("", { status: 404 })) as typeof fetch,
      });
      expect(report.issues.map((issue) => issue.ruleId)).not.toContain("h1.missing");
    },
  );

  it("reports the status and the address after redirects, also for an error that is not HTML", async () => {
    const response = htmlResponse("{}", {
      status: 404,
      headers: { "content-type": "application/json" },
    });
    Object.defineProperty(response, "url", { value: "https://example.com/new" });
    const report = await auditWebsite("https://example.com/old", {
      fetch: (async () => response) as typeof fetch,
    });
    expect(report).toMatchObject({ httpStatus: 404, finalUrl: "https://example.com/new" });
  });

  it("cancels every body it does not read", async () => {
    let open = 0;
    const unread = (status: number) => {
      open += 1;
      return new Response(
        new ReadableStream({
          cancel: () => {
            open -= 1;
          },
        }),
        { status },
      );
    };
    await auditWebsite("https://example.com", {
      fetch: (async (input, init) => {
        if (String(input) === "https://example.com") {
          return htmlResponse('<h1>x</h1><a href="/a">a</a><a href="/b">b</a>');
        }
        if (init?.method === "HEAD") return new Response(null, { status: 405 });
        return unread(String(input).endsWith("/a") ? 200 : 404);
      }) as typeof fetch,
    });
    expect(open).toBe(0);
  });
});
