// ==UserScript==
// @name            链接助手
// @namespace       https://github.com/YU1O/userscripts/tree/main/link-helper-plus
// @homepageURL     https://github.com/YU1O/userscripts/tree/main/link-helper-plus
// @include         *
// @version         3.2.6
// @author          一个北七, YU1O
// @run-at          document-body
// @description     基于 一个北七 的「链接助手」V2.0.2 重写精简：支持全网主流网盘和小众网盘自动填写密码；文本转链接；移除链接重定向；新标签打开链接
// @icon            https://cdn.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/icon.png?v=3.2.3
// @compatible      chrome 90+
// @compatible      firefox 90+
// @compatible      edge Latest
// @noframes
// @license         GPL-3.0 License
// @exclude         *://www.kdocs.cn/p/*
// @exclude         *://docs.google.com/document/d/*
// @exclude         *://www.notion.so/*
// @exclude         *://www.wolai.com/*
// @exclude         *://www.yuque.com/*/edit
// @exclude         *://*.cqaso.com/*
// @exclude         *://xiezuocat.com/#/doc/*
// @exclude         *://mail.*
// @grant           GM_registerMenuCommand
// @grant           GM_notification
// @grant           GM_info
// @grant           GM_setValue
// @grant           GM_getValue
// @grant           GM_deleteValue
// @grant           GM_addStyle
// @require         https://cdn.jsdelivr.net/npm/jquery@4.1.0/dist/jquery.min.js
// @require         https://cdn.jsdelivr.net/npm/sweetalert2@11.27.2/dist/sweetalert2.all.min.js
// @updateURL       https://cdn.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/link-helper-plus.user.js
// @downloadURL     https://cdn.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/link-helper-plus.user.js
// ==/UserScript==

$(function () {
    "use strict";

    const scriptInfo = GM_info.script,
        locHost = location.host,
        locHref = location.href,
        locPath = location.pathname;

    let t = {
        showNotice(msg) {
            GM_notification({
                text: msg,
                title: scriptInfo.name,
                image: scriptInfo.icon,
                highlight: false,
                silent: false,
                timeout: 1500,
            });
        },
        
        clog() {
            console.group("[链接助手]");
            let log = (locHost === "cloud.189.cn" || locHost === "pan.xunlei.com")
                ? console.dir.bind(console)
                : console.log.bind(console);

            for (let m of arguments) {
                if (void 0 !== m) log(m);
            }
            console.groupEnd();
        },

        get(name, def) {
            return GM_getValue(name, def);
        },

        set(name, value) {
            GM_setValue(name, value);
        },

        delete(name) {
            GM_deleteValue(name);
        },

        registerMenu(title, func) {
            return GM_registerMenuCommand(title, func);
        },

        http(link, s = false) {
            return link.startsWith("http")
                ? link
                : link.startsWith("//")
                ? "https:" + link
                : (s ? "https://" : "http://") + link;
        },

        safeDecode(s) {
            try {
                return decodeURIComponent(s);
            } catch (e) {
                return s;
            }
        },

        title(a, mark="") {
            let href = t.safeDecode(a.href);
            if (a.title)
                a.title += "\n" + mark + href;
            else a.title = mark + href;
        },
        
        hashcode(l=location) {
            return l.hash.slice(1);
        },
        
        search(l=location, p = ["password", "pwd"]) {
            let names = Array.isArray(p) ? p : [p],
                params = new URLSearchParams(l.search);
            for (let name of names) {
                if (params.has(name))
                    return params.get(name);
            }
            return "";
        },
    };

    // ===== 配置项集中定义 =====
    // 用户配置统一通过 cfg 读写，默认值只在这里维护；
    // 网盘站点自身的提取码缓存（site.store）仍用 t.get/t.set 直接读写。
    const CONFIG_DEFAULTS = {
        excludeAll: false,
        excludeHosts: [],
        textLength: 500,
        autoClickAll: false,
        autoClickHosts: [],
        autoClickSites: [],
        isAddBlank: true,
        relative: false,
        defaultTargetSites: [],
        ctpanHosts: [],
        cloudreveHosts: [],
    };
    const cfg = {
        get(name) {
            let def = CONFIG_DEFAULTS[name];
            return t.get(name, Array.isArray(def) ? def.slice() : def);
        },
        set(name, value) {
            t.set(name, value);
        },
        delete(name) {
            t.delete(name);
        },
    };

    // ===== 站点匹配规则 =====
    const MAX_SCAN_NODES = 500,
        MAX_SCAN_CHARS = 200000,
        SKIP_SCAN_TAGS = new Set(["script", "style", "noscript", "template"]),
        SKIP_SCAN_SELECTOR = "script, style, noscript, template",
        HOST_RULES = [
            [/^yun\.baidu\.com$/, "pan.baidu.com"],
            [/^(?:www\.)?123pan\.com$/, "www.123pan.com"],
            [/^(?:www\.)?123pan\.cn$/, "www.123pan.com"],
            [/^(?:www\.)?123(?:245|254|278|294|624|641|684|842|860|865|912|952|957)\.com$/, "www.123pan.com"],
            [/(?:^|\.)share\.123pan\.cn$/, "www.123pan.com"],
            [/^(?:www\.)?(?:alipan|aliyundrive)\.com$/, "www.alipan.com"],
            [/^(?:www\.)?(?:yun|caiyun)\.139\.com$/, "yun.139.com"],
            [/(?:^|\.)lanzou(?:[eijlpqtvwxy])?\.com$/, "lanzou.com"],
            [/^(?:[a-z]\d{3}|\d{3}[a-z]|t00y|\w+\.(?:ctfile|pipipan))\.com$|^ctfile\.\w+\.cn$/, "ctfile.com"],
            [/^ct\.\w+\.(?:com|me|org)$/, "ctfile.com"],
            [/^[\w-]+-my\.sharepoint\.(?:com|cn)$/, "my.sharepoint.com"],
            [/^(?:[a-z\d]+\.link\.)?(?:www\.)?yunpan\.(?:360\.cn|cn|com)$/, "yunpan.360.cn"],
            [/^(?:www\.)?115cdn\.com$/, "115.com"],
        ],
        CTPAN_HOSTS = new Set(["dw.yxssp.com", "down.sxpdf.com", "pd.ggtrj.com", "72k.us"]),
        CLOUDREVE_HOSTS = new Set(["cloud.qingstore.cn", "cncncloud.com", "pan.bilnn.com", "drive.dnxshare.cn", "pan.mba", "www.naikuai.cn"]),
        HOST_ALIASES = new Map([
            ["1drv.ms", "onedrive.live.com"],
            ["alywp.net", "www.alipan.com"],
            ["www.yun.cn", "drive.uc.cn"],
            ["yun.cn", "drive.uc.cn"],
            ["guangyapan.com", "www.guangyapan.com"],
        ]);

    let host_suffix = "(?:com|cn|org|net|info|tv|cc|gov|edu|nz|me|io|ke|im|top|xyz|app|moe|in|pw|one|co|ml|art|vip|cam|fun|biz|name|pro|mobi|asia|site|tech|online|club|shop|store|blog|cloud|host|space|press|live|news|media|work|life|world|dev|design|video|music|games)\\b",
        http_re_str = "(?:https?:\\/\\/|www\\.)[-\\w_.~/=?&#%+:!*@]+|(?<!@)(?:\\w[-\\w._]*\\." + host_suffix + ")(?:\\/[-\\w_.~/=?&#%+:!*@\\u4e00-\\u9fa5]*)?",
        bdpan_re_str = "(?:\\/?s)?\\/[-\\w_]{23}|(?:\\/?s)?\\/\\w{6,8}",
        email_re_str = "(?<![.@])\\w(?:[-\\w._])+@\\w[-\\w._]+\\." + host_suffix,
        ed2k_re_str = "ed2k:\\/\\/\\|file\\|[^\\|]+\\|\\d+\\|\\w{32}\\|(?:h=\\w{32}\\|)?\\/",
        magnet_re_str = "(magnet:\\?xt=urn:btih:(?:[a-fA-F0-9]{40}|[a-zA-Z2-7]{32}))",
        magnet_suffix = "(?:&[^\\s，。；：！？、）】》]+)?",
        base64_re_str = "(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{4}|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{2}==)",
        thunder_re_str = "thunder:\\/\\/" + base64_re_str,
        url_regexp = new RegExp("\\b" + ed2k_re_str +
                            "|" + email_re_str +
                            "|" + http_re_str +
                            "|" + thunder_re_str +
                            (locHost === "tieba.baidu.com" ? ("|" + bdpan_re_str ) : "") +
                            "|" + magnet_re_str + magnet_suffix
                            , "i");

    // ===== 链接核心模块（纯逻辑，不直接操作 DOM） =====
    const LinkCore = (() => {
        const FORBIDDEN_TEXT_PREFIXES = ["flashget://", "qqdl://", "tg://", "ss://", "ssr://", "vmess://", "trojan://", "115://", "aliyunpan://", "bdpan://", "BDLINK"],
            LINK_TEXT_KEYWORDS = [
                "jump.bdimg.com/safecheck/index?url=",
                "jump2.bdimg.com/safecheck/index?url=",
                "iphone.myzaker.com/zaker/link.php?pk=",
                "www.coolapp.wang/goto/",
            ],
            REDIRECT_EXCLUDES = [
                "v.qq.com",
                "v.youku.com",
                "blog.csdn.net",
                "cloud.tencent.com",
                "translate.google.com",
                "domains.live.com",
                "www.iconfont.cn",
                "www.kdocs.cn",
                "help.aliyun.com",
                "service.weibo.com",
                "zhannei.baidu.com",
                "pc.woozooo.com",
                "play.google.com",
                "nimg.ws.126.net",
                "iapk.cc",
                "www.microsofttranslator.com",
                "whois.chinaz.com",
                "yandex.com",
                "lixian.vip.xunlei.com",
                "fanyi.baidu.com",
                "lanjing.jd.com",
                "image.baidu.com",
                "detail.1688.com",
                "api.",
                "passport.",
                "www.360kuai.com",
                "zhidao.baidu.com",
                "image.",
                "img.",
                "pic.",
            ];

        const exactCodeReCache = new Map(),
            scanCodeReCache = new Map(),
            hashCodeReCache = new Map(),
            otherMatcherCache = new Map();

        function getExactCodeRe(regStr) {
            let re = exactCodeReCache.get(regStr);
            if (!re) {
                re = new RegExp("^(?:" + regStr + ")$", "i");
                exactCodeReCache.set(regStr, re);
            }
            return re;
        }

        function getScanCodeRe(regStr) {
            let re = scanCodeReCache.get(regStr);
            if (!re) {
                re = new RegExp(
                    "\\s*(?:提[取示]|访问|查阅|取件|(?<!解压)(?<!解壓)(?<!压缩)(?<!壓縮)密\\s*|口令|艾|Extracted-code|key|password|pwd)[码碼]?(?:--)?[】\\])）]?\\s*[\\u4e00-\\u9fa5]?[:： （(是为]?\\s*(" +
                        regStr +
                        ")|^[码碼]?[】\\])）]?\\s*[:：【\\[ （(]*\\s*(" +
                        regStr +
                        ")[】\\])）]?" + "$",
                    "i"
                );
                scanCodeReCache.set(regStr, re);
            }
            return re;
        }

        function getHashCodeRe(regStr) {
            let re = hashCodeReCache.get(regStr);
            if (!re) {
                re = new RegExp("#(" + regStr + ")");
                hashCodeReCache.set(regStr, re);
            }
            return re;
        }

        function getOtherMatchers(mapped, sites) {
            let other = otherMatcherCache.get(mapped);
            if (!other) {
                other = Object.keys(sites).filter(s => s !== mapped);
                if (mapped !== "lanzou.com")
                    other.push(/lanzou(?:[eijlpqtvwxy])?\.com/i);
                if (mapped !== "ctfile.com")
                    other.push(/(?:[a-z]\d{3}|\d{3}[a-z]|t00y)\.com|\.ctfile\.com/i);
                otherMatcherCache.set(mapped, other);
            }
            return other;
        }

        function findExactCode(candidates, regStr) {
            let re = getExactCodeRe(regStr);
            return candidates.find(c => c && re.test(c));
        }

        function matchScanCode(text, regStr) {
            let code = getScanCodeRe(regStr).exec(text);
            if (code && (/^http/.test(code[1]) || /^http/.test(code[2])))
                return null;
            return code;
        }

        function matchHashCode(hash, regStr) {
            return t.safeDecode(hash).match(getHashCodeRe(regStr));
        }

        function parseSelectedTextCode(text, regStr) {
            if (typeof text !== "string") return null;
            let selected = text.trim();
            if (!selected) return null;
            if (getExactCodeRe(regStr).test(selected)) return selected;
            let matched = matchScanCode(selected, regStr);
            return matched ? matched[1] || matched[2] : null;
        }

        function trimTrailingPunct(str) {
            let prev;
            do {
                prev = str;
                str = str.replace(/[.,;:!?，。；：！？、]+$/u, "");
                if (/[)\]】》）]$/.test(str)) {
                    let opens = (str.match(/[(\[【《（]/g) || []).length,
                        closes = (str.match(/[)\]】》）]/g) || []).length;
                    if (closes > opens)
                        str = str.slice(0, -1);
                }
            } while (str !== prev);
            return str;
        }

        function canConvertText(text, ancestorText, maxLength) {
            return !FORBIDDEN_TEXT_PREFIXES.some(p => text.includes(p)) &&
                ![/SHA-?(1|256)/i, /MD-?5/i].some(e => e.test(ancestorText)) &&
                text.length < maxLength;
        }

        function parseTextLink(token) {
            if (token.includes("@") && !token.match(/^https?:\/\/|\/@?|^magnet:/i)) {
                return { attrs: { class: "text2Link", href: "mailto:" + token }, isMail: true };
            }
            if (/^https?:\/\//i.test(token)) {
                return { attrs: { href: token, target: "_blank" }, isMail: false };
            }
            if (/^thunder:\/\//i.test(token)) {
                return { attrs: { href: token, title: "使用迅雷下载" }, isMail: false };
            }
            if (/^ed2k:\/\//i.test(token)) {
                return { attrs: { href: token, title: "使用BT软件下载" }, isMail: false };
            }
            if (/^magnet:\?xt=urn:btih:/i.test(token)) {
                return {
                    attrs: {
                        href: "magnet:?xt=urn:btih:" + token.replace(/^magnet:\?xt=urn:btih:/i, ""),
                        title: "使用BT软件下载"
                    },
                    isMail: false
                };
            }
            if (/^(?:\/?s)?\/[\w\-_]{23}$|^(?:\/?s)?\/\w{7,8}$/.test(token)) {
                return {
                    attrs: {
                        href: "https://pan.baidu.com/s/" + token.replace(/^(?:\/?s)?\//, ""),
                        target: "_blank"
                    },
                    isMail: false
                };
            }
            return { attrs: { href: "https://" + token, target: "_blank" }, isMail: false };
        }

        function mapHost(host, ctpanHosts, cloudreveHosts) {
            for (let [re, target] of HOST_RULES)
                if (re.test(host))
                    return target;

            if (CTPAN_HOSTS.has(host) || ctpanHosts.includes(host))
                return "ctfile.com";
            if (CLOUDREVE_HOSTS.has(host) || cloudreveHosts.includes(host))
                return "cloudreve";

            return HOST_ALIASES.get(host) || host;
        }

        function isLinkTextHref(href) {
            return LINK_TEXT_KEYWORDS.some(k => href.includes(k));
        }

        function sanitizeRedirectUrl(input) {
            if (typeof input !== "string") return null;
            let raw = input.trim();
            if (!raw) return null;
            try {
                let url = new URL(raw);
                if (url.protocol !== "http:" && url.protocol !== "https:") return null;
                return url.href;
            } catch (err) {
                return null;
            }
        }

        function cleanRedirect({ href, textContent, host, currentHref }) {
            if (["login", "logout", "signin", "signup", "signout", "auth", "oauth", "translate.google.com", "/images/"].some(k => href.includes(k))
                || /登录|登入|登出|退出|注册|login|logout|signin|signup|signout/i.test(textContent)
                || REDIRECT_EXCLUDES.some((s) => host.includes(s))
            ) return null;

            let reg = new RegExp("^((?:http|https|\\/|\\%2F)(?:.*?[?&].+?=|.*?[?&]))(" + http_re_str + ")", "i"),
                decodedHref = t.safeDecode(href),
                result = reg.exec(decodedHref);
            if (!result) {
                let decodedTwice = t.safeDecode(decodedHref);
                if (decodedTwice !== decodedHref)
                    result = reg.exec(decodedTwice);
            }
            if (result) {
                let temp = t.safeDecode(
                    t.safeDecode(result[2])
                ).replace(/https?:\/\//, "");
                if (!t.safeDecode(currentHref).replace(/https?:\/\//, "").includes(temp.split("&")[0])) {
                    if (!/t\d+\.html/i.test(temp)) {
                        let nextHref = t.safeDecode(
                            t.safeDecode(
                                t.http(result[2])
                            )
                        );
                        if ((!nextHref.includes("?") && nextHref.includes("&")) || host.includes("google.com"))
                            nextHref = nextHref.split("&")[0];
                        else nextHref = nextHref.replace(/______/g, ".");
                        nextHref = sanitizeRedirectUrl(nextHref);
                        if (nextHref) return { changed: true, href: nextHref, mark: "【净化】" };
                        return null;
                    }
                    return { changed: false };
                }
                return null;
            } else {
                reg = new RegExp("((?:http|https|\\/|\\%2F)(?:.*[?&].+?=|.*[?&]|.*\\/(?:go|goto|link)\\/))(" + base64_re_str + ")", "i");
                result = reg.exec(decodedHref);
                if (result) {
                    try {
                        let temp = new TextDecoder().decode(
                            Uint8Array.from(atob(result[2]), c => c.charCodeAt(0))
                        );
                        if (temp.match("^" + http_re_str + "$")) {
                            let nextHref = sanitizeRedirectUrl(temp);
                            if (nextHref) return { changed: true, href: nextHref, mark: "【Base64】" };
                        }
                    } catch (err) {}
                }
            }
            return null;
        }

        function shouldAddBlankTarget({ href, target, innerText, rel, className, rawHref, isRootHref, isDefaultSite, isAddBlank, relative, isAmazonHost }) {
            if (!isAddBlank || isDefaultSite) return false;
            let result =
                href == "" || target == "_blank" ||
                /javascript[\w:;()]+/.test(href) ||
                /\/\w+-\d+-\d+\.html|.+page\/\d+|category-\d+_?\d*/.test(
                    href
                ) ||
                /[前后後上下首末].+[页頁篇张張]|^\.*\s*\d+\s*\.*$|^next$|^previous$|^[＜＞]$/i.test(
                    innerText
                ) ||
                rel === "prev" || rel === "next" ||
                (typeof className === "string" && ["prev", "next", "nxt"].some((r) => className.includes(r))) ||
                isRootHref ||
                /^#/.test(rawHref) ||
                href.endsWith(".user.js");
            if (!relative && !isAmazonHost)
                result = result || !/^(?:https?:|\/\/).+/.test(rawHref);
            return !result;
        }

        return {
            trimTrailingPunct,
            canConvertText,
            parseTextLink,
            mapHost,
            isLinkTextHref,
            sanitizeRedirectUrl,
            cleanRedirect,
            shouldAddBlankTarget,
            getExactCodeRe,
            getScanCodeRe,
            getHashCodeRe,
            getOtherMatchers,
            findExactCode,
            matchScanCode,
            matchHashCode,
            parseSelectedTextCode,
        };
    })();
    
    // ===== 站点与自动打开域名数据 =====
    const SITE_DATA = {
        sites: {
            "pan.baidu.com": {
                // 百度云（含企业版验证页）
                inputSelector: "#accessCode",
                buttonSelector: "#submitBtn, .verify-submit",
                regStr: "[a-z\\d]{4}",
                redirect: { pathname: {"/wap/": "/share/"} },
            },

            "cloud.189.cn": {
                // 天翼云
                inputSelector: "#code_txt",
                buttonSelector: "a.btn-primary",
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                inputEvent: true,
                checkError: true,
            },
            
            "h5.cloud.189.cn": {
                // 手机天翼云
                inputSelector: "input.access-code-input",
                buttonSelector: "div.button",
                regStr: "[a-z\\d]{4}",
                timeout: 100,
                password: true,
                inputEvent: true,
                redirect: { href: {"h5.cloud.189.cn/share.html#/t/": "cloud.189.cn/web/share?code="} },
            },

            "lanzou.com": {
                // 蓝奏云
                inputSelector: "#pwd",
                buttonSelector: "#sub, .passwddiv-btn",
                regStr: "[a-z\\d]{2,10}|-{4}",
            },

            "ctfile.com": {
                // 城通网盘
                inputSelector: "#ct-passcode, #passcode",
                buttonSelector: 'button.ct-button-primary, button[type="submit"], button.btn-primary',
                regStr: "[a-z\\d]{4,6}",
                timeout: 500,
            },

            "pan.xunlei.com": {
                // 迅雷云盘
                inputSelector: "#__nuxt input.td-input__inner",
                buttonSelector: "#__nuxt button.td-button",
                regStr: "[a-z\\d]{4}",
                timeout: 1200,
                password: true,
                searchPath: true,
                inputEvent: true,
            },

            "share.weiyun.com": {
                // 微云
                inputSelector: "input.input-txt",
                buttonSelector: "button.btn-main",
                regStr: "[a-z\\d]{4,6}",
                timeout: 500,
                inputEvent: true,
            },

            "115.com": {
                // 115网盘
                inputSelector: 'input[placeholder="请输入访问码"]',
                buttonSelector: "button.w-full.py-3",
                regStr: "[a-z\\d]{4}",
                timeout: 800,
                password: true,
            },

            "yun.139.com": {
                // 中国移动云盘（原和彩云）
                inputSelector: 'input[placeholder="请输入提取码"]',
                buttonSelector: "a.btn-token",
                regStr: "[a-z\\d]{4}",
                timeout: 100,
                clickTimeout: 10,
                inputEvent: true,
                store: true,
            },

            "cloudreve": {
                // Cloudreve 自建网盘（通用，对应 cloudreveHosts）
                inputSelector: "#pwd",
                buttonSelector: "button.MuiButton-root",
                regStr: "\\w+\\.\\w+\\.\\w+|[a-z\\d]{3,8}",
                timeout: 500,
                password: true,
                cleanHash: true,
            },
            
            "www.jianguoyun.com": {
                // 坚果云
                inputSelector: "#access-pwd",
                buttonSelector: "button.action-button",
                regStr: "[a-z\\d]{4,16}",
            },
            
            "yunpan.360.cn": {
                // 360安全云盘
                inputSelector: "input.pwd-input",
                buttonSelector: "input.submit-btn",
                regStr: "[a-z\\d]{4}",
            },
            
            "pan-yz.chaoxing.com": {
                // 超星云盘
                inputSelector: "input.tqInp",
                buttonSelector: "a.blueBgBtn",
                regStr: "[a-z\\d]{6}",
            },
            
            "my.sharepoint.com": {
                // SharePoint
                inputSelector: '#txtPassword',
                buttonSelector: "#btnSubmitPassword",
                regStr: "[a-z\\d]{3,5}",
                password: true,
            },

            "onedrive.live.com": {
                // OneDrive
                inputSelector: 'input[type="password"]',
                buttonSelector: "button.od-Button--primary",
                regStr: "[a-z\\d]{3,7}",
                store: true,
                inputEvent: true,
                timeout: 5000,
            },
            
            "www.alipan.com": {
                // 阿里云盘
                inputSelector: 'input[placeholder="请输入提取码"]',
                buttonSelector: 'button[type="submit"]',
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                react: true,
            },

            "pan.quark.cn": {
                // 夸克网盘
                inputSelector: 'input[placeholder^="请输入提取码"]',
                buttonSelector: 'button[class*="ShareReceivePC--submit-btn"]',
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                react: true,
                password: "pwd",
            },

            "drive.uc.cn": {
                // UC网盘
                inputSelector: 'input[placeholder^="请输入提取码"]',
                buttonSelector: "div.btn-commit",
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                react: true,
                store: true,
            },

            "share.feijipan.com": {
                // 小飞机网盘
                inputSelector: 'input[placeholder="请输入提取码"]',
                buttonSelector: "button.code-checkbefore",
                regStr: "[a-z\\d]{4}",
                timeout: 800,
                inputEvent: true,
                password: "code",
            },

            "www.guangyapan.com": {
                // 光鸭云盘
                inputSelector: 'input[placeholder^="请输入提取码"]',
                buttonSelector: "button.swangpan-button--block",
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                react: true,
                password: "code",
            },

            "pan.wo.cn": {
                // 联通云盘
                inputSelector: 'input[placeholder^="请输入提取码"]',
                buttonSelector: "div.s-button",
                regStr: "[a-z\\d]{4}",
                timeout: 800,
                inputEvent: true,
                store: true,
            },

            "www.123pan.com": {
                // 123云盘
                inputSelector: 'input[placeholder="请输入提取码"]',
                buttonSelector: "button.submitCode",
                regStr: "[a-z\\d]{4}",
                timeout: 1000,
                react: true,
                password: "pwd",
            },

            "bhpan.buaa.edu.cn": {
                // 北航云盘
                inputSelector: ".password-input",
                buttonSelector: ".button",
                regStr: "\\w{4,8}",
            },
        },
        
        pans: [
            "disk.yandex.com", // YandexDisk
            "yadi.sk", // YandexDisk
            "www.mediafire.com", // MediaFire
            "drive.google.com", // GoogleDrive
            "down.52pojie.cn", // 爱盘
            "www.androiddownload.net",
            "www.dropbox.com", // Dropbox
            "www.kdocs.cn", // 金山文档
            "pan.bitqiu.com", // 比特球云盘
            "www.fangcloud.com", // 亿方云
            "www.yuque.com", // 语雀
            "shimo.im", // 石墨文档
            "www.showdoc.com.cn", // ShowDoc
            "mypikpak.com", // PikPak
            "www.mypikpak.com", // PikPak
            "terabox.com", // TeraBox
            "www.terabox.com", // TeraBox
            "terabox.app", // TeraBox
            "www.terabox.app", // TeraBox
            "1024terabox.com", // TeraBox
            "www.1024terabox.com", // TeraBox
            "1024tera.com", // TeraBox
            "www.1024tera.com", // TeraBox
            "teraboxshare.com", // TeraBox
            "www.teraboxshare.com", // TeraBox
            "teraboxlink.com", // TeraBox
            "www.teraboxlink.com", // TeraBox
            "terasharelink.com", // TeraBox
            "www.terasharelink.com", // TeraBox
            "terafileshare.com", // TeraBox
            "www.terafileshare.com", // TeraBox
        ],
    };

    // ===== 网盘自动填码逻辑 =====
    let YunDisk = {
        sites: SITE_DATA.sites,
        pans: SITE_DATA.pans,

        mapHost(host) {
            return LinkCore.mapHost(host, cfg.get("ctpanHosts"), cfg.get("cloudreveHosts"));
        },

        redirect(a, d) {
            if (d) {
                for (let k in d) {
                    for (let v in d[k])
                        a[k] = a[k].replace(v, d[k][v]);
                }
            }
        },

        autoFill(host) {
            let site = this.sites[host];
            // 百度云文档
            if (host === "pan.baidu.com" && locPath.startsWith("/doc/share/"))
                site = {
                    inputSelector: "input.u-input__inner",
                    buttonSelector: "div.dialog-footer button.u-btn.u-btn--primary",
                    regStr: "[a-z\\d]{4}",
                    inputEvent: true,
                    timeout: 500,
                    clickTimeout: 10,
                };
            
            // 自动填写密码
            if (!site.inputSelector) {
                t.clog("无需填写密码!");
                return;
            }

            const retryInterval = 300,
                maxWait = 10000;
            let startedAt = 0,
                stopped = false;

            function start() {
                if (stopped) return;
                if (!startedAt) startedAt = Date.now();
                let state = fillOnce();
                if (state === "retry") {
                    if (Date.now() - startedAt >= maxWait) {
                        stopped = true;
                        t.clog("未找到密码输入框!");
                    } else {
                        setTimeout(start, retryInterval);
                    }
                } else if (state === "done" || state === "stop") {
                    stopped = true;
                }
            }

            if (site.timeout) setTimeout(start, site.timeout);
            else start();

            function fillOnce() {
                if (site.checkError && $("div.error-content:visible").length)
                    return "stop";
                let input = $(site.inputSelector + ":visible"),
                    button = $(site.buttonSelector);
                function click() {
                    if (site.clickTimeout)
                        setTimeout(() => {
                            button = $(site.buttonSelector);
                            if (button[0]) button[0].click();
                        }, site.clickTimeout);
                    else if (button[0]) button[0].click();
                }

                let pwdParam = typeof site.password === "string" ? site.password : "password",
                    candidates = [t.search(location, ["password", "pwd", pwdParam]), t.safeDecode(t.hashcode())];
                if (site.store) candidates.unshift(t.get(host, false));
                let code = LinkCore.findExactCode(candidates, site.regStr);
                if (!code) {
                    if (!input.length)
                        t.clog("无需填写密码!");
                    else if (candidates.some(c => c))
                        t.clog("未找到合适的提取码!");
                    else
                        t.clog("未找到提取码!");
                    return "stop";
                }

                if (!input.length)
                    return "retry";

                if (site.inputEvent) {
                    let tid = setInterval(() => {
                        input.val(code);
                        if (input.val() !== "") {
                            if (typeof InputEvent !== "undefined") {
                                input[0].dispatchEvent(
                                    new InputEvent("input", {bubbles: true})
                                );
                            } else if (typeof KeyboardEvent !== "undefined") {
                                input[0].dispatchEvent(
                                    new KeyboardEvent("input", {bubbles: true})
                                );
                            }

                            clearInterval(tid);
                            click();
                        }
                    }, 1000);
                } else if (site.react) {
                    let lastValue = input.val();
                    input.val(code);
                    let tracker = input[0]._valueTracker;
                    if (tracker) tracker.setValue(lastValue);
                    input[0].dispatchEvent(new Event("input", {bubbles: true}));
                    click();
                } else {
                    input.val(code);
                    click();
                }
                return "done";
            }
         
        },

        addCode(a) {
            let mapped = this.mapHost(a.host),
                site = this.sites[mapped];
            if (site && site.regStr) {
                let codeRe = LinkCore.getExactCodeRe(site.regStr),
                    other = LinkCore.getOtherMatchers(mapped, this.sites),
                    pwdParam = typeof site.password === "string" ? site.password : "password";

                if (site.redirect) this.redirect(a, site.redirect);
                
                if (site.cleanHash) {
                    let result = a.hash && /#(\/s\/\w{6})/.exec(a.hash);
                    if (result) {
                        if (a.pathname == '/') {
                            a.pathname = result[1];
                            a.hash = '';
                        }
                    }
                } else if (site.searchPath) {
                    if (!a.search)
                        a.search = "?path=%2F";
                }

                if (site.password) {
                    let result = LinkCore.matchHashCode(a.hash, site.regStr);
                    if (result) {
                        if (!t.search(a, ["password", "pwd", pwdParam]))
                                a.search = a.search ? a.search + "&" + pwdParam + "=" + encodeURIComponent(result[1]) : pwdParam + "=" + encodeURIComponent(result[1]);
                        a.hash = "";
                    }
                }
                
                if (!codeRe.test(t.safeDecode(t.hashcode(a))) && !codeRe.test(t.search(a, ["password", "pwd", pwdParam]))) {
                    let selectedCode = LinkCore.parseSelectedTextCode(
                            window.getSelection ? window.getSelection().toString() : "",
                            site.regStr
                        ),
                        code = selectedCode && codeRe.test(selectedCode) ? [null, selectedCode] : null;
                    if (!code)
                        code = LinkCore.matchScanCode($(a).text().trim(), site.regStr);
                    let scannedNodes = 0,
                        scannedChars = 0,
                        budgetHit = false;
                    for (
                        let i = 10, current = a;
                        current && current.localName != "body" && !code && i > 0;
                        i--, current = current.parentElement
                    ) {
                        let next = current;
                        while (!code) {
                            if (!next) break;
                            if (scannedNodes >= MAX_SCAN_NODES || scannedChars >= MAX_SCAN_CHARS) {
                                budgetHit = true;
                                break;
                            }
                            scannedNodes++;
                            let text = null;
                            if (next.nodeValue) {
                                text = next.nodeValue;
                            } else if (!SKIP_SCAN_TAGS.has(next.localName)) {
                                let rawText = next.textContent || "";
                                if (!other.some(s => s instanceof RegExp ? s.test(rawText) : rawText.includes(s)))
                                    text = typeof next.querySelector === "function" && next.querySelector(SKIP_SCAN_SELECTOR)
                                        ? (next.innerText || "")
                                        : rawText;
                            }

                            if (text) {
                                if (text.length > MAX_SCAN_CHARS - scannedChars)
                                    text = text.slice(0, MAX_SCAN_CHARS - scannedChars);
                                scannedChars += text.length;
                                code = LinkCore.matchScanCode(text.trim(), site.regStr);
                            }

                            next = next.nextSibling;
                        }
                        if (budgetHit) break;
                    }
                    if (budgetHit) t.clog("提取码扫描达到上限!");

                    if (code) {
                        let c = code[1] || code[2];
                        a.href = a.href.replace(/%E6%8F%90%E5%8F%96%E7%A0%81$/, "");
                        if (site.store) t.set(mapped, c);
                        else if (site.password) {
                            if (!t.search(a, ["password", "pwd", pwdParam]))
                                a.search = a.search ? a.search + "&" + pwdParam + "=" + encodeURIComponent(c) : pwdParam + "=" + encodeURIComponent(c);
                        } else {
                            a.href = a.href.replace(/%23.*$/, "");
                            a.hash = c;
                        }
                    } else {
                        if (site.store) t.delete(mapped);
                        t.clog("找不到code!");
                    }
                }
            }
        },
    };
    
    let dealedHost = YunDisk.mapHost(locHost);
    if (YunDisk.sites[dealedHost]) YunDisk.autoFill(dealedHost);
    else {
            let isChromium = navigator.userAgent.includes("Chrome");
            
            if (isChromium)
                $(document).on("selectstart mousedown", (obj) => listener(obj));
            else
                $(document).on("mouseup", (obj) => listener(obj));


            if (locHost === "bbs.pcbeta.com")
                $(document.head).append(`<link rel="stylesheet" type="text/css" href="https://cdn.jsdelivr.net/npm/sweetalert2@11.27.2/dist/sweetalert2.min.css">`);

            GM_addStyle(`
                .text2Link a,
                .text2Link a:link,
                .text2Link a:visited,
                a.text2Link,
                a.text2Link:link,
                a.text2Link:visited {
                    color: #00699d !important;
                    text-decoration: underline !important;
                }
            `);

            // ===== 配置面板模块 =====
            // 面板样式、删除确认与设置弹窗都封装在 SettingsPanel 内，对外只暴露 open()。
            const SettingsPanel = (() => {
            // 配置面板样式体积较大，只在第一次打开面板时注入
            const PANEL_CSS = `
                .lh-popup {
                    width: min(860px, calc(100vw - 32px)) !important;
                    max-width: none !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border-radius: 16px !important;
                    background: #ffffff !important;
                    color: #1e293b !important;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", "PingFang SC", Arial, sans-serif !important;
                    font-size: 14px !important;
                    line-height: 1.5 !important;
                    box-shadow: 0 24px 64px rgba(15, 23, 42, 0.22), 0 4px 14px rgba(15, 23, 42, 0.08) !important;
                    overflow: hidden !important;
                    text-align: left !important;
                }

                .lh-popup *,
                .lh-popup *::before,
                .lh-popup *::after {
                    box-sizing: border-box;
                }

                .lh-popup .lh-title {
                    margin: 0 !important;
                    padding: 22px 58px 6px 26px !important;
                    font-size: 20px !important;
                    font-weight: 700 !important;
                    line-height: 1.3 !important;
                    color: #0f172a !important;
                    text-align: left !important;
                }

                .lh-popup .lh-close {
                    position: absolute !important;
                    top: 14px !important;
                    right: 14px !important;
                    width: 34px !important;
                    height: 34px !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    border: 0 !important;
                    border-radius: 9px !important;
                    background: transparent !important;
                    color: #64748b !important;
                    font-size: 28px !important;
                    font-weight: 400 !important;
                    line-height: 1 !important;
                    box-shadow: none !important;
                    transition: background 0.15s ease, color 0.15s ease !important;
                }

                .lh-popup .lh-close:hover {
                    background: #f1f5f9 !important;
                    color: #0f172a !important;
                }

                .lh-popup .lh-close:focus {
                    outline: none !important;
                    box-shadow: none !important;
                }

                .lh-popup .lh-close:focus-visible {
                    outline: none !important;
                    box-shadow: 0 0 0 3px rgba(0, 174, 236, 0.16) !important;
                }

                .lh-popup .lh-content {
                    margin: 0 !important;
                    padding: 0 26px 24px !important;
                    max-height: calc(100vh - 128px) !important;
                    max-height: calc(100dvh - 128px) !important;
                    overflow-y: auto !important;
                    overflow-x: hidden !important;
                    text-align: left !important;
                    font-size: 13px !important;
                    line-height: 1.5 !important;
                    color: #334155 !important;
                    scrollbar-width: thin;
                    scrollbar-color: #cbd5e1 transparent;
                }

                .lh-popup .lh-content::-webkit-scrollbar {
                    width: 8px;
                }

                .lh-popup .lh-content::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 999px;
                }

                .lh-popup .lh-content::-webkit-scrollbar-track {
                    background: transparent;
                }

                .lh-popup .lh-intro {
                    margin: 0 0 14px !important;
                    padding: 0 0 12px !important;
                    border-bottom: 1px solid #e8f7fd !important;
                    color: #64748b !important;
                    font-size: 12.5px !important;
                    line-height: 1.5 !important;
                }

                .lh-popup .lh-grid {
                    display: grid !important;
                    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
                    gap: 14px !important;
                    align-items: start !important;
                }

                .lh-popup .lh-col {
                    display: flex !important;
                    flex-direction: column !important;
                    gap: 14px !important;
                    min-width: 0 !important;
                }

                .lh-popup .lh-section {
                    margin: 0 !important;
                    padding: 16px !important;
                    min-width: 0 !important;
                    background: #fafeff !important;
                    border: 1px solid #d5f1fc !important;
                    border-radius: 12px !important;
                    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03) !important;
                }

                .lh-popup .lh-section-head {
                    display: flex !important;
                    align-items: flex-start !important;
                    gap: 10px !important;
                    margin: 0 0 14px !important;
                }

                .lh-popup .lh-section-icon {
                    flex: 0 0 30px !important;
                    width: 30px !important;
                    height: 30px !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    border-radius: 8px !important;
                    background: #e4f8fd !important;
                    color: #00aeec !important;
                }

                .lh-popup .lh-section-icon svg {
                    width: 17px !important;
                    height: 17px !important;
                    display: block !important;
                }

                .lh-popup .lh-section-title {
                    margin: 0 0 2px !important;
                    padding: 0 !important;
                    font-size: 14px !important;
                    font-weight: 700 !important;
                    line-height: 1.4 !important;
                    color: #0f172a !important;
                }

                .lh-popup .lh-section-desc {
                    margin: 0 !important;
                    color: #64748b !important;
                    font-size: 12px !important;
                    line-height: 1.45 !important;
                }

                .lh-popup .lh-switch-row {
                    margin: 0 !important;
                }

                .lh-popup .lh-switch {
                    position: relative !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 10px !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    cursor: pointer !important;
                    font-weight: 500 !important;
                    font-size: 13px !important;
                    color: #1e293b !important;
                    line-height: 1.4 !important;
                }

                .lh-popup .lh-switch input {
                    position: absolute !important;
                    width: 1px !important;
                    height: 1px !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                }

                .lh-popup .lh-switch-track {
                    position: relative !important;
                    flex: 0 0 36px !important;
                    width: 36px !important;
                    height: 20px !important;
                    border-radius: 999px !important;
                    background: #cbd5e1 !important;
                    box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.06) !important;
                    transition: background 0.18s ease !important;
                }

                .lh-popup .lh-switch-thumb {
                    position: absolute !important;
                    top: 2px !important;
                    left: 2px !important;
                    width: 16px !important;
                    height: 16px !important;
                    border-radius: 50% !important;
                    background: #ffffff !important;
                    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25) !important;
                    transition: transform 0.18s ease !important;
                }

                .lh-popup .lh-switch input:checked + .lh-switch-track {
                    background: #00aeec !important;
                }

                .lh-popup .lh-switch input:checked + .lh-switch-track .lh-switch-thumb {
                    transform: translateX(16px) !important;
                }

                .lh-popup .lh-switch input:focus-visible + .lh-switch-track {
                    box-shadow: 0 0 0 3px rgba(0, 174, 236, 0.22) !important;
                }

                .lh-popup .lh-switch.is-disabled {
                    opacity: 0.5 !important;
                    cursor: not-allowed !important;
                }

                .lh-popup .lh-switch-hint {
                    margin: 6px 0 0 46px !important;
                    color: #64748b !important;
                    font-size: 12px !important;
                    line-height: 1.55 !important;
                }

                .lh-popup .lh-sub-switch {
                    margin-top: 12px !important;
                }

                .lh-popup .lh-subblock.is-disabled {
                    opacity: 0.55 !important;
                }

                .lh-popup .lh-divider {
                    height: 1px !important;
                    margin: 14px 0 !important;
                    padding: 0 !important;
                    border: 0 !important;
                    background: #e4f5fc !important;
                }

                .lh-popup .lh-field-label-row {
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    gap: 8px !important;
                    margin: 0 0 3px !important;
                }

                .lh-popup .lh-field-label {
                    display: inline-block !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    font-size: 13px !important;
                    font-weight: 600 !important;
                    line-height: 1.4 !important;
                    color: #334155 !important;
                }

                .lh-popup .lh-field-count {
                    flex: 0 0 auto !important;
                    padding: 1px 7px !important;
                    border-radius: 999px !important;
                    background: #e8f7fd !important;
                    color: #94a3b8 !important;
                    font-size: 11.5px !important;
                    line-height: 1.6 !important;
                    white-space: nowrap !important;
                }

                .lh-popup .lh-field-hint {
                    margin: 0 0 8px !important;
                    padding: 0 !important;
                    color: #64748b !important;
                    font-size: 12px !important;
                    line-height: 1.55 !important;
                }

                .lh-popup .lh-site-name {
                    color: #0f172a !important;
                    font-weight: 600 !important;
                    word-break: break-all !important;
                }

                .lh-popup .lh-input-row {
                    display: flex !important;
                    align-items: stretch !important;
                    gap: 8px !important;
                    min-width: 0 !important;
                    margin: 0 !important;
                }

                .lh-popup .lh-input {
                    flex: 1 1 0% !important;
                    min-width: 0 !important;
                    width: auto !important;
                    height: 36px !important;
                    margin: 0 !important;
                    padding: 0 10px !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 8px !important;
                    background: #ffffff !important;
                    background-image: none !important;
                    color: #0f172a !important;
                    font-family: inherit !important;
                    font-size: 13px !important;
                    font-weight: 400 !important;
                    line-height: normal !important;
                    box-shadow: none !important;
                    outline: none !important;
                    -webkit-appearance: none !important;
                    appearance: none !important;
                    transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
                }

                .lh-popup .lh-input::placeholder {
                    color: #94a3b8 !important;
                    opacity: 1 !important;
                }

                .lh-popup .lh-input:focus {
                    border-color: #00aeec !important;
                    box-shadow: 0 0 0 3px rgba(0, 174, 236, 0.12) !important;
                }

                .lh-popup .lh-input.is-invalid {
                    border-color: #dc2626 !important;
                    box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1) !important;
                }

                .lh-popup .lh-input:disabled {
                    background: #f1f5f9 !important;
                    color: #94a3b8 !important;
                    cursor: not-allowed !important;
                }

                .lh-popup .lh-btn {
                    flex: 0 0 auto !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    width: auto !important;
                    height: 36px !important;
                    margin: 0 !important;
                    padding: 0 14px !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 8px !important;
                    background: #ffffff !important;
                    background-image: none !important;
                    color: #334155 !important;
                    font-family: inherit !important;
                    font-size: 13px !important;
                    font-weight: 600 !important;
                    line-height: 1 !important;
                    white-space: nowrap !important;
                    cursor: pointer !important;
                    box-shadow: none !important;
                    -webkit-appearance: none !important;
                    appearance: none !important;
                    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease !important;
                }

                .lh-popup .lh-btn:hover:not(:disabled) {
                    background: #f1f5f9 !important;
                    border-color: #94a3b8 !important;
                }

                .lh-popup .lh-btn-primary {
                    background: #00aeec !important;
                    border-color: #00aeec !important;
                    color: #ffffff !important;
                }

                .lh-popup .lh-btn-primary:hover:not(:disabled) {
                    background: #008ac5 !important;
                    border-color: #008ac5 !important;
                    color: #ffffff !important;
                }

                .lh-popup .lh-btn:disabled {
                    opacity: 0.55 !important;
                    cursor: not-allowed !important;
                }

                .lh-popup .lh-btn:focus-visible {
                    outline: none !important;
                    box-shadow: 0 0 0 3px rgba(0, 174, 236, 0.2) !important;
                }

                .lh-popup .lh-inline-action {
                    margin: 0 0 2px !important;
                }

                .lh-popup .lh-error {
                    display: none !important;
                    margin: 6px 0 0 !important;
                    padding: 0 !important;
                    color: #b91c1c !important;
                    font-size: 12px !important;
                    line-height: 1.4 !important;
                }

                .lh-popup .lh-error.is-visible {
                    display: block !important;
                }

                .lh-popup .lh-tag-list {
                    display: flex !important;
                    flex-wrap: wrap !important;
                    align-items: center !important;
                    gap: 6px !important;
                    min-height: 24px !important;
                    margin: 9px 0 0 !important;
                    padding: 0 !important;
                }

                .lh-popup .lh-empty {
                    color: #94a3b8 !important;
                    font-size: 12px !important;
                    line-height: 1.5 !important;
                }

                .lh-popup .lh-tag {
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 4px !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 3px 4px 3px 9px !important;
                    border: 1px solid #c7effb !important;
                    border-radius: 999px !important;
                    background: #ffffff !important;
                    color: #334155 !important;
                    font-size: 12px !important;
                    line-height: 1.5 !important;
                }

                .lh-popup .lh-tag-current {
                    border-color: #8fdff7 !important;
                    background: #ecfafe !important;
                }

                .lh-popup .lh-tag-badge {
                    flex: 0 0 auto !important;
                    padding: 0 5px !important;
                    border-radius: 999px !important;
                    background: #d9f4fd !important;
                    color: #00aeec !important;
                    font-size: 10.5px !important;
                    line-height: 1.6 !important;
                    white-space: nowrap !important;
                }

                .lh-popup .lh-tag-text {
                    overflow-wrap: anywhere !important;
                }

                .lh-popup .lh-tag-del {
                    flex: 0 0 18px !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    width: 18px !important;
                    height: 18px !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border: 0 !important;
                    border-radius: 50% !important;
                    background: transparent !important;
                    color: #94a3b8 !important;
                    font-family: inherit !important;
                    font-size: 15px !important;
                    font-weight: 400 !important;
                    line-height: 1 !important;
                    cursor: pointer !important;
                    box-shadow: none !important;
                    -webkit-appearance: none !important;
                    appearance: none !important;
                }

                .lh-popup .lh-tag-del:hover:not(:disabled) {
                    background: #fee2e2 !important;
                    color: #dc2626 !important;
                }

                .lh-popup .lh-tag-del:focus-visible {
                    outline: none !important;
                    box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.25) !important;
                }

                .lh-popup .lh-tag-del:disabled {
                    opacity: 0.45 !important;
                    cursor: not-allowed !important;
                }

                .lh-popup .lh-note {
                    margin: 12px 0 0 !important;
                    padding: 8px 10px !important;
                    border: 1px solid #b8e9fa !important;
                    border-radius: 8px !important;
                    background: #edfafe !important;
                    color: #1b6580 !important;
                    font-size: 11.5px !important;
                    line-height: 1.55 !important;
                }

                .lh-popup .lh-notice {
                    display: none !important;
                    margin: 0 0 12px !important;
                    padding: 9px 11px !important;
                    border: 1px solid #f5e1b8 !important;
                    border-radius: 8px !important;
                    background: #fffaf0 !important;
                    color: #8a5a12 !important;
                    font-size: 12px !important;
                    line-height: 1.55 !important;
                }

                .lh-popup .lh-notice.is-visible {
                    display: block !important;
                }

                .lh-popup .lh-target-options.is-disabled {
                    opacity: 0.55 !important;
                }

                .lh-popup .lh-value-pill {
                    flex: 0 0 auto !important;
                    padding: 1px 8px !important;
                    border-radius: 999px !important;
                    background: #e4f8fd !important;
                    color: #00aeec !important;
                    font-size: 12px !important;
                    font-weight: 600 !important;
                    line-height: 1.6 !important;
                    white-space: nowrap !important;
                }

                .lh-popup .lh-range {
                    display: block !important;
                    width: 100% !important;
                    height: 4px !important;
                    margin: 12px 0 6px !important;
                    padding: 0 !important;
                    border: 0 !important;
                    border-radius: 999px !important;
                    background: linear-gradient(to right, #00aeec 0%, #00aeec var(--lh-range, 50%), #c7effb var(--lh-range, 50%), #c7effb 100%) !important;
                    outline: none !important;
                    cursor: pointer !important;
                    -webkit-appearance: none !important;
                    appearance: none !important;
                }

                .lh-popup .lh-range::-webkit-slider-thumb {
                    width: 16px !important;
                    height: 16px !important;
                    border: 2px solid #ffffff !important;
                    border-radius: 50% !important;
                    background: #00aeec !important;
                    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25) !important;
                    cursor: pointer !important;
                    -webkit-appearance: none !important;
                    appearance: none !important;
                }

                .lh-popup .lh-range::-moz-range-track {
                    height: 4px !important;
                    border-radius: 999px !important;
                    background: #c7effb !important;
                }

                .lh-popup .lh-range::-moz-range-progress {
                    height: 4px !important;
                    border-radius: 999px !important;
                    background: #00aeec !important;
                }

                .lh-popup .lh-range::-moz-range-thumb {
                    width: 14px !important;
                    height: 14px !important;
                    border: 2px solid #ffffff !important;
                    border-radius: 50% !important;
                    background: #00aeec !important;
                    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25) !important;
                    cursor: pointer !important;
                }

                .lh-popup .lh-range:focus-visible::-webkit-slider-thumb {
                    box-shadow: 0 0 0 4px rgba(0, 174, 236, 0.18), 0 1px 4px rgba(15, 23, 42, 0.25) !important;
                }

                .lh-popup .lh-range:focus-visible::-moz-range-thumb {
                    box-shadow: 0 0 0 4px rgba(0, 174, 236, 0.18), 0 1px 4px rgba(15, 23, 42, 0.25) !important;
                }

                .lh-popup .lh-range-scale {
                    display: flex !important;
                    justify-content: space-between !important;
                    margin: 0 !important;
                    padding: 0 1px !important;
                    color: #94a3b8 !important;
                    font-size: 11px !important;
                    line-height: 1 !important;
                }

                @media (max-width: 720px) {
                    .lh-popup {
                        width: calc(100vw - 20px) !important;
                        margin: 0 !important;
                        border-radius: 14px !important;
                    }

                    .lh-popup .lh-title {
                        padding: 18px 50px 4px 18px !important;
                        font-size: 18px !important;
                    }

                    .lh-popup .lh-content {
                        padding: 0 16px 18px !important;
                        max-height: calc(100vh - 110px) !important;
                        max-height: calc(100dvh - 110px) !important;
                    }

                    .lh-popup .lh-grid {
                        display: flex !important;
                        flex-direction: column !important;
                        align-items: stretch !important;
                        gap: 12px !important;
                    }

                    .lh-popup .lh-col {
                        display: contents !important;
                    }

                    .lh-popup .lh-section-redirect { order: 1; }
                    .lh-popup .lh-section-text { order: 2; }
                    .lh-popup .lh-section-auto { order: 3; }
                    .lh-popup .lh-section-newtab { order: 4; }

                    .lh-popup .lh-section {
                        padding: 14px !important;
                    }

                    .lh-popup .lh-switch::before {
                        content: "" !important;
                        position: absolute !important;
                        top: -8px !important;
                        right: -8px !important;
                        bottom: -8px !important;
                        left: -8px !important;
                    }

                    .lh-popup .lh-close {
                        top: 10px !important;
                        right: 10px !important;
                    }
                }
            `;
            let panelCssInjected = false;
            function ensurePanelCss() {
                if (panelCssInjected) return;
                panelCssInjected = true;
                GM_addStyle(PANEL_CSS);
            }
            
            function confirmDelete(text) {
                return Swal.fire({
                    title: "确认删除？",
                    text,
                    icon: "warning",
                    showCancelButton: true,
                    confirmButtonText: "删除",
                    cancelButtonText: "取消",
                    reverseButtons: true,
                }).then(result => result.isConfirmed);
            }
            
            function showSettings() {
                ensurePanelCss();
                const svgOpen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
                const icons = {
                    redirect: svgOpen + '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
                    text: svgOpen + '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
                    auto: svgOpen + '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
                    newTab: svgOpen + '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><path d="M15 13h4v4"/><path d="M19 13l-5 5"/></svg>',
                };
                let html = `
                    <div class="lh-panel">
                        <div class="lh-intro">设置保存在当前浏览器，修改后立即生效。</div>
                        <div class="lh-grid">
                            <div class="lh-col">
                                <section class="lh-section lh-section-redirect">
                                    <div class="lh-section-head">
                                        <div class="lh-section-icon">${icons.redirect}</div>
                                        <div>
                                            <h3 class="lh-section-title">移除链接重定向</h3>
                                            <p class="lh-section-desc">去掉跳转中转，还原真实链接地址</p>
                                        </div>
                                    </div>
                                    <div class="lh-switch-row">
                                        <label class="lh-switch">
                                            <input type="checkbox" id="lhRedirectEnabled" />
                                            <span class="lh-switch-track"><span class="lh-switch-thumb"></span></span>
                                            <span class="lh-switch-text">启用移除链接重定向</span>
                                        </label>
                                    </div>
                                    <div class="lh-divider"></div>
                                    <div class="lh-subblock" id="lhExcludeBlock">
                                        <div class="lh-field-label-row">
                                            <label class="lh-field-label" for="lhExcludeHost">例外域名</label>
                                            <span class="lh-field-count" id="lhExcludeCount">0 项</span>
                                        </div>
                                        <p class="lh-field-hint">命中这些域名的链接不会被净化或替换，子域名同样匹配。</p>
                                        <div class="lh-input-row">
                                            <input class="lh-input" id="lhExcludeHost" type="text" placeholder="例如 example.com" autocomplete="off" spellcheck="false" />
                                            <button class="lh-btn lh-btn-primary" id="lhAddExcludeHost" type="button">添加</button>
                                        </div>
                                        <div class="lh-error" id="lhExcludeError" role="alert"></div>
                                        <div class="lh-tag-list" id="lhExcludeList"></div>
                                    </div>
                                </section>
                                <section class="lh-section lh-section-text">
                                    <div class="lh-section-head">
                                        <div class="lh-section-icon">${icons.text}</div>
                                        <div>
                                            <h3 class="lh-section-title">文本转链接</h3>
                                            <p class="lh-section-desc">把页面上的纯文本网址转换成可点击链接</p>
                                        </div>
                                    </div>
                                    <div class="lh-field-label-row">
                                        <label class="lh-field-label" for="lhLimitText">最大扫描字符数</label>
                                        <span class="lh-value-pill"><span id="lhLimitTextValue">500</span> 字符</span>
                                    </div>
                                    <p class="lh-field-hint">长度达到该值的文本不会被转换。</p>
                                    <input class="lh-range" id="lhLimitText" type="range" min="200" max="800" step="50" />
                                    <div class="lh-range-scale"><span>200</span><span>800</span></div>
                                </section>
                            </div>
                            <div class="lh-col">
                                <section class="lh-section lh-section-auto">
                                    <div class="lh-section-head">
                                        <div class="lh-section-icon">${icons.auto}</div>
                                        <div>
                                            <h3 class="lh-section-title">自动打开</h3>
                                            <p class="lh-section-desc">文本转链接生成后立即打开链接</p>
                                        </div>
                                    </div>
                                    <div class="lh-switch-row">
                                        <label class="lh-switch">
                                            <input type="checkbox" id="lhAutoClickAll" />
                                            <span class="lh-switch-track"><span class="lh-switch-thumb"></span></span>
                                            <span class="lh-switch-text">自动打开所有文本转链接</span>
                                        </label>
                                        <p class="lh-switch-hint">开启后页面任意纯文本转成链接都会立即打开，请谨慎使用。</p>
                                    </div>
                                    <div class="lh-divider"></div>
                                    <div class="lh-subblock">
                                        <div class="lh-field-label-row">
                                            <label class="lh-field-label" for="lhAutoClickHost">自动打开域名</label>
                                            <span class="lh-field-count" id="lhAutoClickHostCount">0 项</span>
                                        </div>
                                        <p class="lh-field-hint">链接域名与列表完全一致时自动打开，不匹配子域名。</p>
                                        <div class="lh-input-row">
                                            <input class="lh-input" id="lhAutoClickHost" type="text" placeholder="例如 pan.baidu.com" autocomplete="off" spellcheck="false" />
                                            <button class="lh-btn lh-btn-primary" id="lhAddAutoClickHost" type="button">添加</button>
                                        </div>
                                        <div class="lh-error" id="lhAutoClickHostError" role="alert"></div>
                                        <div class="lh-tag-list" id="lhAutoClickHostList"></div>
                                    </div>
                                    <div class="lh-note">脚本已内置 Google Drive、Dropbox、PikPak、TeraBox 等无需提取码的网盘域名，这些域名始终自动打开，无需重复添加。</div>
                                    <div class="lh-divider"></div>
                                    <div class="lh-subblock">
                                        <div class="lh-field-label-row">
                                            <label class="lh-field-label">当前站点自动打开</label>
                                            <span class="lh-field-count" id="lhAutoClickSiteCount">0 项</span>
                                        </div>
                                        <p class="lh-field-hint">当前站点：<span class="lh-site-name" id="lhAutoClickCurrentHost"></span>。加入后，该网站内文本转链接生成的链接都会自动打开。</p>
                                        <div class="lh-inline-action">
                                            <button class="lh-btn" id="lhAddAutoClickSite" type="button">添加当前站点</button>
                                        </div>
                                        <div class="lh-tag-list" id="lhAutoClickSiteList"></div>
                                    </div>
                                </section>
                                <section class="lh-section lh-section-newtab">
                                    <div class="lh-section-head">
                                        <div class="lh-section-icon">${icons.newTab}</div>
                                        <div>
                                            <h3 class="lh-section-title">新标签打开</h3>
                                            <p class="lh-section-desc">给页面上的链接添加新标签打开方式</p>
                                        </div>
                                    </div>
                                    <div class="lh-notice" id="lhDefaultTargetNotice" role="status">当前站点已设为「保持默认打开方式」，以下新标签设置在此站点不生效。</div>
                                    <div id="lhTargetOptions">
                                        <div class="lh-switch-row">
                                            <label class="lh-switch" id="lhAddBlankSwitch">
                                                <input type="checkbox" id="lhAddBlank" />
                                                <span class="lh-switch-track"><span class="lh-switch-thumb"></span></span>
                                                <span class="lh-switch-text">新标签打开链接</span>
                                            </label>
                                        </div>
                                        <div class="lh-switch-row lh-sub-switch">
                                            <label class="lh-switch" id="lhRelativeSwitch">
                                                <input type="checkbox" id="lhRelative" />
                                                <span class="lh-switch-track"><span class="lh-switch-thumb"></span></span>
                                                <span class="lh-switch-text">相对链接也新标签打开</span>
                                            </label>
                                            <p class="lh-switch-hint">仅在上方启用新标签打开时生效。</p>
                                        </div>
                                    </div>
                                    <div class="lh-divider"></div>
                                    <div class="lh-subblock">
                                        <div class="lh-field-label-row">
                                            <label class="lh-field-label">保持链接默认打开方式</label>
                                            <span class="lh-field-count" id="lhDefaultTargetCount">0 项</span>
                                        </div>
                                        <p class="lh-field-hint">当前站点：<span class="lh-site-name" id="lhDefaultTargetCurrentHost"></span>。加入后，该网站内链接保持原站默认打开方式，不强制新标签，优先级最高。</p>
                                        <div class="lh-inline-action">
                                            <button class="lh-btn" id="lhAddDefaultTarget" type="button">添加当前站点</button>
                                        </div>
                                        <div class="lh-tag-list" id="lhDefaultTargetList"></div>
                                    </div>
                                </section>
                            </div>
                        </div>
                    </div>`;

                let $popup = null;

                Swal.fire({
                    title: "链接助手配置",
                    html,
                    width: 860,
                    showCloseButton: true,
                    showConfirmButton: false,
                    customClass: {
                        popup: "lh-popup",
                        title: "lh-title",
                        htmlContainer: "lh-content",
                        closeButton: "lh-close",
                    },
                    didRender: () => {
                        $popup = $(Swal.getPopup ? Swal.getPopup() : ".lh-popup");
                        if (!$popup.length) $popup = $(".lh-popup").last();
                        const $el = id => $popup.find("#" + id);
                        // 两列配平：左列放重定向 + 新标签，右列放文本转链接 + 自动打开
                        let $cols = $popup.find(".lh-grid > .lh-col");
                        $popup.find(".lh-section-text").prependTo($cols.eq(1));
                        $popup.find(".lh-section-newtab").appendTo($cols.eq(0));
                        const getList = key => {
                            let data = cfg.get(key);
                            return Array.isArray(data) ? data.slice() : [];
                        };
                        const saveList = (key, data) => {
                            if (data.length) cfg.set(key, data);
                            else cfg.delete(key);
                        };
                        const setError = ($input, $error, msg) => {
                            $error.text(msg || "").toggleClass("is-visible", !!msg);
                            $input.toggleClass("is-invalid", !!msg).attr("aria-invalid", msg ? "true" : "false");
                        };

                        function renderHostList({ key, listId, countId, label }) {
                            let data = getList(key);
                            let $list = $el(listId);
                            $el(countId).text(data.length + " 项");
                            $list.empty();
                            if (!data.length) {
                                $list.append($('<span class="lh-empty"></span>').text("暂未添加"));
                                return;
                            }
                            data.forEach(host => {
                                let $tag = $('<span class="lh-tag"></span>');
                                $('<span class="lh-tag-text"></span>').text(host).appendTo($tag);
                                $('<button type="button" class="lh-tag-del"></button>')
                                    .attr({ title: `删除 ${host}`, "aria-label": `删除${label}${host}` })
                                    .text("×")
                                    .on("click", async () => {
                                        if (await confirmDelete(`是否删除${label}「${host}」？`)) {
                                            saveList(key, getList(key).filter(d => d !== host));
                                            t.showNotice(`删除${label}「${host}」成功！`);
                                        }
                                        showSettings();
                                    }).appendTo($tag);
                                $list.append($tag);
                            });
                        }

                        function bindHostAdder({ key, inputId, buttonId, errorId, label, listId, countId }) {
                            let $input = $el(inputId), $button = $el(buttonId), $error = $el(errorId);
                            function submit() {
                                let value = ($input.val() || "").trim().toLowerCase();
                                setError($input, $error, "");
                                if (!value || !/^[-\w]+(?:\.[-\w]+)+$/.test(value)) {
                                    setError($input, $error, "请输入有效域名，例如 example.com");
                                    t.showNotice("请输入有效域名！");
                                    $input.trigger("focus");
                                    return;
                                }
                                let data = getList(key);
                                if (data.includes(value)) {
                                    setError($input, $error, "该域名已经在列表中");
                                    $input.trigger("focus");
                                    return;
                                }
                                data.push(value);
                                cfg.set(key, data);
                                $input.val("");
                                t.showNotice(`添加${label}「${value}」成功！`);
                                renderHostList({ key, listId, countId, label });
                                $input.trigger("focus");
                            }
                            $button.on("click", submit);
                            $input.on("keydown", e => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    submit();
                                }
                            });
                            $input.on("input", () => setError($input, $error, ""));
                            renderHostList({ key, listId, countId, label });
                        }

                        function renderSiteList({ key, listId, countId, label, buttonId, currentId }) {
                            let data = getList(key);
                            let $list = $el(listId);
                            $el(currentId).text(locHost);
                            $el(countId).text(data.length + " 项");
                            $list.empty();
                            if (!data.length) {
                                $list.append($('<span class="lh-empty"></span>').text("暂未添加"));
                            } else {
                                data.forEach(site => {
                                    let $tag = $('<span class="lh-tag"></span>');
                                    if (site === locHost) $tag.addClass("lh-tag-current");
                                    $('<span class="lh-tag-text"></span>').text(site).appendTo($tag);
                                    if (site === locHost)
                                        $('<span class="lh-tag-badge"></span>').text("当前").appendTo($tag);
                                    $('<button type="button" class="lh-tag-del"></button>')
                                        .attr({ title: `删除 ${site}`, "aria-label": `删除${label}${site}` })
                                        .text("×")
                                        .on("click", async () => {
                                            if (await confirmDelete(`是否删除${label}「${site}」？`)) {
                                                saveList(key, getList(key).filter(d => d !== site));
                                                t.showNotice(`删除${label}「${site}」成功！`);
                                            }
                                            showSettings();
                                        }).appendTo($tag);
                                    $list.append($tag);
                                });
                            }
                            let $button = $el(buttonId);
                            if (data.includes(locHost)) {
                                $button.prop("disabled", true).text("当前站点已添加");
                            } else {
                                $button.prop("disabled", false).text("添加当前站点");
                            }
                        }

                        function applyRedirectState(enabled) {
                            $el("lhExcludeBlock").toggleClass("is-disabled", !enabled);
                            $el("lhExcludeBlock").find("input, button").prop("disabled", !enabled);
                        }

                        function applyNewTabState() {
                            let blocked = getList("defaultTargetSites").includes(locHost);
                            let addBlank = $el("lhAddBlank").prop("checked");
                            $el("lhDefaultTargetNotice").toggleClass("is-visible", blocked);
                            $el("lhTargetOptions").toggleClass("is-disabled", blocked);
                            $el("lhAddBlank").prop("disabled", blocked);
                            $el("lhAddBlankSwitch").toggleClass("is-disabled", blocked).attr("aria-disabled", blocked ? "true" : "false");
                            let relativeDisabled = blocked || !addBlank;
                            $el("lhRelative").prop("disabled", relativeDisabled);
                            $el("lhRelativeSwitch").toggleClass("is-disabled", relativeDisabled).attr("aria-disabled", relativeDisabled ? "true" : "false");
                            $el("lhRelativeSwitch").attr("title", relativeDisabled ? (blocked ? "当前站点已设为保持默认打开方式" : "请先启用新标签打开链接") : "");
                        }

                        bindHostAdder({
                            key: "excludeHosts",
                            inputId: "lhExcludeHost",
                            buttonId: "lhAddExcludeHost",
                            errorId: "lhExcludeError",
                            label: "例外域名",
                            listId: "lhExcludeList",
                            countId: "lhExcludeCount",
                        });

                        let redirectEnabled = !cfg.get("excludeAll");
                        $el("lhRedirectEnabled").prop("checked", redirectEnabled).on("change", function () {
                            if (this.checked) cfg.delete("excludeAll");
                            else cfg.set("excludeAll", true);
                            applyRedirectState(this.checked);
                        });
                        applyRedirectState(redirectEnabled);

                        let len = Number(cfg.get("textLength"));
                        if (!Number.isFinite(len) || len < 200 || len > 800) len = 500;
                        let $range = $el("lhLimitText").val(len);
                        function syncLimitUI() {
                            let current = Number($range.val());
                            $el("lhLimitTextValue").text(current);
                            let min = Number($range.attr("min")), max = Number($range.attr("max"));
                            $range[0].style.setProperty("--lh-range", ((current - min) / (max - min) * 100) + "%");
                        }
                        $range.on("input change", syncLimitUI);
                        syncLimitUI();

                        $el("lhAutoClickAll").prop("checked", !!cfg.get("autoClickAll")).on("change", function () {
                            cfg.set("autoClickAll", this.checked);
                        });

                        bindHostAdder({
                            key: "autoClickHosts",
                            inputId: "lhAutoClickHost",
                            buttonId: "lhAddAutoClickHost",
                            errorId: "lhAutoClickHostError",
                            label: "自动打开域名",
                            listId: "lhAutoClickHostList",
                            countId: "lhAutoClickHostCount",
                        });

                        renderSiteList({
                            key: "autoClickSites",
                            listId: "lhAutoClickSiteList",
                            countId: "lhAutoClickSiteCount",
                            label: "自动打开站点",
                            buttonId: "lhAddAutoClickSite",
                            currentId: "lhAutoClickCurrentHost",
                        });
                        $el("lhAddAutoClickSite").on("click", () => {
                            let data = getList("autoClickSites");
                            if (!locHost || data.includes(locHost)) return;
                            data.push(locHost);
                            cfg.set("autoClickSites", data);
                            t.showNotice(`已将当前站点加入自动打开站点列表！`);
                            renderSiteList({
                                key: "autoClickSites",
                                listId: "lhAutoClickSiteList",
                                countId: "lhAutoClickSiteCount",
                                label: "自动打开站点",
                                buttonId: "lhAddAutoClickSite",
                                currentId: "lhAutoClickCurrentHost",
                            });
                        });

                        $el("lhAddBlank").prop("checked", cfg.get("isAddBlank")).on("change", function () {
                            cfg.set("isAddBlank", this.checked);
                            applyNewTabState();
                        });
                        $el("lhRelative").prop("checked", !!cfg.get("relative")).on("change", function () {
                            cfg.set("relative", this.checked);
                        });

                        renderSiteList({
                            key: "defaultTargetSites",
                            listId: "lhDefaultTargetList",
                            countId: "lhDefaultTargetCount",
                            label: "保持默认打开站点",
                            buttonId: "lhAddDefaultTarget",
                            currentId: "lhDefaultTargetCurrentHost",
                        });
                        $el("lhAddDefaultTarget").on("click", () => {
                            let data = getList("defaultTargetSites");
                            if (!locHost || data.includes(locHost)) return;
                            data.push(locHost);
                            cfg.set("defaultTargetSites", data);
                            t.showNotice(`已将当前站点设为保持默认打开方式！`);
                            renderSiteList({
                                key: "defaultTargetSites",
                                listId: "lhDefaultTargetList",
                                countId: "lhDefaultTargetCount",
                                label: "保持默认打开站点",
                                buttonId: "lhAddDefaultTarget",
                                currentId: "lhDefaultTargetCurrentHost",
                            });
                            applyNewTabState();
                        });
                        applyNewTabState();
                    },
                    willClose: () => {
                        if (!$popup || !$popup.length) return;
                        let $range = $popup.find("#lhLimitText");
                        if (!$range.length) return;
                        let len = Number($range.val());
                        if (len === 500) cfg.delete("textLength");
                        else cfg.set("textLength", len);
                    },
                });
            }

            return { open: showSettings };
            })();

            t.registerMenu('配置', () => SettingsPanel.open());
            
            function isConversionBlocked(node) {
                let el = node && (node.nodeType === 1 ? node : node.parentElement);
                if (!el || !el.closest) return false;
                return el.isContentEditable || !!el.closest(".no-linkify");
            }

            function listener(obj) {
                let e = obj.originalEvent.explicitOriginalTarget || obj.originalEvent.target,
                    isTextToLink = false;
                if (e && !e.href) {
                    let flag = !isConversionBlocked(e),
                        selectNode = null;
                    for (
                        let current = e, limit = 5;
                        current && current.localName !== "html" && current.localName !== "body" && limit > 0;
                        current = current.parentElement, limit--
                    ) {
                        if (current.localName === "a") {
                            e = current;
                            break;
                        } else if (
                            ["code", "pre"].some(
                                (tag) => tag === current.localName
                            )
                        ) {
                            let selection = getSelection(),
                                text = selection.toString();
                            if (url_regexp.test(text))
                                selectNode =
                                    selection.anchorNode || selection.focusNode;
                            else flag = false;
                            break;
                        }
                    }

                    if (e.localName !== "a" && flag) {
                        let node = selectNode || e;
                        if (node && node.nodeValue) e = text2Link(node);
                        if (e)
                            isTextToLink = true;
                    }
                }

                if (e && e.localName === "a" && typeof e.href === "string") {
                    let a = e;
                    if (/^magnet:\?xt=urn:btih:|^ed2k:\/\/\|file\||^thunder:\/\//i.test(a.href)) {
                        $(a).removeAttr('target');
                        if (isTextToLink) a.click();
                        return;
                    }
                    
                    if (a.host === "pan.baidu.com" && a.hash.startsWith("#/transfer/send?surl="))
                        return;

                    let pan = YunDisk.sites[YunDisk.mapHost(a.host)];
                    if (!cfg.get("excludeAll")) {         
                        if (!(pan
                              || cfg.get("excludeHosts").some(s => a.host.includes(s))
                              || cleanRedirectLink(a))
                            ) {
                            let text = a.textContent.trim().replace(/…$/, "");
                            if (RegExp("^(" + http_re_str + ")$").test(text)) {
                                if (LinkCore.isLinkTextHref(a.href)) {
                                    t.title(a, '【替换】');
                                    a.href = t.http(text, true);
                                }
                            }
                        }
                    }
                    
                    
                    pan = YunDisk.sites[YunDisk.mapHost(a.host)];
                    if (pan) YunDisk.addCode(a);
                    
                    if (isTextToLink) {
                        if (cfg.get("autoClickAll") || pan
                            || cfg.get("autoClickHosts").concat(YunDisk.pans).some(h => h === a.host)
                            || cfg.get("autoClickSites").some(h => h === locHost)) {
                            a.click();
                        }
                    }
                    
                    if (/^https?:\/\/www\.nruan\.com\/(page\/\d+)?/i.test(a.href))
                        $(a).removeAttr('target');
                    
                    add_blank(a);
                }
            }
            
            let url_regexp_g = new RegExp(url_regexp, "ig");

            function text2Link(node) {
                let text = node.nodeValue,
                    ancestorText = node.parentElement && node.parentElement.parentElement
                        ? node.parentElement.parentElement.textContent : "";
                if (LinkCore.canConvertText(text, ancestorText, cfg.get("textLength"))) {
                    let parent = null;
                    if (locHost === "tieba.baidu.com") {
                        if (node.parentElement && ((node.parentElement.localName === "div" && node.parentElement.id.match(/^post_content_\d+$/)) ||
                           (node.parentElement.localName === "span" && node.parentElement.className === "lzl_content_main"))) {
                            text = node.parentElement.innerText;
                            parent = node.parentElement;
                        }
                    }

                    let result = url_regexp_g.test(text),
                        span = null,
                        isMail = false;
                    if (result) {
                        span = $("<span class='text2Link'></span>");
                        let appendText = (str) => {
                            if (!parent) {
                                if (str) span.append(document.createTextNode(str));
                                return;
                            }
                            str.split("\n").forEach((line, i) => {
                                if (i) span.append(document.createElement("br"));
                                if (line) span.append(document.createTextNode(line));
                            });
                        };
                        let link = (attrs, label) => $("<a>").attr(attrs).text(label)[0];

                        url_regexp_g.lastIndex = 0;
                        let lastIndex = 0,
                            match;
                        while ((match = url_regexp_g.exec(text)) !== null) {
                            if (!match[0]) {
                                url_regexp_g.lastIndex++;
                                continue;
                            }
                            if (match.index > lastIndex)
                                appendText(text.slice(lastIndex, match.index));
                            let $1 = match[0],
                                anchor;
                            let trimmed = LinkCore.trimTrailingPunct($1);
                            if (trimmed && trimmed !== $1) {
                                $1 = trimmed;
                                url_regexp_g.lastIndex = match.index + $1.length;
                            }
                            let parsed = LinkCore.parseTextLink($1);
                            if (parsed.isMail) isMail = true;
                            anchor = link(parsed.attrs, $1);
                            span.append(anchor);
                            lastIndex = url_regexp_g.lastIndex;
                        }
                        if (lastIndex < text.length)
                            appendText(text.slice(lastIndex));

                        if (parent) $(parent).html(span);
                        else if (isMail) $(node).replaceWith(span.html());
                        else $(node).replaceWith(span);
                    }

                    return !isMail && span && span.children("a")[0];
                }
            }

            function cleanRedirectLink(a) {
                let result = LinkCore.cleanRedirect({
                    href: a.href,
                    textContent: a.textContent,
                    host: a.host,
                    currentHref: locHref,
                });
                if (!result) return;
                if (result.changed) {
                    t.title(a, result.mark);
                    a.href = result.href;
                }
                return true;
            }

            // 给链接添加[target="_blank"]属性
            function add_blank(a) {
                let defaultTargetSites = cfg.get("defaultTargetSites"),
                    isAddBlank = cfg.get("isAddBlank"),
                    isDefault = defaultTargetSites.some((s) => s == location.host),
                    relative = isAddBlank && !isDefault ? cfg.get("relative") : false;
                if (LinkCore.shouldAddBlankTarget({
                    href: a.href,
                    target: a.target,
                    innerText: a.innerText,
                    rel: a.attributes.rel ? a.attributes.rel.value.toLowerCase() : "",
                    className: a.className,
                    rawHref: a.attributes.href && a.attributes.href.nodeValue,
                    isRootHref: a.href == location.origin + "/",
                    isDefaultSite: isDefault,
                    isAddBlank,
                    relative,
                    isAmazonHost: locHost === "www.amazon.com",
                })) a.target = "_blank";
            }
            
    }
});