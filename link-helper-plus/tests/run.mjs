#!/usr/bin/env node
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const testsDir = path.dirname(fileURLToPath(import.meta.url));

const suites = [
  { name: "核心", url: "http://127.0.0.1:8778/", resultId: "core-results" },
  { name: "纯函数", url: "http://127.0.0.1:8778/pure", resultId: "pure-results" },
  { name: "配置面板", url: "http://127.0.0.1:8777/", resultId: "test-results", array: true },
];

function findBrowser() {
  const override = process.env.CHROME_PATH || process.env.BROWSER_PATH;
  if (override) {
    if (!existsSync(override)) throw new Error(`指定的浏览器不存在：${override}`);
    return override;
  }

  const candidates = [];
  if (process.platform === "win32") {
    const programFiles = process.env.ProgramFiles || "C:\\Program Files";
    const programFilesX86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA || "";
    candidates.push(
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe")
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
    );
  } else {
    const commandNames = [
      "google-chrome",
      "google-chrome-stable",
      "chromium",
      "chromium-browser",
      "microsoft-edge",
    ];
    for (const name of commandNames) {
      for (const dir of (process.env.PATH || "").split(path.delimiter).filter(Boolean)) {
        candidates.push(path.join(dir, name));
      }
    }
  }

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error("未找到 Chrome / Chromium / Edge，请设置环境变量 CHROME_PATH 指向浏览器可执行文件");
}

function waitForUrl(url, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    let settled = false;

    const finish = (err) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve();
    };

    const attempt = () => {
      if (settled) return;
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) finish();
        else retry();
      });
      req.on("error", retry);
      req.setTimeout(1000, () => req.destroy());
    };

    const retry = () => {
      if (settled) return;
      if (Date.now() >= deadline) finish(new Error(`测试服务未就绪：${url}`));
      else setTimeout(attempt, 100);
    };

    attempt();
  });
}

function startServer(file) {
  const child = spawn(process.execPath, [path.join(testsDir, file)], {
    cwd: testsDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.output = "";
  child.stdout.on("data", (chunk) => { child.output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { child.output += chunk.toString(); });
  return child;
}

function stopServer(child) {
  if (child && child.exitCode === null) child.kill();
}

function decodeHtml(input) {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&amp;/g, "&");
}

function extractResult(html, resultId) {
  const escapedId = resultId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`<pre id="${escapedId}">([\\s\\S]*?)</pre>`));
  if (!match) throw new Error(`页面中没有找到结果节点 #${resultId}`);
  try {
    return JSON.parse(decodeHtml(match[1]));
  } catch (err) {
    throw new Error(`结果 JSON 解析失败：${err.message}`);
  }
}

function runBrowser(browser, url) {
  const profile = mkdtempSync(path.join(tmpdir(), "lh-test-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--window-size=1280,1000",
    `--user-data-dir=${profile}`,
    "--virtual-time-budget=20000",
    "--dump-dom",
    url,
  ];
  try {
    const result = spawnSync(browser, args, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: 90000,
      windowsHide: true,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`浏览器退出码 ${result.status}：${(result.stderr || "").trim().slice(0, 500)}`);
    }
    return result.stdout;
  } finally {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch {
      // Chrome 偶尔会在退出后短暂占用临时目录，忽略清理失败。
    }
  }
}

function normalizeResult(raw, isArray) {
  if (isArray) {
    if (!Array.isArray(raw)) throw new Error("面板测试结果不是数组");
    const failures = raw.filter((item) => !item.pass);
    return {
      total: raw.length,
      pass: raw.length - failures.length,
      fail: failures.length,
      failures,
    };
  }
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.tests)) {
    throw new Error("核心测试结果格式不正确");
  }
  return raw;
}

async function main() {
  const browser = findBrowser();
  let coreServer;
  let panelServer;
  const allFailures = [];
  let failed = false;

  try {
    coreServer = startServer("server-core.js");
    panelServer = startServer("server-panel.js");
    await waitForUrl("http://127.0.0.1:8778/");
    await waitForUrl("http://127.0.0.1:8777/");

    for (const suite of suites) {
      const html = runBrowser(browser, suite.url);
      const raw = extractResult(html, suite.resultId);
      const result = normalizeResult(raw, suite.array);
      const suffix = result.fail ? `，${result.fail} 失败` : "";
      console.log(`${suite.name}：${result.pass}/${result.total} 通过${suffix}`);
      if (result.fail) {
        failed = true;
        for (const failure of result.failures) {
          allFailures.push({ suite: suite.name, failure });
        }
      }
    }
  } finally {
    stopServer(coreServer);
    stopServer(panelServer);
  }

  if (failed) {
    console.log("\n失败详情：");
    for (const { suite, failure } of allFailures) {
      console.log(`- [${suite}] ${failure.name}: ${JSON.stringify(failure.detail ?? null)}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log("\n全部回归测试通过。");
}

main().catch((err) => {
  console.error(`测试运行失败：${err && err.stack ? err.stack : err}`);
  process.exitCode = 1;
});
