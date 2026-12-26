"""Build portable, script-optional pages from reviewed copy and the live portfolio catalog."""
import json, re
from pathlib import Path
from html import escape
from presentation import (styles, short, requirements, auxiliary, mac, phones,
                          commands, featured, new_covers)
from tours import tours
from products import products, groups, store, examples

folder=Path(__file__).resolve().parent
root=folder.parents[1]
out=root/'software'
catalog=root/'data/repos.json'
data=json.loads(catalog.read_text())
repos={r['name']:r for cat in data['categories'] for r in cat['repos']}
ids={int(i):name for i,name in json.loads((folder/'ids.json').read_text()).items()}
apps={p[0]:p for p in products if not repos[ids[p[0]]].get('hidden')}
def route(i):
    return '/software/'+('ui-compare' if i==74 else re.sub('[_.]','-',ids[i].lower()))+'/'
english={2:'Prompt One by One',5:'Scrape to Markdown',6:'YouTube Channel Scraper',7:'Collection Miner',
 121:'Local Image Studio',123:'NotebookLM One by One',124:'XHS Publisher',125:'Moss Card',134:'Image Gallery Template',
 139:'Viewport Relay',151:'Xiaoyuzhou Transcript Downloader',159:'Douban Watchlist'}
for i,name in ids.items():
    if i in apps:
        repos[name]['landing']=route(i)
        if i in new_covers and (not repos[name].get('cover') or repos[name]['cover'].startswith('software/media/cover-')):
            repos[name]['cover']=f'software/media/cover-{i}.webp'
        if i in (93,125,130,141,145,166,208):
            repos[name]['webDemo']=True
        title=apps[i][2]
        repos[name].setdefault('title',dict(zh=title,en=english.get(i,title)))
        if i==74:
            repos[name]['summary']=dict(zh='在网页上叠加设计稿，用分屏、闪烁和差异热图核对细节。',en='Compare designs with live pages using overlays, split views and pixel differences.')
    else:
        repos[name].pop('landing',None)
catalog.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')


packages={int(k):v for k,v in json.loads((folder/'packages.json').read_text()).items()}
web={93:'打开表盘',125:'开始复习',130:'打开编辑器',141:'体验示例地图'}
paths={
 'right':'M4 12h16m-7-7 7 7-7 7','left':'M20 12H4m7-7-7 7 7 7','out':'M5 19 19 5M6 5h13v13',
 'download':'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5','close':'M5 5l14 14M5 19 19 5',
 'search':'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 'copy':'M9 8h11v13H9zM4 16V3h11','check':'m4 13 5 5L20 6',
 'zoom':'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6','split':'M4 5h16v14H4zM12 2v20m3-14 2 2-2 2m-6 0-2 2 2 2',
 'view':'M2 4h12v13H2zM17 8h5v12h-5zM6 20h4','audio':'M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4',
 'grid':'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 'play':'M6 4v16l13-8z','pause':'M8 5v14m8-14v14','terminal':'m4 6 6 6-6 6m9 0h7',
 'sun':'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 'slides':'M3 4h18v13H3zM8 21h8m-4-4v4M7 9h5m-5 4h9',
 'bars':'M4 19V9m5 10V4m6 15v-7m5 7V7','photo':'M3 5h18v14H3zM3 16l6-6 5 5 3-3 4 4M16 9h.1',
 'pad':'M8 6h8q4 0 5 10t-6 0H9q-7 9-6 0T8 6ZM6 11h4m-2-2v4m7-1h.1m2-2h.1',
 'globe':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18Z',
 'leaf':'M5 18C1 8 11 6 20 4c0 10-3 18-15 14ZM3 21l11-10',
 'orbit':'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 15C-1 8 15 1 20 6S9 23 4 17ZM19 4h.1',
 'chat':'M3 4h18v13H9l-5 4V4Zm5 6h.1m4 0h.1m4 0h.1','film':'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4',
}
def svg(key):
    return f'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="{paths[key]}"/></svg>'

def media(i,key='screen'):
    return f'/software/media/{key}-{i}.webp'

def mark(i):
    icon=media(i,'icon')
    if (root/icon[1:]).is_file():
        return f'<img class="mark" src="{icon}" width="36" height="36" alt="">'
    glyph=styles[i][-1]
    color=styles[i][3] if styles[i][3] not in ('a7ceff','a3efbd','ffd0a0','ff996e','b4bfff') else styles[i][1]
    return f'<span class="mark" aria-hidden="true" style="background:#{color}">{svg(glyph) if glyph in paths else glyph}</span>'

def theme(i):
    _,bg,ink,accent,paper,_=styles[i]
    extra=f";--wall:url({media(i,'wall')});--small:url({media(i,'small')})" if i in mac|{74} else ''
    return f'style="--bg:#{bg};--ink:#{ink};--accent:#{accent};--paper:#{paper}{extra}"'

def page(title,description,url,body,image):
    return f'''<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{escape(title)} · 小桑作品集</title><meta name="description" content="{escape(description)}">
<link rel="canonical" href="https://xiaosang.cc{url}"><meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}"><meta property="og:image" content="https://xiaosang.cc{image}">
<link rel="icon" href="/favicon.png"><link rel="preload" href="/software/media/manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/software/shelf.css?v=4"><script defer src="/software/shelf.js?v=4"></script>
<noscript><style>.switch,.copy,.controls,.qr,.motion,.playbar,.modes,#catalog nav,.search,.compare input,.hint{{display:none!important}}</style></noscript>
</head><body>{body}
<footer class="wrap"><a class="brand" href="/"><img src="/head.png" alt="" width="26" height="26">小桑作品集 {svg('out')}</a>
<a href="https://github.com/holynova">GitHub {svg('out')}</a></footer></body></html>
'''

def header():
    home='<a class="brand" href="/"><img src="/head.png" alt="" width="32" height="32">小桑作品集</a>'
    links='<a href="#catalog">全部软件</a><a href="/">返回作品集 '+svg('out')+'</a>'
    return f'<header id="top" class="wrap">{home}<nav>{links}</nav></header>'

def action(i):
    if i==133:return '查看已知问题','#setup','right'
    if i in store:return '前往 Chrome 商店','https://chromewebstore.google.com/detail/'+store[i],'out'
    if i in web:return web[i],repos[ids[i]]['homepage'],'out'
    if i not in packages:return '查看运行步骤','#setup','terminal'
    label='下载 Mac 版' if i in mac else '下载 Android 版' if i in (144,145,208) else '下载 Windows 版' if i in (147,166) else '下载扩展包' if apps[i][1]==0 else '下载项目源码'
    return label,packages[i]['files'][0]['url'],'download'

def size(file):
    parts=[file['url'].split('.')[-1].upper()]
    n=file.get('size')
    if n:parts.append(f'{n/1000:.0f} KB' if n<1000000 else f'{n/1000000:.1f} MB')
    return ' · '.join(parts)

def actions(i):
    label,url,key=action(i)
    repo=repos[ids[i]]
    extra=('#setup','安装指南' if i not in web else '使用指南')
    if i in auxiliary:extra=(repo['homepage'],auxiliary[i])
    if i==133:extra=(packages[i]['release'],'版本说明')
    if i==93:extra=('/notes/gravity-watch/','开发记录')
    if i==166:extra=(packages[i]['files'][1]['url'],'离线版 · '+size(packages[i]['files'][1]).split(' · ')[-1])
    if i==144:extra=('#desktop','电脑端使用')
    if i==141:extra=('#setup','扫描自己的照片')
    if i not in packages and i not in store and i not in web and i not in auxiliary:extra=(repo['url'],'GitHub 源码')
    secondary='right' if extra[0].startswith('#') else 'out'
    platform=requirements.get(i,apps[i][3])
    if apps[i][1]==0:platform='桌面版 Chrome'+(' · 商店安装' if i in store else ' · 手动加载')
    meta=''
    if i in packages:
        package=packages[i]
        meta=f'<span>{package["version"]} · {size(package["files"][0])}</span>'
    qr=''
    if i in (93,125,130,144,145,208):
        purpose='下载 APK' if i in (144,145,208) else '打开网页版'
        qr=f'''<button type="button" class="qr" aria-haspopup="dialog" data-qr="/software/media/qr-{i}.png" aria-label="手机扫码{purpose}">{svg('grid')} 手机扫码</button>'''
    return f'''<div class="actions"><a class="primary" href="{url}">{svg(key)}{label}</a><a class="secondary" href="{extra[0]}">{extra[1]} {svg(secondary)}</a></div>
    <div class="spec">{meta}<span>{platform}</span>{qr}</div>'''

def terminal(lines,caption):
    return f'''<div class="terminal"><div><i></i>{caption}<button type="button" class="copy">{svg('copy')}<span aria-live="polite">复制</span></button></div>
<pre><code>{escape(chr(10).join(lines))}</code></pre></div>'''

def compare(interactive=True):
    parts=''.join(f'<div class="poster {key}"><span>{title}</span><strong>Dolomiti</strong><small>46°41′ N &nbsp; 12°05′ E</small></div>' for key,title in [('web','网页'),('design','设计稿')])
    control='<input type="range" min="0" max="100" value="52" aria-label="拖动对照设计稿和网页">' if interactive else ''
    return f'<div class="compare">{parts}<b aria-hidden="true">‹ ›</b>{control}</div>'

def layout(i):
    if i in mac:return 'mac'
    if i in phones-{144}:return 'phone'
    if i in cli:return 'cli'
    if i in (2,5,6):return 'panel'
    if i in (141,130):return 'book'
    return 'wide'

def guide(i):
    _,g,title,platform,lead,one,two,setup=apps[i]
    repo=repos[ids[i]]['url']
    intro=''
    note=''
    if g==0:
        if i in store:intro='在桌面版 Chrome 中打开商店页面，点击「添加至 Chrome」，核对权限后确认安装。'
        else:intro='解压 ZIP，在地址栏输入 <code>chrome://extensions</code>。打开「开发者模式」，点击「加载已解压的扩展程序」，选择含 <code>manifest.json</code> 的文件夹。'
    if i in examples or i in (119,134,141):intro=f'先从 <a href="{repo}">GitHub 获取源码 {svg("out")}</a>，在解压后的项目目录打开终端。'
    if i in (149,200):note='此版本采用本地签名，尚未通过 Apple 公证。首次打开前，请核对发布页提供的 SHA-256 校验值。'
    if i==144:note=f'<span id="desktop">在 Mac 或 Windows 上使用</span><br>从 <a href="{repo}">GitHub 获取源码</a>，安装 Node.js 22+，在项目目录双击 <code>start-mac.command</code> 或 <code>start-windows.bat</code>。'
    if i==166:
        offline=packages[i]['files'][1]
        note=f'需要 .NET Framework 4.8 或更高版本。在线安装需联网获取组件，也可选择 <a href="{offline["url"]}">完整离线包 · {size(offline)}</a>。'
    if i==159:note='下方是 macOS / Linux 示例。macOS 也可以直接打开项目里的 start.command。'
    if i==121:note='以下命令在 Windows PowerShell 中运行。'
    if i==124:note='把 ./travel_log 换成自己的图片文件夹。保留 --test 会上传图片并填写表单，跳过最后的发布按钮。'
    if i==133:
        intro='公开的 v0.1.0 压缩包缺少 cards.js、carriers.js 和 diagnostics.js，当前无法完成初始化。建议等待修复。'
        setup=f'<a href="{packages[i]["files"][0]["url"]}">下载原始 ZIP 供排查</a>'
    if i==151:note='先用 --help 查看参数。第二条命令会执行实际下载。'
    if i==122:note='把 my-pipeline.json 替换成自己的配置文件名。'
    if i==134:note='放好图片后再运行下面的构建命令。'
    links=f'<a href="{repo}#readme">{"政策仓库" if i==74 else "GitHub 文档"} {svg("out")}</a>'
    if packages.get(i,{}).get('release'):links+=f'<a href="{packages[i]["release"]}">版本记录 {svg("out")}</a>'
    cmd=commands.get(i) or {124:['pnpm install','pnpm exec playwright install chromium'],151:['node xiaoyuzhou-podcast-transcripts.mjs --help']}.get(i)
    if i==133:cmd=None
    code=terminal(cmd,'本地运行') if cmd else ''
    if i==151:code+=terminal(examples[i],'下载命令示例')
    copy=''.join(f'<p>{text}</p>' for text in [intro,setup,note] if text)
    tips=''
    for item in (one,two):
        head,text=item.split('｜')
        tips+=f'<section><h2>{head}</h2><p>{text}</p></section>'
    return f'''<div class="wrap story"><div class="tips">{tips}</div>
<section id="setup"><div><h2>{"已知问题" if i==133 else "开始使用" if i in web else "本地运行" if cmd or i in examples else "安装与使用"}</h2><div class="links">{links}</div></div>
<div>{copy}{code}</div></section></div>'''

def related(i):
    keys=list(apps)
    others=keys[keys.index(i)+1:]+keys[:keys.index(i)]
    related=sorted(others,key=lambda k:apps[k][1]!=apps[i][1])[:3]
    return '<aside><div class="wrap"><div class="row"><h2>更多软件</h2><a href="/software/">全部软件 '+svg('right')+'</a></div><div class="more">'+''.join(f'<a href="{route(k)}">{mark(k)}{apps[k][2]} {svg("out")}</a>' for k in related)+'</div></div></aside>'


cli={122,123,124}
upright={2,5,6,93,125,145,208}
movies=set(apps)-cli-{74,133,147,208}
context={
    208:"Android 版 · 实际界面",
    1:'时间线模拟演示',2:'扩展侧栏 · 未提交任务',3:'扩展实录 · 示例仓库与检测结果',5:'扩展侧栏 · 示例文章',
    6:'扩展实录 · 示例数据',7:'新标签页 · 示例书签',119:'本地界面 · 模拟回答',121:'离线界面 · 未连接模型',
    125:'手机网页 · 示例牌组',130:'网页版 · 动效预览',133:'历史版本截图',134:'示例画廊',139:'设备配置演示',
    141:'网页版 · 示例足迹',144:'电脑端 · 示例相册',145:'网页版 · 示例照片',147:'Windows 界面',151:'网页配置器 · 未执行下载',
    159:'本地工作台 · 示例片单',166:'网页演示 · 示例游戏库',93:'手机端操作演示',4:'扩展实录 · 示例 JSON',
}
more_views={
    1:[('导入设置','view2')], 4:[('模拟数据','screen')],139:[('多窗口同步示意','screen')],
    141:[('旅行年鉴','view2'),('重访记录','view3')],
    144:[('手机年鉴','screen'),('清理照片','view2'),('按日回看','view3')],
}
def still(i,n):
    if i==208:return media(i,("screen","view2","view3")[n-1])
    if i in mac:
        if n==1:return media(i,'panel' if i==142 else 'screen')
        if n==2:return media(i,'screen' if i==142 else 'view2')
    if i in (93,133):return media(i)
    return f'/software/demos/{i}-{n}.webp'

def lightbox(src,alt):
    return f'<a class="zoom" href="{src}" aria-label="放大查看{alt}"><img src="{src}" alt="{alt}" loading="lazy">{svg("zoom")}</a>'

cli_samples={
    122: ('my-pipeline.json',json.dumps(dict(version=1,name='first-run',mode='text',
          providers=['chatgpt'],prompts=[dict(id='intro',text='给旅拍相册写一句开场白')]),indent=2,ensure_ascii=False).splitlines()),
    123: ('下载与转图命令',['pnpm run download','pnpm run img']),
    124: ('travel_log/meta.json',json.dumps(dict(title='傍晚的老街',content='从桥边走到渡口，收集落日的颜色。',
          tags=['街头摄影','城市漫步']),indent=2,ensure_ascii=False).splitlines()),
}

def stage(i):
    title=apps[i][2]
    if i in cli:
        command=terminal(examples[i],'终端 · '+('试填示例' if i==124 else '运行示例'))
        caption,example=cli_samples[i]
        return command+f'<details><summary>{caption}</summary>'+terminal(example,caption)+'</details>'
    if i==74:
        return compare()+'''<div class="modes"><button aria-pressed="true" data-mode="split">左右分屏</button><button aria-pressed="false" data-mode="blend">透明叠加</button></div><p>交互示例 · 拖动滑杆对照标题位置与颜色</p>'''
    poster=still(i,2 if i in (3,5,121) else 1)
    video=controls=''
    if i in movies:
        src='/screenshots/gravity-watch-face.mp4' if i==93 else f'/software/demos/{i}.mp4'
        cover=f'/software/demos/{i}-1.webp' if i in mac else poster
        video=f'<video muted loop playsinline preload="none" poster="{cover}" aria-label="{title} 操作演示" src="{src}" hidden></video>'
        controls=f'''<button class="motion" aria-label="播放演示">{svg("play")}<span>播放演示</span></button>
        <input type="range" min="0" max="100" step=".1" value="0" aria-label="演示进度"><time>0:00</time>'''
    caption='Mac 面板示例' if i in mac else context[i]
    return f'''<div class="display">
        <a class="snapshot" href="{poster}" aria-label="查看{title}完整界面">
        <img src="{poster}" alt="{title} · {caption}" fetchpriority="high"></a>{video}</div>
        <div class="playbar">{controls}<span class="source">{caption}</span>
        <button class="expand" aria-label="放大查看">{svg("zoom")}</button></div>'''

def walkthrough(i):
    buttons=''
    for n,entry in enumerate(tours[i],1):
        label,copy=entry.split('｜')
        text=f'<span><b>{n:02}</b>{label}</span><span class="explain">{copy}</span>'
        if i in cli|{93,74,133}:
            buttons+=f'<div class="chapter">{text}</div>'
        else:
            link=still(i,n)
            movie=i in mac and n==3
            if movie:link=f'/software/demos/{i}.mp4'
            icon=svg('play' if movie else 'zoom')
            text=text.replace('</span>',icon+'</span>',1)
            buttons+=f'<a href="{link}" class="chapter" data-view="{n}" aria-current="{str(n==1 and i in mac|{147}).lower()}">{text}</a>'
    extras=''
    if i in more_views:
        items=''.join(f'<figure>{lightbox(media(i,k),label)}<figcaption>{label}</figcaption></figure>' for label,k in more_views[i])
        extras=f'<section class="library"><h2>{"Android 版" if i==144 else "更多界面"}</h2><div>{items}</div></section>'
    kind='native' if i in mac else 'portrait' if i in upright else 'shell' if i in cli else 'split' if i==74 else 'landscape'
    label='模拟演示' if i in mac else context.get(i,'')
    return f'''<section id="tour" class="theater {kind} id{i}" aria-label="界面与功能">
    <div class="screen" data-label="{label}">{stage(i)}</div>
    <div class="chapters">{buttons}</div></section>{extras}'''

def detail(i):
    _,g,title,platform,lead,*_=apps[i]
    alert='<p class="alert">v0.1.0 缺少三个前端脚本，启动后会停在数据读取页。下图仅供了解界面。</p>' if i==133 else ''
    body=f'''<header class="wrap bar" id="top"><div><a class="brand" href="/"><img src="/head.png" alt="" width="27" height="27">小桑作品集</a>
    <a href="/software/">软件目录</a></div><nav><a class="guide" href="#tour">功能介绍</a><a href="#setup">{"使用说明" if i in web else "安装与使用"} {svg('right')}</a></nav></header>
    <main class="product"><div class="wrap" {theme(i)}><section class="mast">
    <div><div class="identity">{mark(i)}<h1>{title}</h1></div><p>{lead}</p></div>
    <div class="get">{actions(i)}</div></section>{alert}{walkthrough(i)}</div>
    {guide(i)}{related(i)}</main>
    <dialog aria-label="查看完整界面"><button aria-label="关闭大图">{svg("close")}</button><img alt=""><p></p></dialog>'''
    dest=root/route(i)[1:]
    dest.mkdir(parents=True,exist_ok=True)
    cover=('/'+repos[ids[i]]['cover']) if i in new_covers else still(i,1)
    (dest/'index.html').write_text(page(title,lead,route(i),body,cover))

for i in apps:detail(i)

def miniature(i,large=False):
    if i==74:return compare(False)
    if i in cli:return '<div class="snippet"><i></i><code>$ '+escape(examples[i][0])+'</code><code>$ ▍</code></div>'
    if i in movies|{147} and i not in mac|{93}:
        src=still(i,2 if i in (3,5) else 1) if large else f'/software/demos/thumb-{i}.webp'
        return f'<img src="{src}" alt="" loading="lazy">'
    key='panel' if i==142 else 'screen' if large else 'thumb'
    return f'<img src="{media(i,key)}" alt="" {"fetchpriority=high" if large and i==200 else "loading=lazy"}>'

def tile(i):
    _,g,title,platform,lead,*_=apps[i]
    terms=escape(' '.join([ids[i],repos[ids[i]]['title']['en'],str(i).zfill(3),platform,groups[g],title,lead,short[i]]))
    return f'''<a class="tile" href="{route(i)}" data-g="{g}" data-search="{terms}" {theme(i)}>
<div class="mini {layout(i)} id{i}">{miniature(i)}</div><div class="caption">{mark(i)}<div><h2>{title}</h2><p>{short[i]}</p></div>{svg('out')}</div></a>'''

def spotlight(i):
    title=apps[i][2]
    return f'''<article class="focus id{i} {layout(i)}" {theme(i)} {'' if i==featured[0] else 'hidden'}>
<div><h2>{title}</h2><p>{short[i]}</p><a class="primary" href="{route(i)}">了解详情 {svg('right')}</a></div>
<div class="show">{miniature(i,True)}</div></article>'''

filters=''.join(f'<button data-filter="{i}" aria-pressed="{str(i==-1).lower()}">{g}<sup>{sum(i==-1 or p[1]==i for p in apps.values())}</sup></button>' for i,g in enumerate(['全部']+groups,-1))
slides=''.join(spotlight(i) for i in featured)
dots=''.join(f'<button data-slide="{n}" aria-pressed="{str(not n).lower()}" aria-label="展示{apps[i][2]}"></button>' for n,i in enumerate(featured))
body=header()+f'''<main class="wrap shelf">
<section class="featured" aria-label="精选软件"><div aria-live="polite">{slides}</div>
<div class="controls"><button data-step="-1" aria-label="上一个">{svg("left")}</button>{dots}<button data-step="1" aria-label="下一个">{svg("right")}</button></div></section>
<section id="catalog"><div class="row"><h1>软件目录</h1><label class="search">{svg('search')}
<input type="search" aria-label="搜索软件" placeholder="搜索名称、平台或编号"></label></div>
<nav aria-label="软件类型">{filters}</nav>
<div class="grid">{''.join(tile(i) for i in apps)}</div>
<div id="empty" hidden>没有匹配的软件。<button>清空筛选</button></div></section></main>'''
(out/'index.html').write_text(page('软件目录','小桑的 Chrome 扩展、桌面软件、手机应用与本地工具。','/software/',body,media(200,'screen')))
print(len(apps),'pages')
