// ==UserScript==
// @name            链接助手（增强版）
// @namespace       https://github.com/YU1O/userscripts/tree/main/link-helper-plus
// @homepageURL     https://github.com/YU1O/userscripts/tree/main/link-helper-plus
// @include         *
// @version         3.1.3
// @author          一个北七, YU1O
// @run-at          document-body
// @description     基于 一个北七 的「链接助手」V2.0.2 重写精简：支持全网主流网盘和小众网盘自动填写密码；文本转链接；移除链接重定向；新标签打开链接
// @icon            https://cdn.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/icon.png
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

    const exactCodeReCache = new Map(),
        scanCodeReCache = new Map(),
        hashCodeReCache = new Map(),
        otherMatcherCache = new Map(),
        MAX_SCAN_NODES = 500,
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
        CTPAN_HOSTS = new Set(["dl.sixyin.com", "dw.yxssp.com", "down.sxpdf.com", "dl.ooopn.com", "pd.ggtrj.com", "72k.us", "u.yfxj91.top"]),
        CLOUDREVE_HOSTS = new Set(["cloud.qingstore.cn", "cncncloud.com", "ilolita945.softether.net:5212", "my-file.cn",
            "pan.bilnn.com", "drive.dnxshare.cn", "pan.mba", "pan.oddba.cn", "pan.adycloud.com", "pan.yrxitong.com", "disk.onji.cn", "www.naikuai.cn"]),
        HOST_ALIASES = new Map([
            ["1drv.ms", "onedrive.live.com"],
            ["alywp.net", "www.alipan.com"],
            ["www.yun.cn", "drive.uc.cn"],
            ["yun.cn", "drive.uc.cn"],
            ["guangyapan.com", "www.guangyapan.com"],
        ]);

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
                "\\s*(?:提[取示]|访问|查阅|取件|密\\s*|口令|艾|Extracted-code|key|password|pwd)[码碼]?(?:--)?[】\\])）]?\\s*[\\u4e00-\\u9fa5]?[:： （(是为]?\\s*(" +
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

    let host_suffix = "(?:com|cn|org|net|info|tv|cc|gov|edu|nz|me|io|ke|im|top|xyz|app|moe|in|pw|one|co|ml|art|vip|cam|fun)\\b",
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
    
    let YunDisk = {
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
        ],

        mapHost(host) {
            for (let [re, target] of HOST_RULES)
                if (re.test(host))
                    return target;

            if (CTPAN_HOSTS.has(host) || t.get("ctpanHosts", []).includes(host))
                return "ctfile.com";
            if (CLOUDREVE_HOSTS.has(host) || t.get("cloudreveHosts", []).includes(host))
                return "cloudreve";

            return HOST_ALIASES.get(host) || host;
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
                let input = $(site.inputSelector + (site.hidden ? "" : ":visible")),
                    button = $(site.buttonSelector);
                function click() {
                    if (site.clickTimeout)
                        setTimeout(() => {
                            button = $(site.buttonSelector);
                            if (button[0]) button[0].click();
                        }, site.clickTimeout);
                    else if (button[0]) button[0].click();
                }

                let codeRe = getExactCodeRe(site.regStr),
                    pwdParam = typeof site.password === "string" ? site.password : "password",
                    candidates = [t.search(location, ["password", "pwd", pwdParam]), t.safeDecode(t.hashcode())];
                if (site.store) candidates.unshift(t.get(host, false));
                let code = candidates.find(c => c && codeRe.test(c));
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

                if (site.reverse) {
                    click();
                    input.val(code);
                    if (site.inputEvent)
                        input[0].dispatchEvent(new InputEvent("input"));
                } else if (site.inputEvent) {
                    let tid = setInterval(() => {
                        input.val(code);
                        if (input.val() !== "") {
                            if (InputEvent) {
                                input[0].dispatchEvent(
                                    new InputEvent("input")
                                );
                            } else if (KeyboardEvent) {
                                input[0].dispatchEvent(
                                    new KeyboardEvent("input")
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
                let codeRe = getExactCodeRe(site.regStr),
                    other = getOtherMatchers(mapped, this.sites),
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
                } else if (site.pathHash) {
                    if (a.pathname.match(/\/f\/\w+/))
                        a.href = a.href.replace("f/", "#/share-detail?id=");
                } else if (site.searchPath) {
                    if (!a.search)
                        a.search = "?path=%2F";
                }

                if (site.password) {
                    let result = t.safeDecode(a.hash).match(getHashCodeRe(site.regStr));
                    if (result) {
                        if (!t.search(a, ["password", "pwd", pwdParam]))
                                a.search = a.search ? a.search + "&" + pwdParam + "=" + encodeURIComponent(result[1]) : pwdParam + "=" + encodeURIComponent(result[1]);
                        a.hash = "";
                    }
                }
                
                if (!codeRe.test(t.safeDecode(t.hashcode(a))) && !codeRe.test(t.search(a, ["password", "pwd", pwdParam]))) {
                    let reg = getScanCodeRe(site.regStr),
                        code = reg.exec($(a).text().trim());
                    if (code && (/^http/.test(code[1]) || /^http/.test(code[2])))
                        code = null;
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
                                code = reg.exec(text.trim());
                                if (code && (/^http/.test(code[1]) || /^http/.test(code[2])))
                                    code = null;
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

                .lh-popup {
                    font-size: 1em;
                    font: 16px/1.5 'Microsoft Yahei',arial,helvetica,sans-serif;
                }

                .lh-content {
                    padding: 0;
                }
                
                .lh-close {
                    box-shadow: none;
                }

                .lh-close:focus {
                    box-shadow: none;
                }


                .lh-menu {
                    margin: 0;
                    padding: 0;
                    list-style: none;
                    font-size: 18px;
                }

                .lh-item {
                    padding-top: 20px;
                    margin-bottom: 0;
                }

                .lh-item label{
                    font-weight: normal;
                    display: inline-block;
                    font-size: 18px;
                    margin-bottom: 0;
                }

                .lh-item input {
                    -webkit-appearance: auto !important;
                    background: white;
                    width: auto;
                    height: auto;
                    float: none;
                    margin-bottom: 0;
                    border: 1px solid #e2e2e2;
                    font-size: 18px;
                    padding: 0;
                }

                .lh-item input[type="range"] {
                    display: inline-block;
                }

                .lh-item select {
                    width: auto;
                    border: 1px solid #e2e2e2;
                    font-size: 16px;
                    display: inline-block;
                    background-color: #f8f8f8;
                    color: #aaaaaa;
                    padding: 0 30px 0 2px;
                    border-radius: 3px;
                    height: 30px;
                    line-height: 28px;
                    outline: none;
                    appearance: none;
                    background-image: url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAANCAYAAAC+ct6XAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAyJpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuMC1jMDYwIDYxLjEzNDc3NywgMjAxMC8wMi8xMi0xNzozMjowMCAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiB4bWxuczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1sbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9SZXNvdXJjZVJlZiMiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIENTNSBNYWNpbnRvc2giIHhtcE1NOkluc3RhbmNlSUQ9InhtcC5paWQ6RjBBRUQ1QTQ1QzkxMTFFMDlDNDdEQzgyNUE1RjI4MTEiIHhtcE1NOkRvY3VtZW50SUQ9InhtcC5kaWQ6RjBBRUQ1QTU1QzkxMTFFMDlDNDdEQzgyNUE1RjI4MTEiPiA8eG1wTU06RGVyaXZlZEZyb20gc3RSZWY6aW5zdGFuY2VJRD0ieG1wLmlpZDpGMEFFRDVBMjVDOTExMUUwOUM0N0RDODI1QTVGMjgxMSIgc3RSZWY6ZG9jdW1lbnRJRD0ieG1wLmRpZDpGMEFFRDVBMzVDOTExMUUwOUM0N0RDODI1QTVGMjgxMSIvPiA8L3JkZjpEZXNjcmlwdGlvbj4gPC9yZGY6UkRGPiA8L3g6eG1wbWV0YT4gPD94cGFja2V0IGVuZD0iciI/Pk5mU4QAAACUSURBVHjaYmRgYJD6////MwY6AyaGAQIspCieM2cOjKkIxCFA3A0TSElJoZ3FUCANxAeAWA6IOYG4iR5BjWwpCDQCcSnNgxoIVJCDFwnwA/FHWlp8EIpHSKoGgiggLkITewrEcbQO6mVAbAbE+VD+a3IsJTc7FQAxDxD7AbEzEF+jR1DDywtoCr9DbhwzDlRZDRBgACYqHJO9bkklAAAAAElFTkSuQmCC);
                    background-position: center right;
                    background-repeat: no-repeat;
                }

                .lh-item button {
                    border: 1px solid #e2e2e2;
                    font-size: 16px;
                    padding: 2px 5px;
                    border-radius: 10px;
                    color: #000;
                    background-color: #f0f0f0;
                }

                .lh-item button:hover {
                    background-color: #3e97eb;
                    color: white;
                }

                @keyframes hover-color {
                    from {
                        border-color: #e2e2e2;
                    }
                    to {
                        border-color: #3e97eb;
                    } 
                }

                .lh-item input[type="checkbox"] {
                    display: none;
                    position: absolute;
                }

                .lh-item input[type="checkbox"]+span {
                    position: relative;
                    padding-left: 30px;
                    cursor: pointer;
                }

                .lh-item input[type="checkbox"]+span:hover:before {
                    animation-duration: 0.4s;
                    animation-fill-mode: both;
                    animation-name: hover-color;
                }

                .lh-item input[type="checkbox"]+span:before {
                    position: absolute;
                    top: 2px;
                    left: 5px;
                    display: inline-block;
                    width: 20px;
                    height: 20px;
                    content: "";
                    border: 1px solid #e2e2e2;
                    border-radius: 3px;
                }

                .lh-item input[type="checkbox"]+span:after {
                    position: absolute;
                    display: none;
                    content: "";
                    top: 4px;
                    left: 12px;
                    box-sizing: border-box;
                    width: 6px;
                    height: 12px;
                    transform: rotate(45deg);
                    border-width: 2px;
                    border-style: solid;
                    border-color: #fff;
                    border-top: 0;
                    border-left: 0
                }

                .lh-item input[type="checkbox"]:checked+span:before {
                    animation-name: none;
                    border: #3e97eb;
                    background: #3e97eb;
                }

                .lh-item input[type="checkbox"]:checked+span:after {
                    display: block;
                }
            `);
            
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
                let html = `<ul class="lh-menu">
                    <li class="lh-item">
                        <label title="勾选此项可关闭移除链接重定向功能">
                            <input type="checkbox" id="excludeAll" />
                            <span style="color: red">*</span>
                        </label>
                        <label title="例外域名对应的链接不会被净化或替换, 误净化或误替换时可添加以不移除重定向">
                            <input list="excludeHosts" id="excludeHost" placeholder="例外域名" />
                        </label>
                        <button id="addExcludeHost" title="添加例外域名">添加</button>
                        <datalist id="excludeHosts"></datalist>
                    </li>
                    <li class="lh-item">
                        <label title="默认500，步进50">
                            文本转链接的字符数限制
                            <br />
                            <input type="range" id="limitText" min="200" max="800" step="50" />
                            <br />
                            <span>500</span>
                        </label>
                    </li>
                    <li class="lh-item">
                        <label title="勾选后所有文本转链接后自动打开">
                            <input type="checkbox" id="autoClickAll" />
                            <span style="color: red">*</span>
                        </label>
                        <label title="域名对应的文本转链接后自动打开">
                            <input list="autoClickHosts" id="autoClickHost" placeholder="自动打开域名" />
                        </label>
                        <button id="addAutoClickHost" title="添加自动打开域名">添加</button>
                        <datalist id="autoClickHosts"></datalist>
                    </li>
                    <li class="lh-item">
                        <button type="button" id="autoClick" title="当前站点的文本转链接后自动打开">自动打开链接文本</button>
                        <select id="autoClickSites" title="自动打开链接文本的站点" style="display: none"></select>
                        <button id="removeAutoClick" title="删除文本转链接后自动打开的站点" style="display: none">删除</button>
                    </li>
                    <li class="lh-item lh-target-blank">
                        <label title="启用新标签打开链接功能">
                            <input id="addBlank" type="checkbox" />
                            <span>新标签打开链接</span>
                        </label>
                        <label title="新标签打开相对链接，不勾选新标签打开时无法更改此项" style="margin-left: 20px">
                            <input id="relative" type="checkbox" />
                            <span>相对链接</span>
                        </label>
                    </li>
                    <li class="lh-item">
                        <button type="button" id="defaultTarget" title="当前站点的链接保持默认打开方式，优先级最高，多用于文档教程类网站">保持链接默认打开方式</button>
                        <select id="defaultTargetSites" title="链接保持默认打开方式的站点" style="display: none"></select>
                        <button id="removeDefault" title="删除链接默认打开方式的站点" style="display: none">删除</button>
                    </li>
                </ul>`;

                Swal.fire({
                        title: '链接助手配置',
                        html,
                        showCloseButton: true,
                        showConfirmButton: false,
                        customClass: {
                            popup: "lh-popup",
                            content: "lh-content",
                            closeButton: "lh-close"
                        },
                        didRender: () => {
                            
                            checkbox("excludeAll");
                            
                            datainput("excludeHost", "#addExcludeHost", "例外");
                            
                            $("#addExcludeHost")
                            .on("mouseenter", o => $("#excludeHost").trigger("blur"));
                            
                            let len = t.get("textLength", 500);
                            if(len != 500) $("#limitText").val(len).nextAll("span").text(len);
                            $("#limitText").on("input", o => $(o.target).nextAll("span").text($(o.target).val()));
                            
                            checkbox("autoClickAll");
                            
                            datainput("autoClickHost", "#addAutoClickHost", "自动打开");
                            
                            $("#addAutoClickHost")
                            .on("mouseenter", o => $("#autoClickHost").trigger("blur"));
                            
                            select("autoClickSites", "#autoClick");
                            
                            $("#removeAutoClick").on("click", async o => {
                                let autoClickSites = t.get("autoClickSites", []),
                                    select = $("#autoClickSites"),
                                    selected = select[0].selectedOptions[0],
                                    value = selected.value;
                                if (await confirmDelete(`是否删除自动打开站点[${value}]？`)) {
                                    autoClickSites = autoClickSites.filter(s => s != value);
                                    if (autoClickSites.length)
                                        t.set("autoClickSites", autoClickSites);
                                    else
                                        t.delete("autoClickSites");
                                }
                                showSettings();
                            });
                            
                            $("#autoClick").on("click", o => {
                                let autoClickSites = t.get("autoClickSites", []),
                                    select = $("#autoClickSites");
                                autoClickSites.push(locHost);
                                select.append(`<option value="${locHost}" selected>${locHost}</option>`);
                                t.set("autoClickSites", autoClickSites);
                                $("#autoClick").hide();
                                select.show();
                                $("#removeAutoClick").show();
                            });
                            
                            checkbox("isAddBlank", true, "#addBlank");

                            checkbox("relative");
                            
                            select("defaultTargetSites", "#defaultTarget, .lh-target-blank");
                            
                            $("#removeDefault").on("click", async o => {
                                let defaultSites = t.get("defaultTargetSites", []),
                                    select = $("#defaultTargetSites"),
                                    selected = select[0].selectedOptions[0],
                                    value = selected.value;
                                if (await confirmDelete(`是否删除保持默认打开方法站点[${value}]？`)) {
                                    defaultSites = defaultSites.filter(s => s != value);
                                    if (defaultSites.length)
                                        t.set("defaultTargetSites", defaultSites);
                                    else
                                        t.delete("defaultTargetSites");
                                }
                                showSettings();
                            });
                            
                            $("#defaultTarget").on("click", o => {
                                let defaultSites = t.get("defaultTargetSites", []),
                                    select = $("#defaultTargetSites");
                                defaultSites.push(locHost);
                                select.append(`<option value="${locHost}" selected>${locHost}</option>`);
                                t.set("defaultTargetSites", defaultSites);
                                $("#defaultTarget").hide();
                                select.show();
                                $("#removeDefault").show();
                                $("#addBlank").parents("li").fadeOut();
                                $("#relative").parents("li").fadeOut();
                            });
                        },
                        willClose: () => {
                            let len = $("#limitText").val();
                            if (len != "500" || t.get("textLength", false)) t.set("textLength", len);
                        },
                    });
                
                function checkbox(name, value = false, selector = "#" + name) {
                    let checked = t.get(name, value),
                        current = $(selector),
                        next = current.parent().next().children();
                    current.prop("checked", checked);
                    if (next.length) {
                        if (next.prop("type") === "checkbox") checked = !checked;
                        next.prop("disabled", checked);
                    }
                    
                    current.on("change", o => {
                        let checked = o.target.checked;
                        t.set(name, checked);
                        if (next.length) {
                            if (next.prop("type") === "checkbox") checked = !checked;
                            next.prop("disabled", checked);
                        }
                    });
                }
                
                function select(name, hide = "") {
                    let data = t.get(name, []),
                        select = $("#" + name);
                    if (data.length) {
                        for (let d of data) {
                            if (d === locHost) {
                                hide && $(hide).hide();
                                select.append(`<option value="${d}" selected>${d}</option>`);
                            } else
                                select.append(`<option value="${d}">${d}</option>`);
                        }
                        select.show().next("button").show();
                    }
                }
                
                function datalist(name) {
                    let data = t.get(name, []),
                        list = $("#" + name);
                    if (data.length) {
                        for (let d of data)
                        list.append(`<option value="${d}"></option>`);
                    }
                }
                
                function datainput(inputId, btnSlt, title) {
                    let name = inputId + "s",
                        inputSlt = "#" + inputId;
                    datalist(name);
                    
                    
                    $(inputSlt).on("change", o => {
                        let data = t.get(name, []),
                            host = o.target.value.trim();
                        
                        if (data.includes(host))
                            $(btnSlt).prop("title", `删除${title}域名`).text("删除").one("click", async o => {
                                if (await confirmDelete(`是否删除${title}域名<${host}>？`)) {
                                    let data = t.get(name, []).filter(d => d != host);
                                    if (data.length)
                                        t.set(name, data);
                                    else
                                        t.delete(name);
                                    t.showNotice(`删除${title}域名<${host}>成功！`);
                                }
                                showSettings();
                            });
                        else
                            $(btnSlt).prop("title", `添加${title}域名`).text("添加").one("click", o => add(name, inputSlt));
                    });
                }
                
                function add(name, selector) {
                    let node = $(selector),
                        value = node.val();
                    if (value && !value.includes("example.com") && value.match(/^[-\w]+(?:\.[-\w]+)+$/)) {
                        let data = t.get(name, []),
                            list = $("#" + name);
                        data.push(value);
                        t.set(name, data);
                        node.val("");
                        list.append(`<option value="${value}"></option>`);
                        t.showNotice(`添加域名<${value}>成功！`);
                    } else t.showNotice("请输入有效域名！");
                }
            }
            
            t.registerMenu('🔗配置', showSettings);
            
            function listener(obj) {
                let e = obj.originalEvent.explicitOriginalTarget || obj.originalEvent.target,
                    isTextToLink = false;
                if (e && !e.href) {
                    let flag = true,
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
                    if (!t.get("excludeAll", false)) {         
                        if (!(pan
                              || t.get("excludeHosts", []).some(s => a.host.includes(s))
                              || cleanRedirectLink(a))
                            ) {
                            let text = a.textContent.trim().replace(/…$/, "");
                            if (RegExp("^(" + http_re_str + ")$").test(text)) {
                                if (isLinkText(a)) {
                                    t.title(a, '【替换】');
                                    a.href = t.http(text, true);
                                }
                            }
                        }
                    }
                    
                    
                    pan = YunDisk.sites[YunDisk.mapHost(a.host)];
                    if (pan) YunDisk.addCode(a);
                    
                    if (isTextToLink) {
                        if (t.get("autoClickAll", false) || pan
                            || t.get("autoClickHosts", []).concat(YunDisk.pans).some(h => h === a.host)
                            || t.get("autoClickSites", []).some(h => h === locHost)) {
                            a.click();
                        }
                    }
                    
                    if (/^https?:\/\/www\.nruan\.com\/(page\/\d+)?/i.test(a.href))
                        $(a).removeAttr('target');
                    
                    add_blank(a);
                }
            }
            
            let url_regexp_g = new RegExp(url_regexp, "ig");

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

            function text2Link(node) {
                let text = node.nodeValue,
                    ancestorText = node.parentElement && node.parentElement.parentElement
                        ? node.parentElement.parentElement.textContent : "";
                if (!["flashget://", "qqdl://", "tg://", "ss://", "ssr://", "vmess://", "trojan://", "115://", "aliyunpan://", "bdpan://", "BDLINK"].some(p => text.includes(p)) && ![/SHA-?(1|256)/i, /MD-?5/i].some(e => e.test(ancestorText)) && text.length < t.get("textLength", 500)) {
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
                            let trimmed = trimTrailingPunct($1);
                            if (trimmed && trimmed !== $1) {
                                $1 = trimmed;
                                url_regexp_g.lastIndex = match.index + $1.length;
                            }
                            if ($1.includes("@") && !$1.match(/^https?:\/\/|\/@?|^magnet:/i)) {
                                isMail = true;
                                anchor = link({ class: "text2Link", href: "mailto:" + $1 }, $1);
                            } else if (/^https?:\/\//i.test($1)) {
                                anchor = link({ href: $1, target: "_blank" }, $1);
                            } else if (/^thunder:\/\//i.test($1)) {
                                anchor = link({ href: $1, title: "使用迅雷下载" }, $1);
                            } else if (/^ed2k:\/\//i.test($1)) {
                                anchor = link({ href: $1, title: "使用BT软件下载" }, $1);
                            } else if (/^magnet:\?xt=urn:btih:/i.test($1)) {
                                anchor = link({
                                    href: "magnet:?xt=urn:btih:" + $1.replace(/^magnet:\?xt=urn:btih:/i, ""),
                                    title: "使用BT软件下载"
                                }, $1);
                            } else if (/^(?:\/?s)?\/[\w\-_]{23}$|^(?:\/?s)?\/\w{7,8}$/.test($1)) {
                                anchor = link({
                                    href: "https://pan.baidu.com/s/" + $1.replace(/^(?:\/?s)?\//, ""),
                                    target: "_blank"
                                }, $1);
                            } else {
                                anchor = link({ href: "https://" + $1, target: "_blank" }, $1);
                            }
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

            function isLinkText(a) {
                let keywords = [
                    "jump.bdimg.com/safecheck/index?url=",
                    "jump2.bdimg.com/safecheck/index?url=",
                    "iphone.myzaker.com/zaker/link.php?pk=",
                    "www.coolapp.wang/goto/",
                ];
                return keywords.some((k) => a.href.includes(k));
            }

            let excludes = [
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

            function cleanRedirectLink(a) {
                if (!(["login", "logout", "signin", "signup", "signout", "auth", "oauth", "translate.google.com", "/images/"].some(k => a.href.includes(k))
                    || /登录|登入|登出|退出|注册|login|logout|signin|signup|signout/i.test(a.textContent)
                    || excludes.some((s) => a.host.includes(s)))
                ) {
                    let reg = new RegExp("^((?:http|https|\\/|\\%2F)(?:.*?[?&].+?=|.*?[?&]))(" + http_re_str + ")", "i"),
                        decodedHref = t.safeDecode(a.href),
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
                        if (!t.safeDecode(locHref).replace(/https?:\/\//, "").includes(temp.split("&")[0])) {
                            if (!/t\d+\.html/i.test(temp)) {
                                let href = t.safeDecode(
                                    t.safeDecode(
                                        t.http(result[2])
                                    )
                                );

                                t.title(a, "【净化】");
                                if (!href.includes("?") && href.includes("&") || a.host.includes("google.com"))
                                    a.href = href.split("&")[0];
                                else a.href = href.replace(/______/g, ".");
                            }
                            return true;
                        }
                    } else {
                        reg = new RegExp("((?:http|https|\\/|\\%2F)(?:.*[?&].+?=|.*[?&]|.*\\/(?:go|goto|link)\\/))(" + base64_re_str + ")", "i");
                        result = reg.exec(decodedHref);
                        if (result) {
                            try {
                                let temp = new TextDecoder().decode(
                                    Uint8Array.from(atob(result[2]), c => c.charCodeAt(0))
                                );
                                if (temp.match("^" + http_re_str + "$")) {
                                    t.title(a, '【Base64】');
                                    a.href = temp;
                                    return true;
                                }
                            } catch (err) {}
                        }
                    }
                }
            }

            // 给链接添加[target="_blank"]属性
            function add_blank(a) {
                let defaultTargetSites = t.get("defaultTargetSites", []),
                    isAddBlank = t.get("isAddBlank", true),
                    isDefault = defaultTargetSites.some((s) => s == location.host);
                if (isAddBlank && !isDefault) {
                    let result =
                            a.href == "" || a.target == "_blank" ||
                            /javascript[\w:;()]+/.test(a.href) ||
                            /\/\w+-\d+-\d+\.html|.+page\/\d+|category-\d+_?\d*/.test(
                                a.href
                            ) ||
                            /[前后後上下首末].+[页頁篇张張]|^\.*\s*\d+\s*\.*$|^next$|^previous$|^[＜＞]$/i.test(
                                a.innerText
                            ) ||
                            ["prev", "next"].some(
                                (r) =>
                                    a.attributes.rel &&
                                    r == a.attributes.rel.value.toLowerCase()
                            ) ||
                            ["prev", "next", "nxt"].some((r) =>
                                typeof a.className === "string" && a.className.includes(r)
                            ) ||
                            a.href == location.origin + "/" ||
                            /^#/.test(a.attributes.href && a.attributes.href.nodeValue) ||
                            a.href.endsWith(".user.js"),
                        relative = t.get("relative", false);
                    if (!relative && locHost !== "www.amazon.com")
                        result =
                            result ||
                            !/^(?:https?:|\/\/).+/.test(
                                a.attributes.href && a.attributes.href.nodeValue
                            );
                    if (!result) a.target = "_blank";
                }
            }
            
    }
});