# 工具集发布

`tools.xiaosang.cc` 由 Cloudflare Pages 项目 `hub-tools` 托管。每个应用保留自己的 GitHub 仓库。注册表 `tools-hub.json` 固定各应用的完整 SHA 和已构建产物。可用单个 `index.html`、带尾斜杠的产物目录，或仅含公开产物的文件路径数组。文件路径按仓库根目录解析，数组需包含 `index.html`。

保留作品集条目的可见性。隐藏条目在注册表使用 `"hidden": true`，工具集首页不列出此工具，直接访问地址仍有效。

在各应用仓库完成构建与提交后，更新注册表中的 SHA。从作品集仓库运行：

```bash
python3 scripts/build-tools-hub.py /path/to/new-stage
pnpm dlx wrangler@4.169.1 pages deploy /path/to/new-stage --project-name hub-tools --branch hub-preview
```

确认预览通过后，由同一个发布账号在发布机上运行：

```bash
python3 scripts/build-tools-hub.py /path/to/new-release --publish
```

每次生产发布都构建完整合集，并在同一台电脑、同一用户下加锁，避免两个发布同时覆盖。首次部署或更新时需要已登录的 Wrangler。暂存目录必须是一个新路径。脚本打印本次发布的 SHA 清单，Pages 控制台保存部署版本。

原 `xiaosang.cc/<slug>/` 入口通过账号级 Bulk Redirect 列表 `portfolio_tools_20261201` 跳到新站，保留路径和查询参数。旧站资源在观察期继续保留。回退时可在 Cloudflare 停用该列表对应的规则，恢复作品集和 GitHub Homepage 指向。如果仅需要退回工具集版本，在 Pages 中选择此前验证过的生产部署。
