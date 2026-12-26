"""Insert one self-contained author link in a staged HTML entry. No runtime dependencies."""
import argparse, json, re
from pathlib import Path
from urllib.parse import urlsplit

folder=Path(__file__).resolve().parent
root=folder.parents[1]
names=json.loads((folder/'ids.json').read_text())
catalog=json.loads((root/'data/repos.json').read_text())
public={r['name']:r['homepage'] for c in catalog['categories'] for r in c['repos'] if not r.get('hidden') and r.get('homepage')}
urls={i:public[name] for i,name in names.items() if name in public}
origin='https://xiaosang.cc/'
start='<!-- xiaosang-author -->'
end='<!-- /xiaosang-author -->'
existing=re.compile(r'<a\b[^>]*\bhref\s*=\s*["\']https://xiaosang\.cc/?["\']',re.I)
slots=json.loads((folder/'placement.json').read_text())

def render(source,number):
    number=str(number)
    if number not in urls:raise ValueError(f'Not a public tool: {number}')
    source=re.sub(re.escape(start)+'.*?'+re.escape(end)+r'\n?', '',source,flags=re.S)
    if existing.search(source):return source
    slot=slots.get(number,['bl','bl'])
    card=(folder/'credit.html').read_text().replace('DESKTOP',slot[0]).replace('MOBILE',slot[1])
    if number=='135':
        # The React root owns the whole document, including all body children.
        # Append outside hydration so that React does not discard the link.
        html=json.dumps(card,ensure_ascii=False)
        card=f'<script>window.addEventListener("load",()=>{{if(!document.getElementById("xs-credit"))document.body.insertAdjacentHTML("beforeend",{html})}},{{once:true}})</script>'
    body=list(re.finditer(r'</body\s*>',source,re.I))
    if not body:raise ValueError(f'Missing closing body in {number}')
    pos=body[-1].start()
    return source[:pos]+start+card+end+'\n'+source[pos:]

def install(path,number):
    src=path.read_text()
    new=render(src,number)
    if src!=new:path.write_text(new)

def stage_tools(site,slug):
    for i,url in urls.items():
        if url==f'https://tools.xiaosang.cc/{slug}/':
            install(site/'index.html',i)
            return

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number',choices=list(urls))
    parser.add_argument('document',type=Path)
    args=parser.parse_args()
    install(args.document,args.number)
