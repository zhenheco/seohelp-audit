// Follows the README's Windows steps with the real shells. Run by the windows job in CI.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

if (process.platform !== "win32") {
  console.error("windows-check.mjs only runs on Windows: it needs cmd.exe and Windows PowerShell 5.1.");
  process.exit(1);
}

const root = join(import.meta.dirname, "..");
const TOP_HEADING = "最該先修的 3 件事";
// Two main headings, because the report quotes them when there is more than one.
const PAGE_TEXT = "手工麵包店";
const PAGE = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${PAGE_TEXT}</title></head>
<body><h1>${PAGE_TEXT}</h1><h1>今日出爐</h1><p>歡迎光臨</p></body></html>`;

// npm_* would change what npm does. PowerShell 7's PSModulePath stops 5.1 from loading its own modules.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !/^(npm_.*|PSModulePath)$/i.test(name)),
);

/** The server for the test page runs in this process, so nothing here may block. */
function run(command, args, { cwd = root, env = {}, verbatim = false } = {}) {
  return new Promise((resolve, reject) => {
    const shown = `${command} ${args.join(" ")}`;
    const child = spawn(command, args, {
      cwd,
      env: { ...cleanEnv, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      windowsVerbatimArguments: verbatim,
    });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // Ends the programs the shell started as well.
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" }).on("error", () => child.kill());
    }, 4 * 60_000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`could not start: ${shown}\nin: ${cwd}\n${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        shown,
        cwd,
        code: timedOut ? "stopped after 4 minutes" : code,
        stdout: Buffer.concat(stdout).toString(),
        stderr: Buffer.concat(stderr).toString(),
      });
    });
  });
}

/** One cmd.exe session. /s makes cmd remove only the outer quotes, so the line arrives as typed. */
const cmd = (line, cwd) => run("cmd.exe", ["/d", "/s", "/c", `"${line}"`], { cwd, verbatim: true });

/** Paths travel in env, where they need no quoting. */
const powershell = (command, env) =>
  run("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command], { env });

function expect(ok, expected, result) {
  if (ok) return;
  throw new Error(
    `expected: ${expected}\ncommand: ${result.shown}\nin: ${result.cwd}\nexit code: ${result.code}\n` +
      `--- stdout\n${result.stdout}\n--- stderr\n${result.stderr}`,
  );
}

const isReport = ({ code, stdout }) =>
  code === 0 && /整體分數：\d+ \/ 100/.test(stdout) && stdout.includes(TOP_HEADING) && /^1\. \S/m.test(stdout);

const expectReport = (result) =>
  expect(isReport(result), `exit code 0, a score, "${TOP_HEADING}" and a first suggestion`, result);

/** Unpacks like Explorer's "Extract All", into a folder named after the ZIP. */
async function extract(zip) {
  const target = zip.replace(/\.zip$/, "");
  const result = await powershell(
    "$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; " +
      "Expand-Archive -LiteralPath $env:CHECK_ZIP -DestinationPath $env:CHECK_TARGET",
    { CHECK_ZIP: zip, CHECK_TARGET: target },
  );
  const folder = join(target, "seohelp-audit-main");
  expect(result.code === 0 && existsSync(join(folder, "package.json")), `package.json in ${folder}`, result);
  return folder;
}

// On a pull request the ZIP still holds main's version, whose wording may differ from what this script expects.
const onPullRequest = process.env.GITHUB_EVENT_NAME === "pull_request";
const isDownloadedReport = (result) =>
  onPullRequest ? result.code === 0 && result.stdout.trim() !== "" : isReport(result);
const expectDownloadedReport = (result) =>
  onPullRequest ? expect(isDownloadedReport(result), "exit code 0 and a non-empty report", result) : expectReport(result);

/** README steps up to `npm install`. The audit runs separately, so its output cannot pass for npm's. */
const install = (folder) => cmd(`node -v && cd /d "${folder}" && npm install`, temp);

function expectInstalled(result) {
  expect(
    result.code === 0 && /^v\d+\./.test(result.stdout) && /added \d+ packages/.test(result.stdout),
    "exit code 0, a Node.js version and npm's `added` line",
    result,
  );
}

let consoleRuns = 0;
/** Runs a command in a new console and returns what its screen shows. */
async function onScreen(shell, command, folder) {
  const out = join(temp, `screen-${(consoleRuns += 1)}.txt`);
  const helper = join(root, "scripts", "windows-console.ps1");
  // Hidden, so that Windows Terminal cannot take the console over: its buffer is only one screen tall.
  const result = await powershell(
    "Start-Process powershell.exe -Wait -WindowStyle Hidden -ArgumentList $env:CHECK_ARGS",
    { CHECK_ARGS: `-NoProfile -ExecutionPolicy Bypass -File "${helper}" "${folder}" ${shell} "${command}" "${out}"` },
  );
  expect(existsSync(out), "a screen text file from windows-console.ps1", result);
  const [status, ...lines] = readFileSync(out, "utf8").split("\n");
  const text = lines.join("\n");
  const found = /^codepage=(\d+) exit=(-?\d+)$/.exec(status);
  if (!found) throw new Error(`windows-console.ps1 did not finish: ${status}\n${text}`);
  return { shown: `${shell}: ${command}`, cwd: folder, code: Number(found[2]), codePage: found[1], stdout: text, stderr: "" };
}

/** Says why the outside world, not this tool, is to blame; undefined when it is not. */
function networkProblem({ code, httpStatus } = {}) {
  if (["dns_not_found", "connection_failed", "timeout"].includes(code)) return code;
  if (code === "http_error" && (httpStatus >= 500 || httpStatus === 429)) return `${code} ${httpStatus}`;
  return undefined;
}

/** The same for `npm install`, from npm's own `npm error code X` line. */
const npmNetworkProblem = ({ code, stderr }) =>
  code === 0
    ? undefined
    : /^npm error code (ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ERR_SOCKET_TIMEOUT|E429|E5\d\d)\s*$/m.exec(stderr)?.[1];

class Skipped extends Error {}

function skip(what, reason) {
  console.log(`::warning title=Windows check skipped::${what}: ${reason}. This is a network problem, not a failure of the tool.`);
  throw new Skipped(reason);
}

const failed = [];
async function check(name, body) {
  try {
    await body();
    console.log(`PASS ${name}`);
  } catch (error) {
    if (error instanceof Skipped) {
      console.log(`SKIPPED (network) ${name}: ${error.message}`);
    } else {
      failed.push(name);
      console.log(`FAIL ${name}\n${stripVTControlCharacters(String(error.stack ?? error)).replace(/^/gm, "  | ")}`);
    }
  }
}

async function record(name, measure) {
  try {
    console.log(`RECORD ${name}: garbled: ${(await measure()) ? "no" : "yes"}`);
  } catch (error) {
    console.log(`RECORD ${name}: not measured\n${error.message.replace(/^/gm, "  | ")}`);
  }
}
const survived = (text) => text.includes(TOP_HEADING) && text.includes(PAGE_TEXT);

const npmVersion = await cmd("npm -v", root);
console.log(`Node.js ${process.version}, npm ${(npmVersion.stdout || npmVersion.stderr).trim()}`);

const server = createServer((request, response) => {
  if (new URL(request.url, "http://localhost").pathname === "/") {
    response.setHeader("content-type", "text/html; charset=utf-8").end(PAGE);
  } else {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const page = `http://127.0.0.1:${server.address().port}/`;
// The long form of the path: TEMP can hold a short one such as RUNNER~1, which learners never see.
const temp = mkdtempSync(join(realpathSync.native(tmpdir()), "audit-check-"));

try {
  const spaced = join(temp, "測試 資料夾");
  mkdirSync(spaced);
  const zip = join(spaced, "seohelp-audit-main.zip");
  const folder = join(zip.replace(/\.zip$/, ""), "seohelp-audit-main");

  await check("a. README steps in a folder with a space and Chinese characters", async () => {
    // autocrlf would change line endings that GitHub's ZIP keeps.
    const archive = await run("git", [
      "-c", "core.autocrlf=false", "archive", "--format=zip", "--prefix=seohelp-audit-main/", `--output=${zip}`, "HEAD",
    ]);
    expect(archive.code === 0, "exit code 0", archive);
    await extract(zip);
    expectInstalled(await install(folder));
    expectReport(await cmd(`node audit.mjs ${page}`, folder));
  });

  await check("b. --lang en", async () => {
    const result = await cmd(`node audit.mjs ${page} --lang en`, folder);
    expect(result.code === 0 && /Overall score: \d+ \/ 100/.test(result.stdout), "exit code 0 and an English score", result);
  });
  await check("b. --json > report.json", async () => {
    const result = await cmd(`node audit.mjs ${page} --json > report.json`, folder);
    expect(result.code === 0, "exit code 0", result);
    const { score } = JSON.parse(readFileSync(join(folder, "report.json"), "utf8"));
    expect(typeof score === "number", `a numeric score, not ${score}`, result);
  });
  await check("b. an address in double quotes with ? and &", async () => {
    const result = await cmd(`node audit.mjs "${page}?a=1&b=2"`, folder);
    expectReport(result);
    expect(result.stdout.includes(`${page}?a=1&b=2`), "the whole address in the report", result);
  });
  await check("b. > report.txt from cmd is UTF-8", async () => {
    const result = await cmd(`node audit.mjs ${page} > report.txt`, folder);
    expect(result.code === 0, "exit code 0", result);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(join(folder, "report.txt")));
    expect(survived(text), `"${TOP_HEADING}" and "${PAGE_TEXT}" in report.txt`, { ...result, stdout: text });
  });

  await check("c. an address that cannot be reached", async () => {
    const closed = createServer();
    await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const { port } = closed.address();
    await new Promise((resolve) => closed.close(resolve));
    const result = await cmd(`node audit.mjs http://127.0.0.1:${port}/`, folder);
    expect(
      result.code === 1 && result.stderr.includes("連不上這個網站") && result.stdout === "",
      "exit code 1, the Chinese explanation and no report",
      result,
    );
  });

  let downloaded;
  await check("d. README steps with the ZIP from the README's address", async () => {
    const address = /https:\/\/\S+\.zip/.exec(readFileSync(join(root, "README.md"), "utf8"))?.[0];
    if (!address) throw new Error("README.md has no ZIP address");
    if (!readFileSync(join(root, "README.en.md"), "utf8").split(/\s+/).includes(address)) {
      throw new Error(`README.en.md does not have the ZIP address of README.md: ${address}`);
    }
    const plain = join(temp, "plain");
    mkdirSync(plain);
    const file = join(plain, "seohelp-audit-main.zip");
    let problem;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, 5_000));
      let status;
      let bytes;
      try {
        const response = await fetch(address, { signal: AbortSignal.timeout(60_000) });
        status = response.status;
        bytes = Buffer.from(await response.arrayBuffer());
      } catch (error) {
        problem = `${error.message} ${error.cause?.code ?? ""}`.trim();
        continue;
      }
      problem = networkProblem({ code: "http_error", httpStatus: status });
      if (problem) continue;
      if (status !== 200) throw new Error(`GET ${address} answered ${status}`);
      writeFileSync(file, bytes);
      break;
    }
    if (problem) skip("ZIP download", problem);
    const copy = await extract(file);
    const installed = await install(copy);
    const npmProblem = npmNetworkProblem(installed);
    if (npmProblem) skip("npm install", npmProblem);
    if (onPullRequest) expect(installed.code === 0, "exit code 0", installed);
    else expectInstalled(installed);
    downloaded = copy;
    expectDownloadedReport(await cmd(`node audit.mjs ${page}`, copy));
  });

  await check("d. node audit.mjs https://example.com in the downloaded copy", async () => {
    if (!downloaded) {
      if (failed.some((name) => name.startsWith("d."))) throw new Error("not run: there is no installed copy, see above");
      throw new Skipped("the ZIP was not downloaded and installed");
    }
    const command = "node audit.mjs https://example.com";
    let result = await cmd(command, downloaded);
    if (isDownloadedReport(result)) return;
    const rerun = await cmd(`${command} --json`, downloaded);
    let error;
    try {
      ({ error } = JSON.parse(rerun.stdout));
    } catch {
      expect(false, "JSON", rerun);
    }
    const problem = networkProblem(error);
    if (problem) skip("https://example.com", problem);
    // The rerun worked, so the first problem may have been a short network failure.
    if (!error) result = await cmd(command, downloaded);
    expectDownloadedReport(result);
  });

  const audit = `node audit.mjs ${page}`;
  for (const [name, shell, command, codePage] of [
    ["cmd, default code page", "cmd", audit],
    ["cmd after chcp 950", "cmd", `chcp 950 && ${audit}`, "950"],
    ["Windows PowerShell 5.1", "powershell", audit],
  ]) {
    await check(`e. on screen: ${name}`, async () => {
      const result = await onScreen(shell, command, folder);
      console.log(`Screen of ${name}, code page ${result.codePage}:`);
      console.log(result.stdout.split("\n").slice(0, 15).join("\n").replace(/^/gm, "  | "));
      expect(
        result.code === 0 && survived(result.stdout) && !result.stdout.includes("\uFFFD"),
        `exit code 0, "${TOP_HEADING}", "${PAGE_TEXT}" and no U+FFFD on the screen`,
        result,
      );
      expect(!codePage || result.codePage === codePage, `code page ${codePage}, not ${result.codePage}`, result);
    });
  }

  await record("f. > report-ps.txt in Windows PowerShell 5.1", async () => {
    // In a new console, because the CI runner may have changed the code page of this one.
    const result = await onScreen("powershell", `${audit} > report-ps.txt`, folder);
    expect(result.code === 0, "exit code 0", result);
    const bytes = readFileSync(join(folder, "report-ps.txt"));
    const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
    return survived(new TextDecoder(utf16 ? "utf-16le" : "utf-8").decode(bytes));
  });
  await record("f. type report.txt in cmd, code page 950", async () => {
    const result = await onScreen("cmd", "chcp 950 && type report.txt", folder);
    expect(result.code === 0 && result.codePage === "950", "exit code 0 under code page 950", result);
    return survived(result.stdout);
  });
} finally {
  server.closeAllConnections();
  server.close();
  // Not rmSync: some Node.js 22 versions fail on non-ASCII paths in it on Windows.
  await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch((error) =>
    console.log(`The temp folder could not be removed: ${error.message}`),
  );
}

console.log(failed.length > 0 ? `\n${failed.length} failed:\n${failed.join("\n")}` : "\nAll Windows checks passed or were skipped.");
process.exitCode = failed.length > 0 ? 1 : 0;
