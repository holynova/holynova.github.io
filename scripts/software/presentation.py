"""Art direction and onboarding details, keyed by the portfolio's stable IDs."""
# Headline lines, background, ink, accent, catalog backdrop, mark
styles = {
 208: ('把机械手感，|装进口袋。','f6f5f0','222320','b13c15','e9e5dc','EDC'),
 200: ('测试结束，|清理后台浏览器。','132532','ffffff','ffffff','1a372e','B'),
 149: ('热点流量，|花在哪了？','1a251f','ffffff','ffffff','535f3c','H'),
 142: ('Mac 充电，|现在多少瓦？','101934','ffffff','ffffff','152450','W'),
 1: ('让旧书签，回到时间线。','f3f8fc','102a42','1466a1','c5dcef','X'),
 2: ('写好一组，|逐张生成。','171822','f5f3ff','c9c2ff','b1aeed','P'),
 3: ('从 GitHub 仓库，直达演示。','f7f9f8','182c23','116340','c7dfcd','G'),
 4: ('从一段 JSON 到可用的代码。','faf7f1','342920','aa4825','e8cfba','{}'),
 5: ('一篇网页，一份 Markdown。','eff8f3','09382c','16624c','a2d2b6','M'),
 6: ('一个频道，|一张清单。','f7f8f3','19332a','08694f','c5dfd3','play'),
 7: ('新标签页里的旧收藏。','0e2d25','f4ffe7','cdf8af','548577','C'),
 74: ('设计稿和网页，差在哪里？','f6f6f4','181a1e','3434de','c2d8ff','split'),
 139: ('滚动一次，看遍不同屏宽。','fbf6ee','3c231c','932f14','e4bda7','view'),
 93: ('倾斜手腕，|让时间滚动。','eeeae3','312923','714634','dfcfc1','orbit'),
 125: ('今天，|该复习什么？','eef3e9','152f27','155643','c0d0b4','leaf'),
 130: ('让字，|动起来。','e1ff59','1a1c15','1a1c15','dcf751','Tt'),
 144: ('给相册，|腾点空间。','181719','fffbf6','ffd0a0','ebb881','photo'),
 145: ('从一张照片，|回到那一天。','fbf2e8','34271e','8a4227','d5aa90','sun'),
 166: ('你的游戏，终于在一起了。','1c1917','fff5eb','ff996e','9f5d43','pad'),
 147: ('谁在用你的 VPN 流量？','f6f3e6','282a13','4f5d25','c4c595','bars'),
 119: ('问一遍，看四种答案。','f3f4f8','202538','3e4686','ced4eb','chat'),
 121: ('本地生图，从排队到选片。','10132a','f4f5ff','b4bfff','66609d','photo'),
 133: ('换个部署，哪里更快？','f1f7f7','102f36','196363','bddfda','bars'),
 134: ('给一组照片，做一座画廊。','f7f6f0','29291f','76502c','dbd0c2','photo'),
 141: ('把走过的路，|连成一幅地图。','f2f3e7','212f26','345734','94a788','globe'),
 159: ('想看的电影，慢慢挑。','f4f8f1','19322d','22614c','c0d6c4','film'),
 122: ('多轮提问，|写成一个流程。','121e1b','f4fff6','a3efbd','90cfaf','terminal'),
 123: ('从参考链接，|到整套幻灯片。','f3effd','2e2542','5d409f','bda8e9','slides'),
 124: ('图文排好，|先试填再发布。','fff4ef','3d2324','ae343f','e7aca4','grid'),
 151: ('把播客，|整理成文字稿。','151d2c','f1f6ff','a7ceff','8aade2','audio'),
}
# Short, product-specific summaries for the gallery and the selected software.
short = {
 208:'用振动和声音模拟 17 款机械玩具',
 200:'按来源整理 Mac 上的浏览器进程',1:'在 X 时间线里重读收藏',141:'在地球仪上回顾旅行照片',74:'在网页上逐像素对照设计稿',
 142:'从菜单栏读取 Mac 实时充电功率',144:'在相似连拍和大视频里做减法',93:'一块能感受重力的动态表盘',130:'把文字动效导出成视频或 GIF',
 7:'每个新标签页，三条旧书签',139:'同步检查不同屏宽下的网页',149:'追踪 Mac 上每个应用的热点用量',125:'用间隔重复安排今天的闪卡',
 4:'修复、格式化 JSON 并生成类型',119:'并排阅读四个模型的回答',145:'沿着一张老照片整理相册',3:'检测仓库的 GitHub Pages 地址',
 166:'在一个书架上启动本地游戏',2:'让提示词在侧边栏排队生图',147:'按应用统计 VPN 和全局流量',5:'把网页正文和图片存进笔记',
 6:'筛选、排序并导出频道视频',121:'管理 ComfyUI 任务与成图',133:'按地区对比两套部署的速度',159:'在本地整理豆瓣想看片单',
 134:'从一批原图构建静态摄影网站',122:'按顺序将问题发送到不同平台',123:'批量生成幻灯片与长图',124:'拆分图集、拼接封面、预览排期',151:'导出播客节目单和可用文字稿',
}
commands = {
 119:['node server.js'], 134:['pnpm install','pnpm run ingest','pnpm run validate','pnpm run build'],
 141:['pnpm install','pnpm run local'], 133:['python3 app.py'],
 159:['python3 -m venv .venv','source .venv/bin/activate','python -m pip install -r requirements.txt','python server.py'],
 121:['.\\install.bat','.\\start_server.bat'],
}
requirements = {
 144:'Android 8.0+ · 手机安装包',145:'Android 8.0+ · 手机安装包',
 93:'手机浏览器 · 桌面支持摇杆',130:'浏览器本地导出 · 无需安装',125:'可添加到主屏幕 · 支持离线',
 141:'示例数据 · 扫描本机照片需要 Node.js 22+',166:'Windows 10 1903+ · x64 · 在线安装',
}
auxiliary = {208:'在线试玩',74:'隐私政策',119:'预览界面',134:'示例画廊',142:'模拟充电',145:'体验网页版',166:'浏览示例库',200:'体验网页版演示'}
mac = {200,142,149}
phones = {208,93,125,144,145}
featured = [200,74,144,141]

# Portfolio covers follow the new landing pages where the old card pictured a
# retired download screen, placeholder or policy. Keep original captures intact.
new_covers={2,3,4,5,7,74,122,123,124,139,141,142,147,149,151,159,200}
