# 测试用第三方库

这些文件只供本地回归测试页面离线加载，不参与用户脚本运行时加载。

- `jquery-4.1.0.min.js`：jQuery 4.1.0，MIT，<https://jquery.com/>
- `sweetalert2-11.27.2.all.min.js`：SweetAlert2 11.27.2，MIT，<https://sweetalert2.github.io/>

升级脚本头部的 `@require` 版本时，同步更新这里的文件，并修改 `tests/server-core.js`、`tests/server-panel.js` 中的文件名。
