# 软件目录

沿用作品集 JSON 的可见性和首页地址。ids.json 固定项目编号，products.py 维护介绍内容。新增软件时保留原 homepage，在 media 放置以原编号命名的 WebP 界面图和缩略图，或在生成器中提供明确标注的演示。软件目录只收录公开项目。

在作品集根目录运行以下命令。

```sh
python3 -B scripts/software/build.py
node scripts/sync-metadata.mjs
python3 -B scripts/software/verify.py
```

## 介绍页与下载

- 介绍页以 `presentation.py` 中的稳定编号匹配配色、图标、设备要求和命令。产品功能、安装说明与扩展商店 ID 在 `products.py`。目录和详情页均为静态 HTML，无需第三方运行时。
- `packages.json` 是人工核对过的发行快照。发布新版时比对 GitHub Release 的 tag、各平台文件名、原始字节数和下载地址，核对文件真实可用后再更新。游匣第一项为联网安装包，第二项为完整离线包。没有安装包时保留源码运行或网页版入口。
- 修改 #093、#125、#130 的公开首页或 #144、#145、#208 的安装包时，在根目录运行 `python3 -B scripts/software/qr.py`。脚本仅把公开 URL 编码成本地 PNG，打印的链接可用于核对扫码结果。
- 作者提供的界面位于 `software/media`。screen 为主视图，view2、view3 为备选视图，thumb 用于列表。#002 使用扩展自身的侧栏和内置示例，#074 以可拖动的设计稿示例展示核心交互。cover 为作品集卡片所用的介绍页实拍图，保留原始 screenshot 字段。使用 1280 × 800 的桌面视口更新这些 WebP 封面。
- 拉丁字体 [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) 按 OFL 授权随站点提供。菜单栏演示与对照样例的背景图来自 Unsplash，分别用于 [BroClean](https://images.unsplash.com/photo-1470770841072-f978cf4d019e)、[WattBar](https://images.unsplash.com/photo-1519681393784-d120267933ba)、[热点账本](https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05) 和 [UI Compare](https://images.unsplash.com/photo-1501785888041-af3ef285b470)，不在访问时请求外站。

## 界面演示

- 本项目的 [Product Showcase](../../.agents/skills/product-showcase/SKILL.md) 技能用于规划产品演示。保持下载按钮、运行环境与实际公开版本一致，标明示例数据和网页模拟界面。
- 每款软件在 `tours.py` 中有三段按顺序编排的操作说明。点击步骤时切换对应 WebP。录屏放在 `software/demos/编号.mp4`，关键帧按 `编号-1.webp` 至 `编号-3.webp` 命名，目录小图使用 `thumb-编号.webp`。文件名用整数编号。录屏用隔离的示例数据，编码 H.264、yuv420p、无声，开启 faststart。
- #142、#149、#200 默认展示项目自带的 Mac 面板图，第三步播放网页模拟演示。#093 沿用原表盘视频。#147 使用 Windows 三张原始界面图。#074 用滑杆比较两层画面。#122 至 #124 提供命令和可展开的配置示例。#133 的 v0.1.0 ZIP 缺少三个脚本，重新发布完整包并验证启动后再恢复主下载按钮。
- 验收时检查手机竖屏、桌面、减少动态效果和键盘操作。测试章节切换、拖动进度、放大、关闭、二维码、复制和安装锚点。辅助素材与技能文件不随静态页面发布。
