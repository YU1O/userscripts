# 维护说明

本脚本是单文件用户脚本，直接编辑 `link-helper-plus.user.js`，不需要构建步骤。仓库根目录的 `README.md` 只作为脚本索引，脚本的详细说明放在本目录的 `README.md`，版本改动记录放在 `CHANGELOG.md`。

## 目录结构

```text
userscripts/
├─ README.md                          # 仓库根索引
├─ LICENSE
└─ link-helper-plus/
   ├─ link-helper-plus.user.js        # 脚本本体
   ├─ README.md                       # 功能与安装说明
   ├─ CHANGELOG.md                    # 版本改动记录
   ├─ MAINTAINING.md                  # 本文件
   ├─ package.json                    # 仅提供测试入口，无运行时依赖
   ├─ icon.png
   ├─ tools/
   │  └─ check-sites.mjs              # 站点域名存活巡检（只出报告）
   └─ tests/
      ├─ run.mjs                      # 统一回归测试入口
      ├─ server-core.js               # 核心 / 纯函数测试页面
      ├─ server-panel.js              # 配置面板测试页面
      ├─ test-core.js
      ├─ test-pure.js
      ├─ test-panel.js
      ├─ manual-mobile/                # 手机真机手动验收页（不自动断言，Via 不纳入）
      │  ├─ index.html                 # 文本转链接 / 已有链接新标签 / 面板读数测试页
      │  ├─ serve.mjs                  # 本地静态服务（127.0.0.1:8790）
      │  └─ README.md                  # 启动、手动清单、记录模板
      └─ vendor/                      # 测试页面离线使用的 jQuery / SweetAlert2
```

上游原版只作为本地参考，不放进本仓库，也不要直接改动上游文件。

## 日常开发流程

```powershell
cd C:\Projects\userscripts
git pull --ff-only
# 修改 link-helper-plus/link-helper-plus.user.js 及对应文档、测试
cd link-helper-plus
node --check link-helper-plus.user.js
npm test
```

测试不需要 `npm install`，但需要 Node.js 18+ 和本机 Chrome / Chromium / Edge。找不到浏览器时，用 `CHROME_PATH` 指定可执行文件路径：

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm test
```

回归测试分三组，`npm test` 会依次运行并在最后汇总：

- **核心**：填码、选中文本、文本转链接、文本跳过规则、新标签、域名映射与站点清单
- **纯函数**：提取码正则、重定向白名单、域名匹配、新标签规则、站点数据完整性
- **配置面板**：面板打开、布局、保存、列表增删、重置与提示

测试页会启动 `127.0.0.1:8777` 和 `127.0.0.1:8778` 两个临时本地服务，脚本退出时自动关闭。

手机真机触屏/窄屏改动可另外按 `tests/manual-mobile/README.md` 手动走一遍：启动其中的 `serve.mjs`、`adb reverse tcp:8790 tcp:8790`，用手机 Edge/Firefox 的篡改猴打开测试页；Via 不纳入测试。

## 版本号与文档

- 修 bug、小调整：递增修订号，例如 `3.2.5 → 3.2.6`
- 新增完整功能：递增次版本号，例如 `3.2.5 → 3.3.0`
- 大范围重写才递增主版本号
- 每次发版都要递增脚本头部的 `@version`，否则管理器不会拉取更新
- `CHANGELOG.md` 记录当次版本改动；功能、站点数量、安装行为变化时同步更新 `README.md`
- 只有 `icon.png` 本身变化时才调整 `@icon` 的 `?v=` 参数，用于刷新管理器缓存

## 站点规则维护

新增或修改网盘站点时，不要直接照抄旧脚本的规则列表：

1. 打开真实分享页，确认提取码输入框、提交按钮和提取码格式仍然存在
2. 在 `SITE_DATA.sites` 中维护选择器和 `regStr`；需要域名跳转时再补 `HOST_ALIASES` / `HOST_RULES`
3. 在 `tests/test-core.js` 补自动填码回归用例，在 `tests/test-pure.js` 更新站点数量与站点清单断言
4. 同步更新本目录 `README.md` 的站点数量和列表，以及 `CHANGELOG.md`
5. 确认已失效或误加的规则要连同别名一起删除，并同步修正测试和文档

无需提取码的站点维护在 `SITE_DATA.pans`；该名单也用于文本转链接后的自动打开，改动时同步更新纯函数测试里的数量和 README。

## 域名存活巡检

`tools/check-sites.mjs` 会从脚本里读取 `SITE_DATA.sites`、`SITE_DATA.pans`、`HOST_ALIASES`、`CTPAN_HOSTS`、`CLOUDREVE_HOSTS` 的域名，逐个做 DNS 解析和 HTTPS 首页探测，输出「正常 / 注意 / 失败」报告。它只检测、只出报告，不会改动脚本或规则。

```powershell
cd C:\Projects\userscripts\link-helper-plus
npm run check-sites                                  # 或 node tools/check-sites.mjs
node tools/check-sites.mjs --host pan.baidu.com      # 只复测指定域名，可重复或用逗号分隔
node tools/check-sites.mjs --json                    # 输出 JSON
node tools/check-sites.mjs --timeout 8000 --concurrency 6 --strict
```

- **正常**：DNS 可解析，首页返回 2xx/3xx 且没有跳转到其它域名
- **注意**：能连上但需要人工判断，包括首页 4xx/5xx、跳转到其它域名（如镜像换域、登录跳转），以及 DNS 正常但连接超时（可能是本机网络或代理限制）
- **失败**：DNS 解析失败，或 HTTPS / HTTP 都无法连接（非超时类错误）
- `--host <域名>` 只检查指定域名（可重复或用逗号分隔）；域名不在脚本数据中时会提示，全部未命中时退出码为 1
- `--strict` 在存在「失败」时以退出码 1 结束，方便接入定时任务
- 脚本用 Node 自带 fetch，默认不走系统代理；需要走代理时设置 `HTTPS_PROXY` 环境变量并用 Node 22+ 的 `--use-env-proxy` 运行，例如 `node --use-env-proxy tools/check-sites.mjs`
- `HOST_RULES` 中的正则别名域名无法自动枚举，不在巡检范围；`cloudreve` 是通用占位键，同样跳过
- 巡检只说明域名当前能否访问，不代表填码选择器仍然有效；选择器仍按上面的流程人工核对

## 修改时的兼容性约定

- 尽量保持 `CONFIG_DEFAULTS` 中已有配置键不变，避免用户已有 `GM_setValue` 设置失效
- 配置面板的控件 ID、class 和主要布局与测试绑定，没有明确需求不要改名或改结构
- `@updateURL` / `@downloadURL` 继续指向 jsDelivr 的 `@main`，不要改成 `@latest`
- 升级 `@require` 的 jQuery / SweetAlert2 时，同步更新 `tests/vendor/` 以及两个测试服务里的文件名
- 不要把 token、cookie 或其他凭据写进仓库或提交信息

## 提交与发布

建议提交信息带上脚本名和作用，例如：

```text
fix(link-helper-plus): 修复某站点填码选择器
feat(link-helper-plus): 新增某网盘站点规则
chore(link-helper-plus): 补充回归测试与维护说明
```

发布前检查：

- [ ] `node --check link-helper-plus.user.js` 通过
- [ ] `npm test` 三组全部通过
- [ ] `@version`、`CHANGELOG.md`、必要的 `README.md` 已同步
- [ ] `git diff` 确认没有临时文件、凭据或无关改动
- [ ] `git push origin main` 成功

平时只更新 `main`，默认不打 tag。需要固定版本或回溯时再按需创建 `link-helper-plus-v<版本号>` tag；tag 不参与自动更新地址。推送后远端 `main` 的 jsDelivr 缓存可能需要一段时间生效，需要立即验证时可使用对应 tag 地址或刷新 jsDelivr 缓存。
