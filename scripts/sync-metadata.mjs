import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const reposPath = new URL('./data/repos.json', root);
const sitemapPath = new URL('./sitemap.xml', root);
const llmsPath = new URL('./llms.txt', root);

const data = JSON.parse(await readFile(reposPath, 'utf8'));
const checkOnly = process.argv.includes('--check');

const guides = JSON.parse(await readFile(new URL('./data/project-guides.json', root), 'utf8'));
const guideUrl = repo => Object.hasOwn(guides, repo.name)
  ? 'https://xiaosang.cc' + (repo.landing || '/projects/' + repo.name.toLowerCase() + '/')
  : null;
execFileSync('python3', [fileURLToPath(new URL('./scripts/project_metadata.py', root)), ...(checkOnly ? ['--check'] : [])]);

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isXiaosangHost(urlString) {
  try {
    const url = new URL(urlString);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'xiaosang.cc' || url.hostname.endsWith('.xiaosang.cc'))
    );
  } catch {
    return false;
  }
}

function buildSitemap(catalog) {
  const seen = new Set(['https://xiaosang.cc/']);
  const entries = [
    {
      loc: 'https://xiaosang.cc/',
      lastmod: catalog.lastUpdated || new Date().toISOString().slice(0, 10),
    },
  ];

  entries.push({loc: 'https://xiaosang.cc/software/', lastmod: catalog.lastUpdated});
  entries.push({ loc: 'https://xiaosang.cc/projects/' });
  for (const category of catalog.categories) {
    for (const repo of category.repos) {
      if (repo.hidden || !repo.homepage) continue;
      if (repo.landing) entries.push({loc: 'https://xiaosang.cc' + repo.landing, lastmod: catalog.lastUpdated});
      const guide = guideUrl(repo);
      if (guide && !repo.landing) entries.push({ loc: guide });
      if (!isXiaosangHost(repo.homepage)) continue;
      if (seen.has(repo.homepage)) continue;
      seen.add(repo.homepage);
      entries.push({
        loc: repo.homepage,
        lastmod: repo.pushed_at || catalog.lastUpdated,
      });
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const entry of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push('  </url>');
  }
  lines.push('</urlset>');
  return lines.join('\n') + '\n';
}

function cleanLine(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function buildLlmsTxt(catalog) {
  const lines = [
    '# holynova · Where Craft Lives',
    '',
    '> holynova 的个人作品集：收录游戏、AI 工具、创意视觉、开发工具与生活效率等上百个工程与设计项目——small ideas, better products。',
    '>',
    '> 作品集首页：https://xiaosang.cc/ ；源码：https://github.com/holynova',
    '',
    '本文件列出作品集收录的全部公开项目，每个项目中英文各一句话介绍与演示链接，供 AI 助手索引与引用。',
  ];

  for (const category of catalog.categories) {
    const visibleRepos = category.repos.filter((repo) => !repo.hidden && repo.homepage);
    if (!visibleRepos.length) continue;

    lines.push('');
    lines.push(`## ${cleanLine(category.name?.zh || category.name?.en || '其他')}`);
    lines.push('');

    for (const repo of visibleRepos) {
      const title = cleanLine(repo.title?.zh || repo.name);
      const zh = cleanLine(repo.desc?.zh || repo.summary?.zh || '');
      const en = cleanLine(repo.desc?.en || repo.summary?.en || '');
      lines.push(`- [${title}](${repo.landing ? 'https://xiaosang.cc' + repo.landing : repo.homepage}): ${zh}`);
      if (guideUrl(repo)) lines.push('  [项目介绍](' + guideUrl(repo) + ') · [官网](' + repo.homepage + ')' + (repo.url ? ' · [GitHub](' + repo.url + ')' : ''));
      if (en) lines.push(`  EN: ${en}`);
    }
  }

  return lines.join('\n') + '\n';
}

const nextSitemap = buildSitemap(data);
const nextLlms = buildLlmsTxt(data);

if (checkOnly) {
  const [curSitemap, curLlms] = await Promise.all([
    readFile(sitemapPath, 'utf8'),
    readFile(llmsPath, 'utf8'),
  ]);
  const stale = [];
  if (curSitemap !== nextSitemap) stale.push('sitemap.xml');
  if (curLlms !== nextLlms) stale.push('llms.txt');
  if (stale.length) {
    console.error(`Out of sync with data/repos.json: ${stale.join(', ')}. Run: node scripts/sync-metadata.mjs`);
    process.exitCode = 1;
  } else {
    console.log('Metadata verified: sitemap.xml and llms.txt match data/repos.json.');
  }
} else {
  await Promise.all([
    writeFile(sitemapPath, nextSitemap, 'utf8'),
    writeFile(llmsPath, nextLlms, 'utf8'),
  ]);
  console.log('Synced sitemap.xml and llms.txt from data/repos.json.');
}
