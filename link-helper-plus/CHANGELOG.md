# Changelog — 链接助手

本文件只记链接助手的逐版改动；仓库里其它脚本各自维护自己的 CHANGELOG。3.0.0 起为基于 [一个北七 的「链接助手」](https://github.com/oneNorth7/LinkHelper) V2.0.2 从头重写精简的版本。

## 3.2.6 (2027-01-01) — 域名存活巡检与失效域名清理

- 新增 `tools/check-sites.mjs` 域名存活巡检工具（`npm run check-sites`）：读取 `SITE_DATA.sites`、`SITE_DATA.pans`、`HOST_ALIASES`、`CTPAN_HOSTS`、`CLOUDREVE_HOSTS` 的域名做 DNS 与 HTTPS 探测，输出正常 / 注意 / 失败报告；只检测、不改规则。
- 按巡检与复测结果移除 9 个已失效域名：`CTPAN_HOSTS` 移除 `dl.sixyin.com`、`dl.ooopn.com`、`u.yfxj91.top`；`CLOUDREVE_HOSTS` 移除 `my-file.cn`、`pan.oddba.cn`、`pan.adycloud.com`、`pan.yrxitong.com`、`disk.onji.cn`、`ilolita945.softether.net:5212`。
- `MAINTAINING.md` 补充域名存活巡检的用法说明，`package.json` 增加 `check-sites` 脚本入口。

## 3.2.5 (2027-01-01) — 文本转链接、提取码规则与站点补充

- 文本转链接跳过 `contentEditable` 编辑区，避免在在线编辑器、富文本框内把文本替换成链接影响光标和编辑。
- 支持用 `.no-linkify` 标记跳过文本转链接。
- 文本链接识别补充 `site`、`online`、`club`、`shop`、`store`、`cloud`、`live`、`dev`、`design` 等常见新通用顶级后缀。
- 核心测试补充编辑区、`.no-linkify` 和新后缀的回归用例。
- `getScanCodeRe` 排除“解压密码/压缩密码”（含繁体），避免把解压密码误识别为网盘提取码。
- 新增选中文本提取码解析：点击网盘链接时优先使用选中文本中符合当前站点规则的提取码，支持坚果云等 4–16 位站点码；选中内容无效时回退到页面扫描。
- 自动填码派发的 `input` 事件统一使用 `{bubbles: true}`，兼容依赖事件委托的站点；构造器判断改为 `typeof InputEvent !== "undefined"` / `typeof KeyboardEvent !== "undefined"`，避免运行环境缺少构造器时报错。
- 新增北航云盘（`bhpan.buaa.edu.cn`）自动填码站点规则，真实分享页选择器验证通过。经核对，Dubox 已不可用、`own-cloud.cn` 已停运、`eyun.baidu.com` 旧域名只跳转企业版宣传页（新版企业分享页 `pan.baidu.com/e/verify` 由现有百度规则覆盖），三者不加入站点表。
- 核心与纯函数测试补充全部新增后缀、选中文本长码与不匹配校验、选中文本无效回退、输入事件冒泡、新站点自动填码与站点清单回归用例。

## 3.2.4 (2027-01-01) — 跳转目标地址白名单校验

- `LinkCore` 新增 `sanitizeRedirectUrl`，重定向还原结果统一通过 `new URL()` 校验，只允许 `http:` 与 `https:`，拒绝 `javascript:`、`data:`、`file:`、`mailto:`、`ftp:` 及畸形地址。
- `cleanRedirect` 的普通还原与 Base64 还原分支都接入该白名单校验。
- 新增 11 项纯函数单测，覆盖协议白名单与恶意目标拒绝场景。

## 3.2.3 (2027-01-01) — 采用 B 站品牌蓝

- 图标主色改为 B 站 Web 品牌蓝 `#00AEEC`。
- 配置面板主色同步改为 `#00AEEC`，悬停色改为 `#008AC5`，焦点描边、浅蓝底色、边框与提示配色同步调整为同一青蓝色系；文本转链接的 `#00699D` 保持不变。
- `@icon` 版本参数更新为 `?v=3.2.3`。

## 3.2.2 (2027-01-01) — 刷新脚本管理器图标缓存

- `@icon` 地址追加 `?v=3.2.2` 版本参数，绕过脚本管理器按 URL 缓存旧图标的问题；图标文件本身不变。

## 3.2.1 (2027-01-01) — 脚本名称精简

- 脚本 `@name` 从「链接助手（增强版）」改为「链接助手」，去掉括号后缀。
- README 标题与仓库根 README 的脚本索引名称同步更新；`@namespace` 与安装地址保持不变。

## 3.2.0 (2027-01-01) — 全量检查与收尾

- 全量复核重构后的配置层、`SiteData`、`LinkCore`、`YunDisk`、`SettingsPanel` 与启动监听流程，清理已删除站点遗留的无引用分支：`autoFill` 的 `reverse` / `hidden` 和 `addCode` 的 `pathHash`（原闪电盘、奶牛快传专用）。
- 回归测试补充：站点数据完整性与数量校验、文本转链接「邮箱后紧跟链接」顺序用例。
- 全量验证通过：核心回归 39/39、纯函数单测 87/87、配置面板交互回归 29/29，`node --check` 通过。

## 3.1.10 (2027-01-01) — 提取码匹配规则纯函数化（行为不变）

- 将提取码正则缓存与匹配逻辑收进 `LinkCore`：精确码、扫描码、hash 提取码、其他站点匹配器，以及 `findExactCode` / `matchScanCode` / `matchHashCode` 匹配入口。
- `YunDisk.autoFill` / `addCode` 改为调用 `LinkCore`，原有正则、缓存和提取码判断行为保持不变。
- 新增提取码匹配纯函数单测 23 项，纯函数单测共 81 项；核心回归 36/36、配置面板交互回归 29/29 通过。

## 3.1.9 (2027-01-01) — 内部重构：链接核心逻辑模块化（行为不变）

- 新增 `LinkCore` 纯逻辑模块，抽离 `trimTrailingPunct`、`canConvertText`、`parseTextLink`、`mapHost`、`isLinkTextHref`、`cleanRedirect`、`shouldAddBlankTarget`。
- 文本转链接、重定向净化、域名映射与新标签判断改为调用 `LinkCore`，DOM 操作仍由原有流程负责，判断规则和行为保持不变。
- 新增纯函数单测 58 项，核心回归 36/36、配置面板交互回归 29/29 通过。

## 3.1.8 (2027-01-01) — 内部重构：配置面板模块化（行为不变）

- 将配置面板的样式表、首次打开时的按需注入、删除确认弹窗与完整的 `showSettings` 逻辑统一封装进 `SettingsPanel` 模块，对外只暴露 `open()`。
- 菜单注册改为通过 `SettingsPanel.open()` 打开面板；DOM 结构、控件 ID、配置键、默认值、SweetAlert2 交互与面板样式保持不变。
- 核心回归 36/36、配置面板交互回归 29/29 通过。

## 3.1.7 (2027-01-01) — 内部重构（行为不变）

- 集中用户配置默认值与读写入口（`CONFIG_DEFAULTS` / `cfg`），网盘站点自身的提取码缓存保持原有读写方式。
- 将站点规则与 `pans` 自动打开域名数据拆为独立 `SITE_DATA`，`YunDisk` 保留原有 `sites` / `pans` 接口与填码逻辑。
- 配置面板的大段 CSS 从每个页面启动时注入改为首次打开配置面板时再注入；文本转链接的全局链接样式仍在启动时注入。
- 保留 SweetAlert2 的 `@require` 加载方式，避免站点 CSP 拦截动态脚本导致配置面板打不开。

## 3.1.6 (2027-01-01) — 图标改为纯浅蓝

- 图标改为纯浅蓝底 `#55B2F5` 的扁平版本，去掉渐变与径向高光，保留手绘链条图形、圆角方形与柔和投影；`@icon` 地址不变。

## 3.1.5 (2027-01-01) — 配置面板改版

- 配置弹窗改为加宽的卡片式布局（桌面两列、窄屏单列，内容超出时可滚动），字号与间距更紧凑；四个功能区分为「移除链接重定向」「文本转链接」「自动打开」「新标签打开」。
- 两个原来只显示红色 `*` 的开关改为完整文字标签；「启用移除链接重定向」改为正向勾选（默认勾选），继续兼容原有 `excludeAll` 配置。
- 例外域名、自动打开域名、自动打开站点、保持默认打开站点都改为标签列表，每个标签带直接删除按钮；域名输入支持回车添加，增加格式校验、重复校验和输入框下方内联错误提示。
- 自动打开区补充内置 `pans` 网盘名单说明；新标签区在关闭「新标签打开链接」时禁用相对链接选项；当前站点设为保持默认打开方式时显示提示并禁用新标签选项，不再隐藏整个选项区域。
- 配置面板配色采用原版链接助手的浅蓝色系（主色 `#3e97eb`），卡片、标签与提示底色同步改为浅蓝调；文本转链接的 `#00699d` 链接颜色保持不变。
- 保留全部原有配置键、默认值和 SweetAlert2 删除确认流程。

## 3.1.4 (2027-01-01) — TeraBox 自动打开支持

- `pans` 名单新增 TeraBox：`terabox.com`、`terabox.app`、`1024terabox.com`、`1024tera.com`、`teraboxshare.com`、`teraboxlink.com`、`terasharelink.com`、`terafileshare.com`，带 / 不带 `www.` 共 16 项；文本转链接后命中这些域名的链接会自动打开。
- 本次只加入自动打开名单，不新增 TeraBox 提取码自动填写规则。

## 3.1.3 (2027-01-01) — 真实站点回归修复

- 百度网盘：`pan.baidu.com` 的按钮选择器增加 `.verify-submit`，兼容新版企业版验证页 `pan.baidu.com/e/verify`；删除已失效的 `eyun.baidu.com` 站点规则（旧域名现在只会跳到企业版宣传页）。
- 城通网盘：适配改版后的分享页，输入框改为 `#ct-passcode, #passcode`，按钮改为 `button.ct-button-primary, button[type="submit"], button.btn-primary`，同时兼容旧页面。
- 360 安全云盘：域名映射补充新版分享子域 `*.link.yunpan.com`，原有输入框 / 按钮选择器保持不变。
- 删除文叔叔站点规则及 `wenshushu` / `wenxiaozhan` / `wss.*` 相关域名映射：当前公开分享页无需填码，旧选择器也不再出现。
- 小修清理：`@icon` 从 Gitee 地址迁到仓库内 `link-helper-plus/icon.png`（通过 jsDelivr 访问）并重新设计图标；配置面板中删除站点 / 域名时的原生 `confirm()` 统一改为 SweetAlert2 确认弹窗，确认或取消后自动回到配置面板。

## 3.1.2 (2027-01-01) — 优化提取码扫描性能

- 提取码扫描的兄弟节点读取从 `innerText` 改为 `textContent`，避免多次同步重排；跳过 `script` / `style` / `noscript` / `template` 节点。
- 给扫描加预算：最多检查 500 个节点、200000 个字符，超出上限时记录日志并停止，避免长帖/评论区卡顿。
- `mapHost` 的正则规则、硬编码域名名单和别名表改为模块级预编译/缓存；`addCode` 的站点匹配列表、提取码正则，以及 `autoFill` 重试时的提取码正则均按站点缓存，不再每次点击/重试重新构造。

## 3.1.1 (2027-01-01) — 升级前端依赖

- jQuery 3.5.1 → 4.1.0，SweetAlert2 10.15.5 → 11.27.2；pcbeta 站点单独引入的 SweetAlert2 CSS 同步升到 11.27.2。
- 适配 jQuery 4：触发输入框失焦从 `.blur()` 简写改为 `.trigger("blur")`；其余用到的选择器、事件和 DOM 方法均在本地回归中验证。
- README 的自动更新说明改为“平时只推 `main`，按需打 tag”，与当前发布方式一致。

## 3.1.0 (2027-01-01) — 更新网盘域名与站点表

- 删除已停运或失效的站点规则：新浪微盘、网易网盘、曲奇云、小麦魔方、萌云、闪电盘、奶牛快传；同时删除对应别名映射和 `addCode` 里的奶牛快传特判。萌云原规则改为内部通用的 `cloudreve` 规则，保留 `cloudreveHosts` 功能。
- 域名更新：阿里云盘主域改为 `www.alipan.com` 并保留 `aliyundrive.com` / `alywp.net` 映射；移动云盘改为 `yun.139.com` 并保留 `caiyun.139.com` 映射；123 云盘补齐 `123pan.cn`、`123684.com` / `123865.com` / `123912.com` 等别名与 `*.share.123pan.cn` 子域；蓝奏云只映射当前可用镜像；360 补 `yunpan.com`，115 补 `115cdn.com`，文叔叔补 `wss.*` / `wenxiaozhan.*` 等别名；UC 改用 `drive.uc.cn`；删除 `feixin.10086.cn`、`ws28.cn` 等失效别名。
- 新增站点规则：夸克网盘（`pan.quark.cn`）、UC 网盘（`drive.uc.cn`）、联通云盘（`pan.wo.cn`）、小飞机网盘（`share.feijipan.com`）、光鸭云盘（`www.guangyapan.com`）。
- 选择器实测更新：同步修正阿里云盘、115、移动云盘、123 云盘因页面改版而失效的输入框 / 按钮选择器；新增站点均按当前分享页补齐选择器。
- 提取码写回：`password` 支持配置为参数名（`pwd` / `code`），夸克 / 123 云盘写 `?pwd=`，小飞机 / 光鸭写 `?code=`；`autoFill` 读取提取码时也识别站点自定义参数。
- `pans` 名单清理云中转、一起写、库云、飞猫云（2 个域名）、GD DISK、字节网盘共 7 个失效域名，新增 PikPak（`mypikpak.com`）。
- 同步更新 README 与 `@exclude`（移除已失效的一起写排除项）。

## 3.0.7 (2027-01-01) — 网盘自动填码等待重试

- 网盘自动填码：从固定等待一次的 `setTimeout` 改为在 10 秒超时内每 300ms 重试，适配异步渲染或初始隐藏的输入框；发现输入框后立即填码并停止重试，无可用提取码、已有错误提示或找不到输入框时只记录一次日志后停止。
- 自动填码：存在有效提取码但输入框尚未出现时不再误报「无需填写密码!」，改为等待输入框渲染；无提取码且无输入框时保持原日志并立即结束。

## 3.0.6 (2027-01-01) — 测试回归修复

- 文本转链接：修复大写 `MAGNET:` 磁力链被误生成 `https://MAGNET:?...` 的问题；修复 URL 末尾英文句号等标点、磁力链 `&dn=` 后缀后的中文标点/文字被吞进链接的问题。
- 新标签打开：修复 `rel="prev"` / `rel="next"` 翻页判断把 `Attr` 对象当字符串比较、导致判断失效的问题。
- 移除链接重定向：支持两层 URL 编码的重定向地址净化。
- 网盘自动填码：调整分支优先级，使奶牛快传的 `reverse`（先点按钮再填码）生效，并在填码后补发 `input` 事件。
- 仓库 README 拆分：根目录 README 改为多脚本仓库索引，LinkHelperPlus 的详细说明保留在 `link-helper-plus/README.md`；删除尚未启用的第三方脚本站相关说明。

## 3.0.5 (2027-01-01) — 调整文本转链接颜色

- 文本转链接生成的链接颜色从 `#0000ee` 调整为 `#00699d`（取自 B 站文章页「视频教程」链接的蓝色），仍全局强制带下划线。

## 3.0.4 (2027-01-01) — 文本转链接强制显示链接样式

- 文本转链接生成的链接统一强制为蓝色（`#0000ee`）带下划线，使用 `!important` 覆盖各站点自身对 `a` 标签的颜色和下划线重置；同时覆盖邮件链接（`a.text2Link`）和普通链接（`.text2Link a`）。

## 3.0.3 (2027-01-01) — 修复 jQuery 依赖地址

- 把 jQuery 的 `@require` 从 `cdn.bootcdn.net` 换成 jsDelivr（`https://cdn.jsdelivr.net/npm/jquery@3.5.1/dist/jquery.min.js`）：BootCDN 地址在当前浏览器环境会连接失败，导致 jQuery 未加载、脚本启动时报 `$ is not defined`，表现为菜单消失、所有功能失效。

## 3.0.2 (2027-01-01) — 修复首页链接 404

- 修复脚本管理器「首页」链接 404：`@namespace` 从错误的 `https://github.com/YU1O/userscripts/link-helper-plus` 改为 `https://github.com/YU1O/userscripts/tree/main/link-helper-plus`，并新增 `@homepageURL` 指向同一地址。
- 注意：`@namespace` 是脚本标识，变更后脚本管理器会视为新脚本，需要卸载旧版并重新安装；旧配置不会迁移。

## 3.0.1 (2027-01-01) — 审查修复

- 修复精简时 `listener` 少一个闭合花括号导致 `url_regexp_g` 被吞进函数作用域、触发 TDZ，从而使全站文本转链接 / 移除重定向 / 新标签等监听链路失效的问题。
- 提取码：`codeRe` 改为 `^(?:...)$` 整体分组锚定，修复 `moecloud.cn` 带 `|` 的正则失效；`autoFill` 与 `addCode` 补站点/按钮判空；`t.search()` 改用 `URLSearchParams`，同时识别 `password` 与 `pwd` 并解码；`autoFill` 统一从 URL 参数、hash、已存 Code 候选中选有效提取码；`addCode` 识别 `pwd` 参数并解码 hash 提取码。
- 域名映射：`mapHost` 正则补首尾锚点，避免 `fakelanzou.com`、`yun.baidu.com.evil.com` 等被误判；`feixin.10086.cn` 改为映射到 `caiyun.139.com`。
- 文本转链接：改用 DOM 节点拼接（不再 `span.html()` 重新解析整段 HTML）；修复纯文本里的 `<...>` 被当 HTML 执行/破坏；磁力链保留 `&dn=` 等后缀并避免 `$2` 为空报错；支持大写协议；贴吧换行转 `<br>` 并补节点判空；所有 URL 解码改用 `t.safeDecode` 容错；Base64 解码改用 `TextDecoder`。
- 其它：`listener` 跳过 SVG `<a>` 并给 `for` 循环补判空；`add_blank` 修正空 `#` 锚点判断；`t.clog` 不再覆盖宿主 `console.log`；`t.http` 支持 `//` 协议相对链接；删除死代码 `t.loop()`。

## 3.0.0 (2027-01-01) — 基于上游 V2.0.2 重写精简

- 从上游 V2.0.2 重新开始编写。
- 删除整块功能：重定向页面自动跳转、网盘密码预处理、链接直达输入框、自动切换镜像、自动切换中文；删除统计与推广（`success_times`、超 30 次弹「关注公众号」二维码、`update()` / `rename()` 版本迁移）。
- 移除链接重定向：删除全部站点特判（NGA、YouTube、Facebook、Twitter、小众软件、语雀、thosefree、短链后缀清理等）；链接文字替换只保留 4 个硬编码前缀，删除「未收录前缀弹窗 + 记忆」。
- 网盘提取码：删除空壳站点 `mega.nz`、无人使用的 `noNotice` 字段、`addCode` 里 `yun.hei521.cn` 截断与 `meijumi` 正则特判、`mapHost` 里 3 条指向不存在站点的死映射。
- 文本转链接：删除裸 40 位 hex / 32 位 base32 哈希识别，只保留完整 `magnet:?xt=urn:btih:` 磁力链。
- 配置面板：删除已删功能对应的配置项（镜像、中文、直达输入框等）以及总开关/公众号相关逻辑；删除 `checkbox()` 死参数、面板底部上游 footer 链接及 `.lh-footer` 样式。
- 元数据：`@name 链接助手（增强版）`、`@namespace https://github.com/YU1O/userscripts/link-helper-plus`、`@version 3.0.0`、`@author 一个北七, YU1O`，补 `@updateURL` / `@downloadURL`（jsDelivr），删 `@created`，`@compatible` 改为 chrome 90+ / firefox 90+。`@namespace` 与上游原版不同，管理器视为独立新脚本。
- 保留：文本转链接、移除链接重定向（通用净化 + 链接文字替换）、网盘提取码自动识别与填码（25 条站点规则 + 21 个 `pans` 自动打开域名 + 域名映射）、新标签打开、配置面板；依赖仍为 jQuery 3.5.1 + SweetAlert2 10.15.5。
