# Changelog — 链接助手（增强版）

本文件只记链接助手的逐版改动；仓库里其它脚本各自维护自己的 CHANGELOG。3.0.0 起为基于 [一个北七 的「链接助手」](https://github.com/oneNorth7/LinkHelper) V2.0.2 从头重写精简的版本。

## 3.0.0 (2027-01-01) — 基于上游 V2.0.2 重写精简

- 从上游 V2.0.2 重新开始编写。
- 删除整块功能：重定向页面自动跳转、网盘密码预处理、链接直达输入框、自动切换镜像、自动切换中文；删除统计与推广（`success_times`、超 30 次弹「关注公众号」二维码、`update()` / `rename()` 版本迁移）。
- 移除链接重定向：删除全部站点特判（NGA、YouTube、Facebook、Twitter、小众软件、语雀、thosefree、短链后缀清理等）；链接文字替换只保留 4 个硬编码前缀，删除「未收录前缀弹窗 + 记忆」。
- 网盘提取码：删除空壳站点 `mega.nz`、无人使用的 `noNotice` 字段、`addCode` 里 `yun.hei521.cn` 截断与 `meijumi` 正则特判、`mapHost` 里 3 条指向不存在站点的死映射。
- 文本转链接：删除裸 40 位 hex / 32 位 base32 哈希识别，只保留完整 `magnet:?xt=urn:btih:` 磁力链。
- 配置面板：删除已删功能对应的配置项（镜像、中文、直达输入框等）以及总开关/公众号相关逻辑；删除 `checkbox()` 死参数、面板底部上游 footer 链接及 `.lh-footer` 样式。
- 元数据：`@name 链接助手（增强版）`、`@namespace https://github.com/YU1O/userscripts/link-helper-plus`、`@version 3.0.0`、`@author 一个北七, YU1O`，补 `@updateURL` / `@downloadURL`（jsDelivr），删 `@created`，`@compatible` 改为 chrome 90+ / firefox 90+。`@namespace` 与上游原版不同，管理器视为独立新脚本。
- 保留：文本转链接、移除链接重定向（通用净化 + 链接文字替换）、网盘提取码自动识别与填码（25 条站点规则 + 21 个 `pans` 自动打开域名 + 域名映射）、新标签打开、配置面板；依赖仍为 jQuery 3.5.1 + SweetAlert2 10.15.5。
