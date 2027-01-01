#!/usr/bin/env node
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.resolve(root, "..", "..", "link-helper-plus.user.js");
const host = "127.0.0.1";
const port = Number(process.env.PORT || 8790);

const relativeDemo = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>相对链接目标页</title><style>body{padding:24px;font:16px/1.7 system-ui,sans-serif;background:#f1f5f9;color:#1e293b}</style></head><body><h1>相对链接目标页</h1><p>如果这个页面在新标签打开，说明相对链接的新标签逻辑生效。</p></body></html>`;

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${host}:${port}`).pathname;
  if (pathname === "/relative-demo") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(relativeDemo);
    return;
  }
  if (pathname === "/link-helper-plus.user.js") {
    try {
      const src = await readFile(scriptPath);
      res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
      res.end(src);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(String(err && err.message || err));
    }
    return;
  }
  if (pathname !== "/" && pathname !== "/index.html") {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  try {
    const html = await readFile(path.join(root, "index.html"));
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(html);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(String(err && err.message || err));
  }
});

server.listen(port, host, () => {
  console.log(`Link Helper 移动端手动测试页: http://${host}:${port}/`);
  console.log(`电脑另开终端执行: adb reverse tcp:${port} tcp:${port}`);
  console.log("手机浏览器打开 http://127.0.0.1:" + port + "/ （Via 不纳入测试）");
});
