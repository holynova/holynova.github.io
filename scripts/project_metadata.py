"""Render discovery metadata for the portfolio and tools hub from the public catalog."""
import html
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'data/repos.json').read_text())
projects = {r['name']: r for c in catalog['categories'] for r in c['repos'] if not r.get('hidden')}
origin = 'https://xiaosang.cc'
escape = html.escape


def overview(r):
    return r.get('landing') or '/projects/' + r['name'].lower() + '/'


def title(r):
    return r.get('title', {}).get('zh') or r['name']


def schema(r):
    url = r['homepage']
    item = {
        '@context': 'https://schema.org', '@type': 'WebSite',
        '@id': url + '#website', 'url': url, 'name': title(r),
        'alternateName': r.get('title', {}).get('en') or r['name'],
        'description': r['desc']['zh'],
        'publisher': {'@type': 'Person', 'name': 'holynova', 'url': origin + '/'},
        'subjectOf': {'@type': 'WebPage', 'url': origin + overview(r)},
    }
    if r.get('url'):
        item['sameAs'] = r['url']
    return item


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def enhance(source, r):
    url = r['homepage']
    head = source.split('</head>', 1)[0]
    tags = []
    if not re.search(r"""<link\b[^>]*rel=["']canonical["']""", head, re.I):
        tags.append(f'<link rel="canonical" href="{url}">')
    if 'og:url' not in head:
        tags.append(f'<meta property="og:url" content="{url}">')
    if 'name="description"' not in head and "name='description'" not in head:
        tags.append(f'<meta name="description" content="{escape(r["desc"]["zh"])}">')
    tags.append(f'<link rel="help" href="{origin}{overview(r)}">')
    tags.append(f'<script type="application/ld+json">{encode(schema(r))}</script>')
    if '</head>' not in source:
        return source.replace('</title>', '</title>\n' + '\n'.join(tags), 1)
    source = source.replace('</head>', '\n'.join(tags) + '\n</head>', 1)
    if not re.search(r'<h1\b', source, re.I) and '</body>' in source:
        summary = f'<noscript><article><h1>{escape(title(r))}</h1><p>{escape(r["desc"]["zh"])}</p><a href="{origin}{overview(r)}">项目介绍</a></article></noscript>'
        source = source.replace('</body>', summary + '\n</body>', 1)
    return source


def stage_metadata(site, slug):
    url = f'https://tools.xiaosang.cc/{slug}/'
    for name in json.loads((root / 'data/project-guides.json').read_text()):
        r = projects.get(name)
        if r and r.get('homepage') == url:
            path = site / 'index.html'
            path.write_text(enhance(path.read_text(), r))
            break


def page(path, heading, description, obj, content, image='/head.png'):
    url = origin + path
    return f'''<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(heading)} · 小桑作品集</title>
<meta name="description" content="{escape(description)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{escape(heading)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{origin}{image}">
<link rel="stylesheet" href="/projects/guide.css"><link rel="icon" href="/favicon.png">
<script type="application/ld+json">{encode(obj)}</script>
</head><body><header><a href="/"><img src="/head.png" width="28" height="28" alt="">小桑作品集</a><a href="/projects/">项目索引</a></header>
<main><h1>{escape(heading)}</h1>{content}</main>
<footer><a href="/">返回作品集</a><a href="https://github.com/holynova">holynova ↗</a></footer></body></html>
'''


def generate(check):
    questions = json.loads((root / 'data/project-guides.json').read_text())
    output = root / 'projects'
    records = []
    sections = []
    files = {}
    for category in catalog['categories']:
        links = []
        label = escape(category['name']['zh'])
        for r in category['repos']:
            name = r['name']
            if name not in questions or name not in projects:
                continue
            path = overview(r)
            url = origin + path
            website = schema(r)
            heading = escape(title(r))
            desc = r['desc']
            records.append({'@type': 'ListItem', 'position': len(records)+1, 'name': title(r), 'url': url})
            links.append(f'<li><a href="{path}">{heading}</a><p>{escape(questions[name])}</p></li>')
            file = root / path.strip('/') / 'index.html'
            obj = {'@context': 'https://schema.org', '@type': 'WebPage', 'url': url,
                   'name': title(r), 'description': desc['zh'], 'about': website}
            if r.get('landing'):
                source = file.read_text()
                tag = f'<script id="project-schema" type="application/ld+json">{encode(obj)}</script>'
                source = re.sub(r'<script id="project-schema".*?</script>', '', source)
                files[file] = source.replace('</head>', tag + '</head>', 1)
                continue
            image = '/' + r['screenshot'].lstrip('/')
            assert (root / image[1:]).is_file()
            repo = f'<a href="{escape(r["url"])}">GitHub 源码 ↗</a>' if r.get('url') else ''
            body = f'''
<p class="category">{label} · {escape(website['alternateName'])}</p>
<h2>{escape(questions[name])}</h2>
<p>{escape(desc['zh'])}</p>
<nav><a href="{escape(r['homepage'])}">打开项目 ↗</a>{repo}</nav>
<a href="{escape(r['homepage'])}"><img class="preview" src="{escape(image)}" alt="{heading}界面截图"></a>
<p lang="en">{escape(desc['en'])}</p>'''
            files[file] = page(path, title(r), desc['zh'], obj, body, image)
        if links:
            sections.append(f'<section><h2>{label}</h2><ul>{"".join(links)}</ul></section>')
    collection = {'@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': records}
    files[output / 'index.html'] = page('/projects/', '项目索引', '2026 年 12 月收录的项目介绍、官网与公开源码。',
        collection, f'<p class="category">2026 年 12 月 · {len(records)} 个项目</p>' + '\n'.join(sections))
    for file in output.glob('*/index.html'):
        if file not in files and 'href="/projects/guide.css"' in file.read_text():
            if check:
                raise ValueError(f'Stale project: {file}')
            file.unlink()
    for file, content in files.items():
        if check:
            if not file.exists() or file.read_text() != content:
                raise ValueError(f'Stale metadata: {file}')
        else:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(content)


if __name__ == '__main__':
    import sys
    generate('--check' in sys.argv)
