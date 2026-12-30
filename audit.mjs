#!/usr/bin/env node
// Keep this file readable by old Node versions: it is what tells people to update.
import { existsSync } from "fs";
import { fileURLToPath } from "url";

const cli = new URL("./dist/cli.js", import.meta.url);
const version = process.versions.node.split(".").map(Number);

function stop(message) {
  console.error(message);
  process.exitCode = 1;
}

function askForInstall() {
  stop(
    "這個工具還沒安裝完成。請在這個資料夾裡執行：npm install\n" +
      "This tool is not fully installed yet. In this folder, run: npm install"
  );
}

if (version[0] < 22 || (version[0] === 22 && version[1] < 12)) {
  stop(
    "這台電腦的 Node.js 版本太舊（" + process.versions.node + "），需要 22.12 或更新的版本。\n" +
      "請安裝新版的 Node.js：https://nodejs.org ，裝好後重新打開終端機。\n" +
      "Your Node.js is too old (" + process.versions.node + "). Version 22.12 or newer is needed.\n" +
      "Please install a newer Node.js from https://nodejs.org and reopen the terminal."
  );
} else if (!existsSync(fileURLToPath(cli))) {
  askForInstall();
} else {
  [process.stdout, process.stderr].forEach(function (stream) {
    stream.on("error", function (error) {
      // The program at the other end of a pipe, such as `head`, may stop reading early.
      if (error.code !== "EPIPE") throw error;
    });
  });
  import(cli.href).then(
    function (module) {
      // Exit through exitCode, not process.exit(), which can cut off piped output.
      return module
        .main(process.argv.slice(2), {
          stdout: function (text) { process.stdout.write(text); },
          stderr: function (text) { process.stderr.write(text); }
        })
        .then(function (code) { process.exitCode = code; });
    },
    askForInstall
  );
}
