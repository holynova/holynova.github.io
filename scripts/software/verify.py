"""Offline catalog, static pages, and author-link regression checks."""
import json, re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
folder=Path(__file__).resolve().parent
root=folder.parents[1]
catalog=json.loads((root/'data/repos.json').read_text())
names=json.loads((folder/'ids.json').read_text())
from tours import tours
from products import products,store
from presentation import new_covers, styles, short, mac


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.destinations=[]
    def handle_starttag(self,tag,attrs):
        if tag not in ('a','img','script','link','video'):return
        a=dict(attrs)
        url=a.get('href') or a.get('src')
        if not url:return
        self.destinations.append(url)
        if url.startswith('/'):
            file=root/urlsplit(url).path[1:]
            if file.is_dir():file=file/'index.html'
            assert file.is_file(),file
        else:assert url.startswith(('https://','#')),url

pages={r['name']:r['landing'] for c in catalog['categories'] for r in c['repos'] if r.get('landing') and not r.get('hidden')}
assert set(pages)=={names[str(i)] for i,*_ in products}
assert len(pages)==len(set(pages.values()))
sitemap=(root/'sitemap.xml').read_text()
for route in ['/software/',*pages.values()]:
    page=root/route[1:]/'index.html'
    assert f'https://xiaosang.cc{route}</loc>' in sitemap
    links=Links()
    source=page.read_text()
    links.feed(source)
    assert source.count('<h1>')==1 and '/' in links.destinations
    if route=='/software/':assert all(r in links.destinations for r in pages.values())
    else:assert 'class="primary"' in source and '/software/' in links.destinations
for i,store_path in store.items():
    page=root/pages[names[str(i)]][1:]/'index.html'
    assert 'https://chromewebstore.google.com/detail/'+store_path in page.read_text()
records={r['name']:r for c in catalog['categories'] for r in c['repos']}
assert {p[0] for p in products} == styles.keys() == short.keys()
for key,package in json.loads((folder/'packages.json').read_text()).items():
    name=names[key]
    if name not in pages:continue
    source=(root/pages[name][1:]/'index.html').read_text()
    assert package['version'] in source, name
    for asset in package['files']:
        assert asset['url'].startswith(records[name]['url']+'/'), name
        assert f'href="{asset["url"]}"' in source, name
for i,*_ in products:
    name=names[str(i)]
    if name not in pages:continue
    source=(root/pages[name][1:]/'index.html').read_text()
    assert 'localhost:468' not in source and '127.0.0.1:468' not in source, name
    if i in new_covers:
        assert (root/records[name]['cover']).is_file(), name
    if i in mac|{74}:
        for prefix in ('wall','small'):
            assert (root/f'software/media/{prefix}-{i}.webp').is_file()
    assert len(tours[i])==source.count('class="chapter"')==3, name
    if i not in {74,93,122,123,124,133}:
        assert source.count('data-view=')==3, name
    if i not in {74,122,123,124,133,147,208}:
        assert '<video muted loop playsinline' in source and '演示进度' in source, name
        assert not re.search(r'<video[^>]+autoplay',source)
        for poster in re.findall(r'poster="(/[^"]+)"',source):
            assert (root/poster[1:]).is_file(),poster
    if i in (93,125,130,144,145,208):
        assert f'data-qr="/software/media/qr-{i}.png"' in source
        assert (root/f'software/media/qr-{i}.png').is_file()
    assert 'https://xiaosang.cc'+pages[name] in source
    assert records[name]['url'] in source
    assert '<a class="brand" href="/">' in source
print('Verified',len(pages),'landing pages, software directory, catalog and portfolio links')
