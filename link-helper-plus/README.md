# 链接助手

[← 返回脚本合集索引](../README.md)

基于 [一个北七 的「链接助手」](https://github.com/oneNorth7/LinkHelper) V2.0.2 从头重写精简，遵循 GPL-3.0。保留四项功能：网盘提取码自动识别与填写、文本转链接、移除链接重定向、新标签打开链接。

当前版本 **3.2.5**。逐版改动见 [CHANGELOG.md](CHANGELOG.md)。

## 安装

需要 Tampermonkey / Violentmonkey / 脚本猫等用户脚本管理器。浏览器直接打开下面任一地址，管理器会弹出安装页：

- **jsDelivr（国内推荐）**：<https://cdn.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/link-helper-plus.user.js>
- GitHub raw：<https://raw.githubusercontent.com/YU1O/userscripts/main/link-helper-plus/link-helper-plus.user.js>

也可以在管理器里「新建脚本」，把 `link-helper-plus.user.js` 全文粘贴后保存。

## 自动更新

脚本头部同时声明了 `@updateURL` 与 `@downloadURL`，均指向上述 jsDelivr 地址。

- 每次发版**必须递增 `@version`**，管理器靠版本号判断是否有更新，只改内容不改号不会拉取；
- 平时只更新 `main`，不自动打 tag；需要固定某一版或回溯历史时，再按需打 `link-helper-plus-v<版本号>` 的 tag（tag 不参与更新地址）；
- jsDelivr 的 `@main` 约有 12 小时缓存，连「分支 → 提交」的解析结果也一起缓存。推送后可打开 <https://purge.jsdelivr.net/gh/YU1O/userscripts@main/link-helper-plus/link-helper-plus.user.js> 刷新，但实测不保证立刻生效；想马上用上新内容，最可靠的是在管理器编辑器里粘贴一次，等缓存自然过期后自动更新会恢复。

## 功能

脚本按当前域名分流：**网盘分享页**只做自动填码；**其它页面**才挂鼠标监听并注册「🔗配置」菜单。

### 1. 文本转链接

单击页面上的纯文本时，把其中可识别的部分转成可点击的 `<a>`：

- 可识别：`http(s)://`、`www.` 与裸域名（可带路径，支持 `.online`、`.site`、`.tech`、`.cloud` 等常见 gTLD）、邮箱（生成 `mailto:`）、`magnet:?xt=urn:btih:` 磁力链、`ed2k://`、`thunder://`；贴吧帖子正文里额外支持 `/s/xxx` 形式的百度网盘短路径
- 跳过：文本长度达到上限（默认 500，配置面板可在 200–800 调整）；`contentEditable` 可编辑区域与 `.no-linkify` 容器内的文本；文本包含 `flashget://`、`qqdl://`、`tg://`、`ss://`、`ssr://`、`vmess://`、`trojan://`、`115://`、`aliyunpan://`、`bdpan://`、`BDLINK` 等协议；父级文本含 SHA1 / SHA256 / MD5；贴吧页面只转换帖子正文范围
- 生成的链接再点击时按正常链接处理：网盘填码、自动打开、新标签打开都会生效
- 转换生成的所有链接强制显示为蓝色（`#00699d`，与 B 站文章内视频链接同色）带下划线，不受站点自身 `a` 样式影响；链接末尾的句号、逗号等标点不会被吞进链接
- 与原版 2.0.2 的差异：不再把裸的 40 位 hex / 32 位 base32 哈希当成磁力链（只认完整的 `magnet:?xt=urn:btih:` 链接）

### 2. 移除链接重定向

点击链接时自动去掉被中转/跳转包裹的地址，分三部分：

- **通用净化**：从查询参数或 `/go/`、`/goto/`、`/link/` 路径里解出真实地址（支持一层或两层 URL 编码），Base64 包裹的也能解；链接 title 追加 `【净化】` 或 `【Base64】` 标记。登录/注册/退出类链接与一份常见站点黑名单里的链接不处理
- **链接文字替换**：当链接是 4 类特定跳转前缀（百度 `jump.bdimg.com` / `jump2.bdimg.com` 的 safecheck、`iphone.myzaker.com`、`www.coolapp.wang/goto/`）且链接文字本身是网址时，把 href 换成文字里的地址，title 追加 `【替换】`
- 配置里可一键关闭整套功能（`excludeAll`），或维护例外域名（`excludeHosts`）让指定站点的链接不净化、不替换
- 与原版 2.0.2 的差异：删除全部站点特判（NGA、YouTube、Facebook、Twitter、小众软件、语雀等）与「未收录前缀弹窗 + 记忆」

### 3. 网盘提取码

- **资源页 / 论坛长帖**：点击网盘链接时，从链接文字及周边文本（最多向上 10 层祖先，逐个兄弟节点）扫描「提取码: abcd」，把码写回链接 —— 一般写进 hash，部分站点写 `?password=`、`?pwd=` 或 `?code=`，中国移动云盘、UC 网盘、联通云盘与 OneDrive 写入 GM 存储供分享页读取；链接自带的 `?password=` / `?pwd=` / `?code=` 参数也会被识别，同时做链接格式修正（百度 wap → share、天翼云 h5 → web、Cloudreve 整理分享路径等）；会忽略「解压密码/压缩密码」等压缩包密码，避免误识别为提取码
- **选中文本优先**：点击网盘链接时，如果页面上手动选中的文本符合当前站点提取码格式，优先使用选中文本；选中内容不符合规则时回退到链接文字与周边扫描
- **网盘分享页**：自动把码填进输入框并提交，按站点适配填值方式（普通 / 派发冒泡 input 事件 / 绕过 React / 先点按钮再填）；输入框还没渲染或被隐藏时，会每 300ms 重试一次，最多等待 10 秒，发现输入框后立即填码并停止重试
- 覆盖 **23 条站点规则**，包含百度云（含企业版验证页）、天翼云（网页版 + 手机版两条）、蓝奏云、城通网盘、迅雷云盘、微云、115、中国移动云盘、坚果云、360 安全云盘、超星云盘、SharePoint、OneDrive、阿里云盘、夸克网盘、UC 网盘、小飞机网盘、光鸭云盘、联通云盘、123 云盘、北航云盘，以及 1 条 Cloudreve 自建网盘通用规则（供 `cloudreveHosts` 使用）
- `mapHost` 域名映射覆盖以上站点的常用马甲与分享子域：123 云盘多别名与 `*.share.123pan.cn`、阿里云盘 `alipan.com` / 旧 `aliyundrive.com` / `alywp.net`、移动云盘 `caiyun.139.com`、蓝奏云当前可用镜像、360 `yunpan.com` 与 `*.link.yunpan.com`、115 `115cdn.com`，以及 UC / 光鸭旧域名；城通与 Cloudreve 继续支持隐藏配置里的自定义域名名单
- 另有 `pans` 名单：15 个不填码的网盘/文档站域名（含 Yandex、MediaFire、Google Drive、Dropbox、PikPak、金山文档、语雀、石墨文档、ShowDoc、比特球、亿方云等），以及 TeraBox 的 8 个常用分享域名（`terabox.com`、`terabox.app`、`1024terabox.com`、`1024tera.com`、`teraboxshare.com`、`teraboxlink.com`、`terasharelink.com`、`terafileshare.com`，带 / 不带 `www.` 共 16 项）；文本转链接后满足条件会自动打开
- 与原版 2.0.2 的差异：删除「网盘密码预处理」模块、空壳站点 `mega.nz`、无用的 `noNotice` 字段、`addCode` 里历史遗留特判与 `mapHost` 死映射；并清理已停运/失效的新浪微盘、网易网盘、曲奇云、小麦魔方、萌云、闪电盘、奶牛快传等站点

### 4. 新标签打开

给链接加 `target="_blank"`。以下情况不加：

- 空链接、已经是 `_blank`、`javascript:` 链接、`#` 锚点、站点根路径
- 分页/翻页链接：URL 形如 `xxx-1-2.html`、`page/2`、`category-...`，或链接文字是上一页/下一页/纯数字/`next`/`previous`/`＜＞`，或 `rel=prev/next`，或 class 含 `prev`/`next`/`nxt`
- `.user.js` 结尾的脚本安装链接
- 相对链接（配置里勾选「相对链接」才也新标签打开）
- 磁力 / `ed2k` / `thunder` 协议链接
- 配置里设了「保持链接默认打开方式」的站点

## 配置面板

菜单「🔗配置」打开分组卡片式面板：桌面端两列、窄屏自动单列，内容超出时可滚动；设置修改后立即保存在当前浏览器。

- **移除链接重定向**：「启用移除链接重定向」开关 + 例外域名列表。命中例外域名的链接不会被净化或替换，子域名同样匹配。
- **文本转链接**：最大扫描字符数滑块（200–800，步进 50，默认 500），长度达到该值的文本不会被转换。
- **自动打开**：「自动打开所有文本转链接」开关 + 自动打开域名列表 + 当前站点自动打开列表；面板会提示内置 `pans` 网盘名单始终生效。
- **新标签打开**：「新标签打开链接」开关、「相对链接也新标签打开」子选项（未开启新标签时禁用）以及「保持链接默认打开方式」站点列表；当前站点设为保持默认打开方式后，面板会提示并禁用该站点的新标签选项。
- 域名和站点列表以标签形式展示，点击标签上的 `×` 并确认即可删除；域名输入支持回车添加，格式错误或重复会在输入框下方直接提示。

## 注意

- `@namespace` 与上游原版不同，管理器视其为独立脚本，`GM_setValue` 按脚本隔离，配置从默认开始
- 8 条 `@exclude` 在页面加载时排除协作文档 / 编辑器站点（kdocs、Google Docs、Notion、wolai、语雀 `/edit`、写作猫、mail 等），`@noframes` 不在 iframe 中运行
- 依赖 jQuery 4.1.0 与 SweetAlert2 11.27.2，均通过 jsDelivr 的 `@require` 引入

## 维护与测试

回归测试位于 `tests/`，需要 Node.js 18+ 与本机 Chrome / Chromium / Edge。在脚本目录执行 `npm test`（或 `node tests/run.mjs`）即可运行核心、纯函数和配置面板三组测试；找不到浏览器时可设置 `CHROME_PATH`。详细维护流程见 [MAINTAINING.md](MAINTAINING.md)。

## 许可

GPL-3.0。原作者「一个北七」，重写精简与维护 YU1O；原作者署名与许可证声明均予保留，图标已重新设计并保存在 `icon.png`，全文见仓库根目录 [LICENSE](../LICENSE)。
