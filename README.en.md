<p align="right"><a href="README.md">中文</a></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Xiaosang Portfolio — the source of xiaosang.cc: the homepage shows 161 visible projects as masonry cards, driven by data/repos.json">
</p>

<p align="center">
  <a href="https://xiaosang.cc/">▶ Visit Live</a>
  ·
  <a href="https://github.com/holynova/holynova.github.io">GitHub Repository</a>
</p>

Xiaosang Portfolio is the source of holynova's personal portfolio site [xiaosang.cc](https://xiaosang.cc/). The homepage shows 161 visible projects in a masonry grid across 9 categories, with search, category filters and three sort orders. The whole list is driven by `data/repos.json` — edit one JSON file to update the site. Zero build, plain HTML/CSS/JS.

## Screenshot

<p align="center">
  <img src="./assets/readme/screenshot-home.png" width="100%" alt="Portfolio homepage: dark theme, title small ideas, better products, search bar and category filters, and a wall of project cards below, showing 12 of 161 projects">
</p>

## What It Is

- **Portfolio site**: holynova's small web projects — games, AI tools, creative visuals, dev tools, productivity, and more — each shown as a card with a screenshot, a description, and demo and repo links.
- **Data-driven**: `index.html` + `js/detail-app.js` render cards from `data/repos.json`; cards load progressively, 12 per batch, with automatic loading on desktop and a manual next-batch button on mobile.
- **On-site features**: search (press `/` to focus), 9 category filters, sorting (newest / stars / alphabetical), Chinese/English toggle, dark/light themes, likes and bookmarks; a minimal `classic.html` version is also included.
- **Counts** (measured from `data/repos.json`, 2026-12-02): 177 entries in total, 161 visible, 16 hidden.

| Category | Visible |
|---|---:|
| Chrome Extensions | 7 |
| Content-only | 60 |
| Creative | 25 |
| AI Tools | 10 |
| Language | 8 |
| Dev Tools | 8 |
| Productivity | 16 |
| Games | 24 |
| Game Experiments | 3 |

## Maintaining the List

`data/repos.json` is the single source of truth, shaped like this:

```json
{
  "lastUpdated": "2026-12-02",
  "totalRepos": 177,
  "categories": [
    { "name": { "zh": "游戏交互", "en": "Games" }, "repos": [ … ] }
  ]
}
```

Each project entry has: `name` (repo name), `title` (Chinese/English titles), `desc` (Chinese/English descriptions), `url` (GitHub repo), `homepage` (demo URL), `screenshot` (thumbnail path), `lang` (language), `pushed_at` / `commit_time` (for sorting), `hidden` (whether hidden). Optional fields include `cover` for a list thumbnail, `summary` for a short bilingual description, and `action` for the destination type.

**Adding a project**:

1. Append an entry to the right category's `repos` array in `data/repos.json`, with title, description, repo URL, and demo URL.
2. Drop a thumbnail in `screenshots/`, named `<name>.png` (a same-named `.webp` is recommended — cards prefer webp).
3. Bump `totalRepos` and `lastUpdated`.
4. Run `node scripts/sync-metadata.mjs` to regenerate `sitemap.xml` and `llms.txt`, then run `node scripts/check-demo-links.mjs`, `node scripts/verify-data-source.mjs`, and `node scripts/sync-metadata.mjs --check`.

**Hiding a project**: set that entry's `hidden` to `true` to unlist it from the site; the data stays.

## Run Locally

Zero build — just serve it statically:

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

`server.py` is the author's local dev helper (including a likes-sync API); everyday previews don't need it.

## Structure

```
index.html            Homepage (Detail visual edition)
classic.html          Minimal classic edition
data/repos.json       Project list, the single source of truth
data/screenshots-map.json  Screenshot mapping
js/detail-app.js      Homepage rendering: search / filters / sorting / progressive loading
js/main.js            Legacy homepage logic
css/                  Detail design-system styles
screenshots/         Project thumbnails (png + webp, updated per project)
server.py             Local dev helper service
pages/ algorithm/ animations/ css3/ framework/ layout/ plug_in/ tech/
                      Early built-in mini-projects and demos (legacy)
```

## Publish the portfolio

Push `master` with `git push origin master` and deploy `xiaosang-portfolio` via `wrangler deploy` (or Workers Builds from `master`). Run `node scripts/stage-cloudflare.mjs` to inspect the staged production bundle locally. `wujun-study` and `xiaosang-gallery` now run on standalone Cloudflare Pages domains, with legacy `/wujun-study/*` and `/xiaosang-gallery/*` paths permanently redirected (301) via `_redirects`.

## Tech

- Zero build, zero framework: plain HTML/CSS/JS, runnable on any static server.
- Data-driven rendering + progressive loading (12 cards per batch); card thumbnails use `<picture>` with webp preferred.
- Responsive, mobile-first; dark/light themes, Chinese/English toggle.

## Contact

- Email: [holy_nova@126.com](mailto:holy_nova@126.com)
- GitHub: [holynova](https://github.com/holynova)

<a href="https://xiaosang.cc/"><img src="assets/readme/qr.png" width="112" alt="Scan to explore the portfolio"></a>


## Card media
Every cover is fitted without cropping; portrait covers get a taller mobile stage and a full-image link. Optional `media.width` and `media.height` reserve space before loading; `media.mobilePoster` can point to a dedicated local mobile image. Add `media.preview: { "type": "video", "src": "previews/example.mp4", "duration": 6 }` for an opt-in, silent H.264 loop (target 6–10 seconds and under 500 KB), or `{ "type": "interactive", "id": "falling-text" }` for the self-contained text-gravity mini demo. The default remains a static poster; desktop hover and deliberate activation load motion, while offscreen, hidden-tab, reduced motion, save-data and filter changes are handled. The original project links remain unchanged.

The initial video pilots use the original Piano Fireworks movie and the checked-in Plant Survivors UI combat footage. Run `node scripts/verify-card-media.mjs` before PRs.
