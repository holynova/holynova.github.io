<p align="right"><a href="README.en.md">English</a></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="小桑作品集 — xiaosang.cc 的源码仓库：首页以瀑布流卡片展示 161 个在展项目，项目列表由 data/repos.json 驱动">
</p>

<p align="center">
  <a href="https://xiaosang.cc/">▶ 在线访问</a>
  ·
  <a href="https://github.com/holynova/holynova.github.io">GitHub 仓库</a>
</p>

小桑作品集是 holynova 个人作品集网站 [xiaosang.cc](https://xiaosang.cc/) 的源码仓库。首页以瀑布流卡片展示 161 个在展项目，分 9 大分类，支持搜索、分类筛选与三种排序；整个项目列表由 `data/repos.json` 驱动，改一个 JSON 文件就能更新全站。零构建，原生 HTML/CSS/JS。

## 截图

<p align="center">
  <img src="./assets/readme/screenshot-home.png" width="100%" alt="作品集首页：深色主题，标题 small ideas, better products，搜索栏与分类筛选，下方是项目卡片墙，显示 12 / 161 个项目">
</p>

## 这是什么

- **作品集站**：收录 holynova 的网页小项目——游戏、AI 工具、创意视觉、开发工具、生活效率等，每个项目一张卡片：截图、简介、Demo 与仓库链接。
- **数据驱动**：`index.html` + `js/detail-app.js` 读取 `data/repos.json` 渲染卡片；卡片渐进加载，每批 12 张，桌面滚动续载，手机手动加载下一批。
- **站内功能**：搜索（按 `/` 聚焦）、9 个分类筛选、排序（最新 / Star / 字母）、中英双语切换、深浅主题切换、点赞收藏；另有极简版 `classic.html`。
- **数量**（以 `data/repos.json` 实测为准，2026-12-02）：共 177 条，161 条可见展示，16 条隐藏。

| 分类 | 在展 |
|---|---:|
| Chrome 插件 | 7 |
| 纯内容网站 | 60 |
| 创意视觉 | 25 |
| AI 工具 | 10 |
| 语言文化 | 8 |
| 开发工具 | 8 |
| 生活效率 | 16 |
| 游戏交互 | 24 |
| 游戏实验 | 3 |

## 项目列表怎么维护

`data/repos.json` 是唯一数据源，结构：

```json
{
  "lastUpdated": "2026-12-02",
  "totalRepos": 177,
  "categories": [
    { "name": { "zh": "游戏交互", "en": "Games" }, "repos": [ … ] }
  ]
}
```

每条项目包含：`name`（仓库名）、`title`（中英标题）、`desc`（中英简介）、`url`（GitHub 仓库）、`homepage`（Demo 地址）、`screenshot`（缩略图路径）、`lang`（语言）、`pushed_at` / `commit_time`（排序用）、`hidden`（是否隐藏）。可用 `cover` 指定列表封面、`summary` 提供双语短简介、`action` 指定作品入口类型。

**新增一个项目**：

1. 在 `data/repos.json` 对应分类的 `repos` 里追加一条，填好标题、简介、仓库与 Demo 地址。
2. 截图放进 `screenshots/`，命名 `<name>.png`（建议同时提供同名 `.webp`，卡片优先用 webp）。
3. 更新 `totalRepos` 与 `lastUpdated`。
4. 运行 `node scripts/sync-metadata.mjs` 自动同步 `sitemap.xml` 与 `llms.txt`，再执行 `node scripts/check-demo-links.mjs` 和 `node scripts/verify-data-source.mjs` 校验。

**动态预览与移动端封面**：全站卡片默认保留原图完整比例，竖版截图在窄屏加高舞台并提供「完整图」入口。可在条目中增加 `media`：

```json
"media": {
  "width": 390,
  "height": 844,
  "mobilePoster": "screenshots/example-mobile.webp",
  "preview": { "type": "video", "src": "previews/example.mp4", "duration": 6 }
}
```

所有字段可选；`width/height` 为默认封面的实际像素尺寸，缺省时从已加载图片识别，`mobilePoster` 为单独制作的手机封面（不是强制裁切）。视频建议无音轨、H.264 MP4、6–10 秒、尽量不超过 500 KB；封面始终保留，桌面悬停或点击、手机点击后才加载，移出视口、切后台或重新筛选时释放。系统减少动态或节省流量时不悬停自动播放。少量精品可使用 `preview: { "type": "interactive", "id": "falling-text" }`，仅在用户点击时运行自包含试玩，不嵌第三方 iframe。

首批动态素材：《花火琴房》来自原项目的 `media/maidens-prayer.mp4`，植物幸存者来自仓库 `plant-survivors-ui/qa/v10/combat.webm`；均截取 6 秒、去掉音轨。落字卡片提供独立轻量重力文字演示，不替代原 Matter.js 作品。运行 `node scripts/verify-card-media.mjs` 校验配置。

**隐藏项目**：把该条的 `hidden` 设为 `true` 即可下架展示，数据保留。

## 本地运行

零构建，起一个静态服务器即可：

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

`server.py` 是作者本地的开发辅助服务（含点赞同步接口），日常预览不需要它。

## 目录结构

```
index.html            首页（Detail 视觉版）
classic.html          极简经典版
data/repos.json       项目列表，唯一数据源
data/screenshots-map.json  截图映射
js/detail-app.js      首页渲染：搜索 / 筛选 / 排序 / 渐进加载
js/main.js            旧版首页逻辑
css/                  Detail 设计系统样式
screenshots/         项目缩略图（png + webp，按项目更新）
server.py             本地开发辅助服务
pages/ algorithm/ animations/ css3/ framework/ layout/ plug_in/ tech/
                      早期内置小项目与演示（历史遗留）
```

## 发布作品集

运行 `git push origin master` 后执行 `wrangler deploy` 发布到 `xiaosang-portfolio`（或由 Workers Builds 从 `master` 打包部署）。本地可运行 `node scripts/stage-cloudflare.mjs` 检查生产包。原 `/wujun-study/*` 与 `/xiaosang-gallery/*` 已拆分为独立 Cloudflare Pages 站点，旧路径通过 `_redirects` 301 重定向至 `wujun-study.xiaosang.cc` 和 `gallery.xiaosang.cc`。

## 技术

- 零构建、零框架：原生 HTML/CSS/JS，可直接用静态服务器跑。
- 数据驱动渲染 + 渐进加载（每批 12 张卡），卡片缩略图 `<picture>` 优先 webp。
- 响应式，移动端优先；深浅双主题、中英双语。

## 联系

- 邮箱：[holy_nova@126.com](mailto:holy_nova@126.com)
- GitHub：[holynova](https://github.com/holynova)

<a href="https://xiaosang.cc/"><img src="assets/readme/qr.png" width="112" alt="扫码打开作品集"></a>
