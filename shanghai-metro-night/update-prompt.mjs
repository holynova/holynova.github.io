export const UPDATE_DATA_PROMPT=`请更新本仓库（shanghai-metro-night）的上海、北京与广州地铁官方首末班时刻表及路网示意图数据，步骤如下：

1. 检查并抓取最新官方原始数据（禁止自行估算或插值）：
   - 北京地铁：
     * 首末班时刻表 JSON：https://www.bjsubway.com/api/guanwang/v2/getTimeinfos -> 保存至 sources/beijing/timeinfos.json
     * 官方路网矢量 XML：先访问 https://map.bjsubway.com/ 检查页面引用的最新 beijing.xml 版本参数，再抓取对应 XML 保存至 sources/beijing/beijing.xml
     * 换乘与站名映射：https://map.bjsubway.com/subwaymap/interchange.xml 与 https://map.bjsubway.com/stations -> 保存至 sources/beijing/
     * 检查是否存在新开通线路、暂缓开通/施工封闭站变更（如八角游乐园、木樨地、大钟寺、陶然桥）以及周末常态延时规则变更（如大兴机场线周日延时），同步更新 scripts/import-beijing.py 中的 LINE_META、suspended、schedule.mjs 与 retrieved 日期（改为当天 YYYY-MM-DD）。
   - 上海地铁：
     * 首末班时刻表页：https://service.shmetro.com/hcskb/index.htm（逐线核对 sources/line*-official.json，含周末延时、短线终点与定点加班车）
     * 官方网络示意图：https://service.shmetro.com/yxxlt/index.htm（检查最新矢量版本并更新 sources/official-map-config.json 与 official-map-geometry.json）
     * 同步更新 scripts/import-official.mjs 与 scripts/import-map.py 中的 retrieved 日期为当天 YYYY-MM-DD。
   - 广州地铁：
     * 官方线网与站点接口：https://apis.gzmtr.com/app-map/metroweb/linestation -> 保存至 sources/guangzhou/linestation.json
     * 官方首末班时刻接口：逐站调用 https://apis.gzmtr.com/app-map/serviceTime/list/{station} -> 保存至 sources/guangzhou/timetables.json（含 retrieved 日期）
     * 线网布局 JSON：https://map.amap.com/service/subway?_1&srhdata=4401_drw_guangzhou.json -> 保存至 sources/guangzhou/amap-drw.json
     * 检查新开通线路、12 号线贯通、暂停服务站（如机场南）与短线终点变更，同步更新 scripts/import-guangzhou.py 中的 LINE_SPECS、SUSPENDED 与 retrieved 日期。

2. 重新构建并校验全部逻辑与数据完整性：
   - 运行 pnpm run build（或 npm run build）重新生成 dist/official-data.mjs、dist/map-data.mjs、dist/beijing-data.mjs、dist/guangzhou-data.mjs。
   - 运行 pnpm test（或 npm test），确认所有线路、拓扑、跨午夜延续、短线终点、加班车及早晚变化段计算全部通过；如有新增线路或新站名，补充对应单元测试到 tests/。

3. 更新页面与文档中的采集日期（dist/sources.html、README.md），并在浏览器中启动本地服务抽查上海、北京、广州三张地图的早间开线、夜间收车、全图缩放与站点详情。`;
