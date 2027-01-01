const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const dir = __dirname;
const scriptPath = path.join(__dirname, "..", "link-helper-plus.user.js");
const vendorDir = path.join(dir, "vendor");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LH Panel Test</title>
<style>html,body{margin:0;padding:24px;font-family:Arial,sans-serif;background:#eef2f7;color:#334155}h1{font-size:20px}.swal2-show{animation:none !important}</style>
</head>
<body>
<h1 id="heading">配置面板测试页</h1>
<script>
window.__gm = window.__gm || {};
window.__notices = [];
window.GM_getValue = (k, d) => (k in window.__gm ? window.__gm[k] : d);
window.GM_setValue = (k, v) => { window.__gm[k] = v; };
window.GM_deleteValue = (k) => { delete window.__gm[k]; };
window.GM_registerMenuCommand = (name, fn) => { window.__menu = fn; };
window.GM_notification = (opts) => { window.__notices.push(opts && opts.text); };
window.GM_addStyle = (css) => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); };
window.GM_info = { script: { name: '链接助手', icon: '', version: 'test' } };
</script>
<script src="/jquery.js"></script>
<script src="/sweetalert.js"></script>
<script src="/script"></script>
<script src="/page-test.js"></script>
</body>
</html>`;

http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:8777").pathname;
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }
  if (url === "/jquery.js") {
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(vendorDir, "jquery-4.1.0.min.js")));
  }
  if (url === "/sweetalert.js") {
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(vendorDir, "sweetalert2-11.27.2.all.min.js")));
  }
  if (url === "/script") {
    let src = fs.readFileSync(scriptPath, "utf8");
    src = src.replace("let YunDisk = {", "const YunDisk = window.__YunDisk = {");
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
    return res.end(src);
  }
  if (url === "/page-test.js") {
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
    return res.end(fs.readFileSync(path.join(dir, "test-panel.js")));
  }
  res.writeHead(404);
  res.end("Not found");
}).listen(8777, "127.0.0.1", () => console.log("LH panel test server on http://127.0.0.1:8777/"));
