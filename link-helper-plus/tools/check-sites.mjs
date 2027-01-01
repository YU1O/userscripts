#!/usr/bin/env node
// 站点域名存活巡检
//
// 从 link-helper-plus.user.js 读取站点相关域名（SITE_DATA.sites / SITE_DATA.pans / HOST_ALIASES / CTPAN_HOSTS / CLOUDREVE_HOSTS），
// 逐个做 DNS 解析和 HTTPS 首页探测，输出「正常 / 注意 / 失败」报告。
// 只检测、只报告，不修改脚本或任何规则；域名可达不代表填码选择器仍然有效。
//
// 用法：
//   node tools/check-sites.mjs [--timeout 8000] [--concurrency 6] [--host <域名>[,<域名>...]] [--json] [--strict]

import dns from "node:dns/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = path.join(__dirname, "..", "link-helper-plus.user.js");
const MAX_REDIRECTS = 5;
const UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function parseArgs(argv) {
    const opts = { timeout: 8000, concurrency: 6, json: false, strict: false, help: false, hosts: [] };
    for (let i = 0; i < argv.length; i++) {
        let arg = argv[i];
        let inline;
        const eq = arg.indexOf("=");
        if (arg.startsWith("--") && eq > 2) {
            inline = arg.slice(eq + 1);
            arg = arg.slice(0, eq);
        }
        const takeValue = () => {
            if (inline !== undefined) return inline;
            i++;
            return argv[i];
        };

        if (arg === "--json") opts.json = true;
        else if (arg === "--strict") opts.strict = true;
        else if (arg === "-h" || arg === "--help") opts.help = true;
        else if (arg === "--timeout") opts.timeout = Number(takeValue());
        else if (arg === "--concurrency") opts.concurrency = Number(takeValue());
        else if (arg === "--host") {
            const value = takeValue();
            if (typeof value !== "string") throw new Error("--host 缺少域名");
            for (const part of value.split(",")) {
                const host = part.trim().toLowerCase();
                if (host && !opts.hosts.includes(host)) opts.hosts.push(host);
            }
        } else throw new Error(`未知参数：${argv[i]}`);
    }
    if (!Number.isFinite(opts.timeout) || opts.timeout < 1000) throw new Error("timeout 需为不小于 1000 的毫秒数");
    if (!Number.isFinite(opts.concurrency) || opts.concurrency < 1) throw new Error("concurrency 需为正整数");
    opts.concurrency = Math.floor(opts.concurrency);
    return opts;
}

// 从脚本源码中截取括号配对的字面量（跳过字符串与注释），再用 Function 求值成普通对象
function extractLiteral(source, marker, openChar, label) {
    const markerIndex = source.indexOf(marker);
    if (markerIndex < 0) throw new Error(`未能从脚本中定位 ${label}`);
    const from = markerIndex + marker.length;
    const openIndex = marker.endsWith(openChar) ? from - 1 : source.indexOf(openChar, from);
    if (openIndex < 0) throw new Error(`未能从脚本中定位 ${label} 的起始括号`);
    const closeChar = openChar === "{" ? "}" : "]";

    let depth = 0;
    for (let i = openIndex; i < source.length; i++) {
        const ch = source[i];
        const next = source[i + 1];
        if (ch === '"' || ch === "'" || ch === "`") {
            const quote = ch;
            i++;
            while (i < source.length) {
                if (source[i] === "\\") { i += 2; continue; }
                if (source[i] === quote) break;
                i++;
            }
            continue;
        }
        if (ch === "/" && next === "/") {
            i = source.indexOf("\n", i);
            if (i === -1) break;
            continue;
        }
        if (ch === "/" && next === "*") {
            i = source.indexOf("*/", i + 2) + 1;
            if (i === 0) break;
            continue;
        }
        if (ch === openChar) depth++;
        else if (ch === closeChar) {
            depth--;
            if (depth === 0) return source.slice(openIndex, i + 1);
        }
    }
    throw new Error(`未能从脚本中截取完整的 ${label}`);
}

function evaluateLiteral(text) {
    return new Function(`"use strict"; return (${text});`)();
}

function collectDomains(source) {
    const siteData = evaluateLiteral(extractLiteral(source, "const SITE_DATA = {", "{", "SITE_DATA"));
    const sites = siteData.sites || {};
    const pans = siteData.pans || [];
    const aliases = new Map(evaluateLiteral(extractLiteral(source, "HOST_ALIASES = new Map(", "[", "HOST_ALIASES")));
    const ctpanHosts = evaluateLiteral(extractLiteral(source, "CTPAN_HOSTS = new Set(", "[", "CTPAN_HOSTS"));
    const cloudreveHosts = evaluateLiteral(extractLiteral(source, "CLOUDREVE_HOSTS = new Set(", "[", "CLOUDREVE_HOSTS"));

    const domains = new Map();
    const add = (raw, role) => {
        if (typeof raw !== "string") return;
        const host = raw.trim().toLowerCase();
        if (!host) return;
        if (!domains.has(host)) domains.set(host, { host, hostname: host.replace(/:\d+$/, ""), roles: [] });
        const entry = domains.get(host);
        if (!entry.roles.includes(role)) entry.roles.push(role);
    };

    for (const key of Object.keys(sites)) {
        if (!key.includes(".")) continue; // 跳过 "cloudreve" 这类通用占位键
        add(key, "站点规则");
    }
    for (const host of pans) add(host, "免填码 pans");
    for (const [alias, target] of aliases) add(alias, `别名→${target}`);
    for (const host of ctpanHosts) add(host, "城通自定义域名");
    for (const host of cloudreveHosts) add(host, "自建网盘域名");

    return [...domains.values()];
}

const MESSAGE_CODE_RE =
    /\b(?:E[A-Z]{3,}|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_[A-Z_]+|ERR_[A-Z0-9_]+|UND_ERR_[A-Z0-9_]+)\b/;

function errorCode(err) {
    if (!err) return "UNKNOWN";
    if (err.name === "TimeoutError" || err.name === "AbortError") return "TIMEOUT";
    const cause = err.cause;
    if (cause && cause.code) return cause.code;
    if (err.code) return err.code;
    if (cause && Array.isArray(cause.errors)) {
        for (const sub of cause.errors) if (sub && sub.code) return sub.code;
    }
    const text = (cause && cause.message) || err.message || "";
    const matched = MESSAGE_CODE_RE.exec(text);
    if (matched) return matched[0];
    return text || String(err);
}

async function fetchOnce(url, timeout) {
    const res = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(timeout),
        headers: {
            "User-Agent": UA,
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        },
    });
    const status = res.status;
    const location = res.headers.get("location") || "";
    try { await res.body?.cancel(); } catch {}
    return { status, location };
}

async function probe(startUrl, timeout) {
    let url = startUrl;
    const hops = [];
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
        let res;
        try {
            res = await fetchOnce(url, timeout);
        } catch (err) {
            return { hops, url, error: errorCode(err) };
        }
        hops.push({ url, status: res.status });
        if (res.status >= 300 && res.status < 400 && res.location) {
            if (i === MAX_REDIRECTS) return { hops, url, status: res.status, tooMany: true, nextLocation: res.location };
            let next;
            try {
                next = new URL(res.location, url);
            } catch {
                return { hops, url, status: res.status, badLocation: res.location };
            }
            if (next.protocol !== "http:" && next.protocol !== "https:") {
                return { hops, url, status: res.status, badLocation: res.location };
            }
            url = next.href;
            continue;
        }
        return { hops, url, status: res.status };
    }
    return { hops, url, error: "TOO_MANY_REDIRECTS" };
}

async function checkOne(entry, timeout) {
    const result = {
        host: entry.host,
        roles: entry.roles,
        level: "fail",
        dns: "",
        addresses: [],
        http: "",
        finalUrl: "",
        detail: "",
    };

    try {
        const addrs = await dns.lookup(entry.hostname, { all: true });
        result.dns = "OK";
        result.addresses = [...new Set(addrs.map((a) => a.address))];
    } catch (err) {
        result.dns = errorCode(err);
        result.detail = "DNS 解析失败";
        return result;
    }

    let probed = await probe(`https://${entry.host}/`, timeout);
    let schemeNote = "";
    let httpsError = "";

    if (probed.error) {
        httpsError = probed.error;
        const fallback = await probe(`http://${entry.host}/`, timeout);
        if (fallback.error) {
            result.http = "-";
            if (httpsError === "TIMEOUT" || fallback.error === "TIMEOUT") {
                // 域名能解析但连接超时：可能是本机网络/代理限制，也可能是站点故障，交给人工判断
                result.level = "warn";
                result.detail = `连接超时（HTTPS: ${httpsError}；HTTP: ${fallback.error}），可能受网络环境限制或站点故障，需人工确认`;
            } else {
                result.detail = `无法连接（HTTPS: ${httpsError}；HTTP: ${fallback.error}）`;
            }
            return result;
        }
        probed = fallback;
        schemeNote = `HTTPS 失败（${httpsError}），HTTP 可达`;
    }

    const hopCount = probed.hops.length - 1;
    result.http = String(probed.status) + (hopCount > 0 ? `（${hopCount} 跳）` : "");
    result.finalUrl = probed.url;
    let finalHost = entry.host;
    try { finalHost = new URL(probed.url).host.toLowerCase(); } catch {}

    const notes = [];
    if (schemeNote) notes.push(schemeNote);

    if (probed.tooMany) {
        result.level = "warn";
        let nextTarget = "";
        if (probed.nextLocation) {
            try { nextTarget = new URL(probed.nextLocation, probed.url).host.toLowerCase(); } catch {}
        }
        notes.push(`重定向超过 ${MAX_REDIRECTS} 次${nextTarget ? `，下一个目标是 ${nextTarget}` : ""}`);
    } else if (probed.badLocation) {
        result.level = "warn";
        notes.push(`重定向目标无法识别：${probed.badLocation}`);
    } else if (probed.status >= 500) {
        result.level = "warn";
        notes.push("HTTP 5xx，可能临时故障或维护");
    } else if (probed.status >= 400) {
        result.level = "warn";
        notes.push("HTTP 4xx，站点可达但首页被拒绝（可能需要登录或触发风控）");
    } else if (finalHost !== entry.host) {
        result.level = "warn";
        notes.push(`重定向到 ${finalHost}`);
    } else {
        result.level = "ok";
    }

    result.detail = notes.length ? notes.join("；") : "—";
    return result;
}

const LEVEL_LABEL = { ok: "正常", warn: "注意", fail: "失败" };
const LEVEL_RANK = { fail: 0, warn: 1, ok: 2 };

function displayWidth(str) {
    let width = 0;
    for (const ch of String(str)) {
        width += /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(ch) ? 2 : 1;
    }
    return width;
}

function padRight(str, width) {
    return str + " ".repeat(Math.max(0, width - displayWidth(str)));
}

function renderTable(results) {
    const header = ["状态", "域名", "来源", "DNS", "HTTP", "说明"];
    const rows = results.map((r) => [
        LEVEL_LABEL[r.level],
        r.host,
        r.roles.join("、"),
        r.dns,
        r.http || "-",
        r.detail,
    ]);
    const widths = header.map((h, i) => Math.max(displayWidth(h), ...rows.map((row) => displayWidth(row[i]))));
    const lines = [];
    const renderRow = (cells) => cells.map((c, i) => padRight(c, widths[i])).join("  ").trimEnd();
    lines.push(renderRow(header));
    lines.push(widths.map((w) => "─".repeat(w)).join("  "));
    for (const row of rows) lines.push(renderRow(row));
    return lines.join("\n");
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
        console.log("用法：node tools/check-sites.mjs [选项]");
        console.log("  --timeout <毫秒>       单次请求超时（默认 8000，最小 1000）");
        console.log("  --concurrency <数量>   并发数（默认 6）");
        console.log("  --host <域名,...>      只检查指定域名，可重复传参或用逗号分隔");
        console.log("  --json                 输出 JSON");
        console.log("  --strict               存在「失败」时以退出码 1 结束");
        console.log("  -h, --help             显示本帮助");
        return;
    }

    const source = readFileSync(SCRIPT_PATH, "utf8");
    let entries = collectDomains(source);
    if (opts.hosts.length) {
        const wanted = new Set(opts.hosts);
        const filtered = entries.filter((entry) => wanted.has(entry.host));
        const matched = new Set(filtered.map((entry) => entry.host));
        const missing = opts.hosts.filter((host) => !matched.has(host));
        if (missing.length) console.error(`未在脚本站点数据中找到：${missing.join("、")}`);
        entries = filtered;
        if (!entries.length) {
            console.error("没有匹配 --host 的域名，已退出");
            process.exitCode = 1;
            return;
        }
    }
    if (!entries.length) throw new Error("没有从脚本里读到任何域名");

    const results = new Array(entries.length);
    let cursor = 0;
    const workerCount = Math.min(opts.concurrency, entries.length);
    await Promise.all(
        Array.from({ length: workerCount }, async () => {
            while (true) {
                const index = cursor++;
                if (index >= entries.length) break;
                results[index] = await checkOne(entries[index], opts.timeout);
            }
        })
    );

    const summary = {
        total: results.length,
        ok: results.filter((r) => r.level === "ok").length,
        warn: results.filter((r) => r.level === "warn").length,
        fail: results.filter((r) => r.level === "fail").length,
    };

    if (opts.json) {
        console.log(JSON.stringify({ summary, results }, null, 2));
    } else {
        const sorted = [...results].sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level]);
        console.log(`站点域名存活巡检（link-helper-plus.user.js）`);
        console.log(`共 ${summary.total} 个域名，超时 ${opts.timeout}ms，并发 ${workerCount}\n`);
        console.log(renderTable(sorted));
        console.log(`\n汇总：正常 ${summary.ok}，注意 ${summary.warn}，失败 ${summary.fail}`);
        console.log("注：HOST_RULES 中的正则别名域名无法自动枚举，不在巡检范围；域名可达不代表填码选择器仍然有效。");
    }

    if (opts.strict && summary.fail > 0) process.exitCode = 1;
}

main().catch((err) => {
    console.error(`巡检出错：${err.message}`);
    process.exitCode = 1;
});
