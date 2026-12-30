import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const entry = join(root, "audit.mjs");
// Long names make the JSON larger than a pipe's buffer.
const long = "𠮷".repeat(300);
const PAGE = `<!doctype html><html lang="en"><head><title>Shop</title>
  <meta name="robots" content="noindex,${long}">
  ${[1, 2, 3].map((i) => `<link rel="alternate" hreflang="${i}${long}" href="/${i}">`).join("")}
  <meta name="keywords" content="${long}1,${long}2,${long}3"></head><body>
  <h1>${long}</h1><h1>${long}</h1>${[1, 2, 3].map((i) => `<h1>x</h1><h3>${i}${long}</h3>`).join("")}<a href="/endless">x</a><a href="/ok">y</a>
  ${Array.from({ length: 40 }, (_, i) => `<img src="http://x.example/${i}${long}.jpg">`).join("")}</body></html>`;

let server: Server;
let base: string;

function run(args: string[], options: { file?: string; node?: string[] } = {}) {
  return new Promise<{ code: number | null; stdout: string; stderr: string; ms: number }>((resolve, reject) => {
    const started = Date.now();
    const child = spawn(process.execPath, [...(options.node ?? []), options.file ?? entry, ...args]);
    let stdout = "";
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (text) => (stderr += text));
    child.stdout.setEncoding("utf8").on("data", (text) => (stdout += text));
    // Read late, as a slow program at the other end of a pipe would.
    child.stdout.pause();
    setTimeout(() => child.stdout.resume(), 300);
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr, ms: Date.now() - started }));
  });
}

beforeAll(async () => {
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json"], { cwd: root });
  server = createServer((request, response) => {
    if (request.url === "/" ) {
      response.setHeader("content-type", "text/html; charset=utf-8").end(PAGE);
    } else if (request.url === "/ok") {
      response.end();
    } else if (request.url === "/endless") {
      // Refuses HEAD, then never finishes the GET.
      if (request.method === "HEAD") response.writeHead(405).end();
      else response.writeHead(200).write("x");
    } else if (request.url === "/loop") {
      response.writeHead(302, { location: "/loop" }).end();
    } else if (request.url === "/file.pdf") {
      response.setHeader("content-type", "application/pdf").end("%PDF-1.7");
    } else {
      response.writeHead(404, { "content-type": "text/html" }).end("<p>missing</p>");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

describe("node audit.mjs", () => {
  it("prints a report and exits 0 although a link never finishes loading", async () => {
    const { code, stdout, stderr, ms } = await run([base]);
    expect(code).toBe(0);
    expect(stdout).toContain("最該先修的 3 件事");
    expect(stderr).toContain("檢查中");
    expect(ms).toBeLessThan(8_000);
  }, 30_000);

  it("delivers the whole JSON through a pipe that is read late", async () => {
    const { code, stdout } = await run([base, "--json"]);
    expect(code).toBe(0);
    expect(JSON.parse(stdout).topFixes).toHaveLength(3);
    expect(Buffer.byteLength(stdout)).toBeGreaterThan(65_536);
  }, 30_000);

  it("ends quietly when the program at the other end of the pipe stops reading", async () => {
    // Closed before the server below can answer, so the report always meets a closed pipe.
    const child = spawn(process.execPath, [entry, base]);
    child.stdout.destroy();
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (text) => (stderr += text));
    const code = await new Promise((resolve) => child.on("close", resolve));
    expect({ code, stderr }).toEqual({ code: 0, stderr: expect.not.stringMatching(/EPIPE|\bat /) });
  }, 30_000);

  it.each([
    ["/missing", "http_error"],
    ["/loop", "redirect_loop"],
    ["/file.pdf", "not_html"],
  ])("explains %s from a real server", async (path, code) => {
    const result = await run([base + path, "--json"]);
    expect(result.code).toBe(1);
    expect(JSON.parse(result.stdout).error.code).toBe(code);
  }, 30_000);

  it("recognises a refused connection and an http server addressed as https", async () => {
    // Port 1 would be on fetch's blocked list, so use a port that was just closed.
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));
    const result = await run([`http://127.0.0.1:${port}`, "--json"]);
    expect(JSON.parse(result.stdout).error.code).toBe("connection_failed");
    const https = await run([base.replace("http:", "https:"), "--json"]);
    expect(JSON.parse(https.stdout).error.code).toBe("certificate");
  }, 30_000);

  it.each(["18.20.0", "22.11.0"])("asks for a newer Node.js on %s", async (version) => {
    const fake = `data:text/javascript,Object.defineProperty(process,'versions',{value:{...process.versions,node:'${version}'}})`;
    const { code, stdout, stderr } = await run(["--help"], { node: ["--import", fake] });
    expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
    expect(stderr).toContain("請安裝新版的 Node.js");
    expect(stderr).toContain("Please install a newer Node.js");
    expect(stderr).toContain(version);
  });

  it("asks for npm install when dist or a dependency is missing", async () => {
    const folder = mkdtempSync(join(tmpdir(), "audit-"));
    try {
      const file = join(folder, "audit.mjs");
      copyFileSync(entry, file);
      for (const prepare of [
        () => {},
        () => {
          mkdirSync(join(folder, "dist"));
          writeFileSync(join(folder, "package.json"), '{"type":"module"}');
          writeFileSync(join(folder, "dist/cli.js"), 'import "not-installed-package";');
        },
      ]) {
        prepare();
        const { code, stdout, stderr } = await run(["--help"], { file });
        expect({ code, stdout }).toEqual({ code: 1, stdout: "" });
        expect(stderr.match(/npm install/g)).toHaveLength(2);
        expect(stderr).not.toContain("not-installed-package");
      }
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});
