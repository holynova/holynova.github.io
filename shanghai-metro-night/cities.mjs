import officialData from './official-data.mjs';
import mapData from './map-data.mjs';
import beijingData from './beijing-data.mjs';
import guangzhouData from './guangzhou-data.mjs';
import {lines as shanghaiLines,stations as shanghaiStations,edges as shanghaiEdges,buildEdges} from './network.mjs';
import {extended,edgeInfo,beijingEdgeInfo,guangzhouEdgeInfo} from './schedule.mjs';
import {cityBounds as shanghaiCityBounds} from './layout.mjs';

function makeStationLines(lineList){
 return name=>lineList.filter(l=>l.names.includes(name));
}

export const cities={
 shanghai:{
  id:'shanghai',checked:'2026-12-25',
  name:'上海',
  title:'上海地铁',
  retrieved:officialData.retrieved,
  version:mapData.version,
  sourceUrl:officialData.source,
  mapSourceUrl:mapData.source,
  sourceLabel:'上海地铁官方时刻表与网络示意图',
  defaultStation:'人民广场',
  lines:shanghaiLines,
  stations:shanghaiStations,
  edges:shanghaiEdges,
  stationLines:makeStationLines(shanghaiLines),
  suspended:{},
  mapSize:mapData.mapSize,
  cityBounds:shanghaiCityBounds,
  positions:mapData.positions,
  labels:mapData.labels,
  paths:mapData.paths,
  landmarks:{type:'shanghai',riverPath:mapData.riverPath,riverLabelAt:mapData.positions['塘桥']},
  calendarNote:date=>extended(date)?'周五 / 周六延时时刻表':'常规时刻表',
  edgeInfo:(edge,date,minute)=>edgeInfo(edge,date,minute),
  lineLabel:line=>line.label||`${line.id} 号线`,
 },
 beijing:{
  id:'beijing',checked:'2026-12-25',
  name:'北京',
  title:'北京地铁',
  retrieved:beijingData.retrieved,
  version:beijingData.version,
  sourceUrl:beijingData.source,
  mapSourceUrl:beijingData.mapSource,
  sourceLabel:'北京地铁官网首末车时刻表与路网示意图',
  defaultStation:'天安门东',
  lines:beijingData.lines,
  stations:Object.keys(beijingData.positions),
  edges:buildEdges(beijingData.lines),
  stationLines:name=>{
   const active=beijingData.lines.filter(l=>l.names.includes(name));
   const susp=beijingData.suspended?.[name];
   if(susp&&!active.some(l=>l.id===susp.line)){
    const sl=beijingData.lines.find(l=>l.id===susp.line);
    if(sl)return [...active,sl];
   }
   return active;
  },
  suspended:beijingData.suspended||{},
  mapSize:beijingData.mapSize,
  cityBounds:beijingData.cityBounds,
  positions:beijingData.positions,
  labels:beijingData.labels,
  paths:beijingData.paths,
  landmarks:{type:'beijing',...beijingData.landmarks},
  calendarNote:()=>'官方常态首末班时刻表（不含临时延时）',
  edgeInfo:(edge,date,minute)=>beijingEdgeInfo(edge,date,minute),
  lineLabel:line=>line.label||line.id,
 },
 guangzhou:{
  id:'guangzhou',
  name:'广州',
  title:'广州地铁',
  retrieved:guangzhouData.retrieved,
  version:guangzhouData.version,
  sourceUrl:guangzhouData.source,
  mapSourceUrl:guangzhouData.mapSource,
  sourceLabel:'广州地铁官方首末班时刻表与高德线网示意图',
  defaultStation:'体育西路',
  lines:guangzhouData.lines,
  stations:Object.keys(guangzhouData.positions),
  edges:buildEdges(guangzhouData.lines),
  stationLines:name=>{
   const active=guangzhouData.lines.filter(l=>l.names.includes(name));
   const susp=guangzhouData.suspended?.[name];
   if(susp&&!active.some(l=>l.id===susp.line)){
    const sl=guangzhouData.lines.find(l=>l.id===susp.line);
    if(sl)return [...active,sl];
   }
   return active;
  },
  suspended:guangzhouData.suspended||{},
  mapSize:guangzhouData.mapSize,
  cityBounds:guangzhouData.cityBounds,
  positions:guangzhouData.positions,
  labels:guangzhouData.labels,
  paths:guangzhouData.paths,
  landmarks:{type:'guangzhou',...guangzhouData.landmarks},
  calendarNote:()=>'官方常态首末班时刻表（含广佛线、佛山2号线）',
  edgeInfo:(edge,date,minute)=>guangzhouEdgeInfo(edge,date,minute),
  lineLabel:line=>line.label||line.id,
 },
};
export const cityOrder=['shanghai','beijing','guangzhou'];
export const getCity=id=>cities[id]||cities.shanghai;
