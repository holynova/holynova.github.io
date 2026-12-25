import {cities,cityOrder,getCity} from './cities.mjs';
import {timeLabel,shanghaiMinute} from './network.mjs';
import {todayShanghai,serviceTime} from './schedule.mjs';
import {computeTransitionPhases,nextShowStep,lineChanges} from './show-plan.mjs';
import {effectiveDate,applyRangeMode} from './timeline.mjs';
import {UPDATE_DATA_PROMPT} from './update-prompt.mjs';
import {createRouteRenderer} from './route-canvas.mjs';

const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
const scroller=$('map-scroll');
const routeCanvas=createRouteRenderer($('route-canvas'),scroller,$('map-stage'));
const savedCity=(()=>{try{const p=new URLSearchParams(location.search).get('city')||localStorage.getItem('metro-city');return cities[p]?p:'shanghai';}catch{return 'shanghai';}})();
const savedLabels=(()=>{try{return localStorage.getItem('metro-labels')!=='0';}catch{return true;}})();
let city=getCity(savedCity);
let minute=shanghaiMinute(),date=todayShanghai(),live=true,playing=false,zoom=.7,autoFit=true,showLabels=savedLabels;
let uiMode='normal',rangeMode='all',filter='all',selectedStation=city.defaultStation;
let showPlan=null,showWorker=null,fastForward=false,skippingPlateau=false;
let edgeStates=new Uint8Array(0),nodes=new Map(),phaseCache={key:'',value:null},lastNetKey='';
let rafId=null,drawRafId=null,lastFrameAt=0,playHead=minute,fromMinute=minute,beatElapsed=0,beatDuration=140,pendingSnap=true;
let hintTimer=null;

function el(tag,attrs,parent=$('map')){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;}
function phases(forDate=date){
 if(showPlan&&forDate===date)return showPlan.phases;
 const key=`${city.id}|${forDate}`;
 if(phaseCache.key!==key){phaseCache={key,value:computeTransitionPhases(forDate,city.edges,city.edgeInfo)};}
 return phaseCache.value;
}

function applyLabelsVisibility(){
 document.body.classList.toggle('hide-labels',!showLabels);
 const btn=$('labels-toggle');
 btn.setAttribute('aria-pressed',String(showLabels));
 btn.setAttribute('aria-label',showLabels?'隐藏地铁站名':'显示地铁站名');
 btn.title=showLabels?'当前显示站名，点击隐藏':'当前隐藏站名，点击显示';
 try{localStorage.setItem('metro-labels',showLabels?'1':'0');}catch{}
}

function dismissGestureHint(){
 const hint=$('gesture-hint');
 if(!hint||hint.hidden)return;
 if(hintTimer){clearTimeout(hintTimer);hintTimer=null;}
 hint.classList.add('fading');
 setTimeout(()=>{hint.hidden=true;},360);
 try{sessionStorage.setItem('metro-zoom-hint','1');}catch{}
}

function maybeShowGestureHint(){
 try{if(sessionStorage.getItem('metro-zoom-hint')==='1')return;}catch{}
 const hint=$('gesture-hint');
 if(!hint)return;
 hint.textContent=(matchMedia('(pointer: coarse)').matches||innerWidth<=900)?'双指捏合或 ± 缩放地图 · 点车站看时刻':'双指捏合 / Ctrl+滚轮 / ± 可缩放地图 · 拖动浏览';
 hint.hidden=false;
 hintTimer=setTimeout(dismissGestureHint,3600);
}

function renderFreshnessInfo(){
 const today=todayShanghai();
 $('freshness-badge').textContent=city.checked?`核验 ${city.checked}`:`采集 ${city.retrieved}`;
 $('city-freshness-list').innerHTML=cityOrder.map(id=>{
  const c=cities[id];
  const days=Math.max(0,Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(c.retrieved+'T12:00:00Z'))/86400000));
  return `<li><strong>${c.name}</strong>：采集于 ${c.retrieved}（距当前 ${days} 天，版本 ${c.version}，${c.lines.length} 条线）${c.checked?'，首末班复核于 '+c.checked:''}</li>`;
 }).join('');
 $('update-prompt-preview').textContent=UPDATE_DATA_PROMPT;
}

function drawCanvasNow(now=performance.now()){
 const stillAnimating=routeCanvas.render(now);
 if(stillAnimating&&rafId===null)rafId=requestAnimationFrame(frameLoop);
 return stillAnimating;
}

function scheduleCanvasDraw(){
 if(rafId!==null||drawRafId!==null)return;
 drawRafId=requestAnimationFrame(now=>{drawRafId=null;drawCanvasNow(now);});
}

function buildCityMap(){
 const svg=$('map');svg.replaceChildren();nodes=new Map();lastNetKey='';pendingSnap=true;
 edgeStates=new Uint8Array(city.edges.length*2);
 routeCanvas.setCity(city);
 routeCanvas.setFilter('all');
 svg.setAttribute('viewBox',`0 0 ${city.mapSize.width} ${city.mapSize.height}`);
 svg.setAttribute('aria-label',`${city.title} ${city.lines.length} 条线路双向服务示意图`);
 document.title=`末班之后｜${city.title}时间地图`;
 $('map-attribution').textContent=city.id==='guangzhou'?`广州地铁官方时刻表 · 高德线网示意图 · 采集 ${city.retrieved}`:`${city.title}官方示意图 · 采集 ${city.retrieved}`;

 const geography=el('g',{'aria-hidden':'true'},svg);
 if(city.landmarks.type==='shanghai'){
  const riverLabel=el('text',{x:city.landmarks.riverLabelAt[0]+20,y:city.landmarks.riverLabelAt[1]+70,class:'river-label'},geography);riverLabel.textContent='黄浦江';
 }else if(city.landmarks.type==='beijing'){
  const [tx,ty]=city.landmarks.tam;
  const tam=el('text',{x:tx,y:ty+5,'text-anchor':'middle',class:'landmark-label'},geography);tam.textContent='天安门';
  const [cx,cy]=city.landmarks.capAirport;
  const ca=el('text',{x:cx,y:cy,'text-anchor':'middle',class:'landmark-label'},geography);ca.textContent='✈ 首都机场';
  const [dx,dy]=city.landmarks.dxAirport;
  const da=el('text',{x:dx,y:dy,'text-anchor':'middle',class:'landmark-label'},geography);da.textContent='✈ 大兴机场';
 }else if(city.landmarks.type==='guangzhou'){
  const [bx,by]=city.landmarks.baiyunAirport;
  const ba=el('text',{x:bx,y:by,'text-anchor':'start',class:'landmark-label'},geography);ba.textContent='✈ 白云机场';
  const [sx,sy]=city.landmarks.gzSouth;
  const gs=el('text',{x:sx,y:sy,'text-anchor':'middle',class:'landmark-label'},geography);gs.textContent='🚄 广州南站';
 }
 const north=el('text',{x:city.mapSize.width-120,y:130,class:'map-orientation'},geography);north.textContent='↑ 北';

 const nodeLayer=el('g',{},svg);

 for(const name of city.stations){
  const [x,y]=city.positions[name],interchange=city.stationLines(name).length>1,susp=Boolean(city.suspended[name]);
  const g=el('g',{class:'stop',tabindex:0,role:'button','aria-label':`查看${name}`,...(susp?{'data-suspended':'true'}:{})},nodeLayer);
  el('circle',{cx:x,cy:y,r:18,fill:'transparent'},g);
  const circle=el('circle',{cx:x,cy:y,r:interchange?8:4,fill:'var(--surface)',stroke:'var(--station)','stroke-width':interchange?2:1.5},g);
  if(interchange)el('circle',{cx:x,cy:y,r:3,fill:'var(--surface)'},g);
  const p=city.labels[name];
  const text=el('text',{x:p.x,y:p.y,'text-anchor':p.anchor||'start',...(p.rotate?{transform:`rotate(${p.rotate} ${p.x} ${p.y})`}:{}),class:interchange?'interchange-label':''},g);
  if(p.lines){p.lines.forEach((l,i)=>{const span=el('tspan',{x:p.x,dy:i?18:0},text);span.textContent=l;});}else text.textContent=name;
  g.onclick=()=>select(name,true,true);
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(name,true,true);}};
  nodes.set(name,{g,circle,x,y,vis:null,active:null,selected:null,interchange});
 }

 $('station-options').innerHTML=[...city.stations].sort((a,b)=>a.localeCompare(b,'zh')).map(s=>`<option>${s}</option>`).join('');
 $('line-select').innerHTML='<option value="all">全部线路</option>'+city.lines.map(l=>`<option value="${l.id}">${city.lineLabel(l)}</option>`).join('');
 filter='all';
 selectedStation=city.stations.includes(city.defaultStation)?city.defaultStation:city.stations[0];
 $('station').value=selectedStation;
 $('station-message').textContent='';
 document.querySelectorAll('[data-city]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.city===city.id)));
 renderFreshnessInfo();
}

function selectedDate(){return effectiveDate(date,minute);}
const info=edge=>city.edgeInfo(edge,selectedDate(),minute%1440);
function select(name,pan=false,show=false){
 if(!city.stations.includes(name))return;
 selectedStation=name;$('station').value=name;$('station-message').textContent='';$('station').removeAttribute('aria-invalid');
 if(filter!=='all'&&!city.stationLines(name).some(l=>l.id===filter))setFilter('all');
 renderDetail();if(show)showDetails();if(pan){autoFit=false;updateFitButton();centerOn(...city.positions[name]);}
}

function syncSelectionRings(){
 for(const [n,v]of nodes){
  const stroke=n===selectedStation?'var(--accent)':v.interchange?'var(--text)':'var(--station)';
  if(v.selected!==stroke){v.selected=stroke;v.circle.setAttribute('stroke',stroke);}
 }
}

function renderDetail(){
 const name=selectedStation;
 $('show-detail').setAttribute('aria-label',`查看${name}时刻`);
 if($('station-details').hidden){syncSelectionRings();return;}
 const sl=city.stationLines(name);
 let html=`<h2>${name}</h2><p class="station-meta">${sl.map(l=>city.lineLabel(l)).join(' / ')}${sl.length>1?' · 换乘站':''}</p>`;
 if(city.suspended[name]){
  const susp=city.suspended[name];
  html+=`<div class="direction"><strong style="--direction-color:var(--closed)">${city.lineLabel(city.lines.find(l=>l.id===susp.line))}</strong><div class="status closed">○ 暂未停靠</div><p class="note">${susp.note}</p></div>`;
 }
 for(const e of city.edges.filter(e=>e.from===name&&(filter==='all'||e.line===filter))){
  const l=city.lines.find(l=>l.id===e.line),s=info(e);
  html+=`<div class="direction"><strong style="--direction-color:${l.color}">${city.lineLabel(l)}${s.directionLabel?' · '+s.directionLabel:''} → ${e.to}</strong><div class="status ${s.state}">${s.state==='open'?'●':'○'} ${s.reason}${s.remaining!=null&&s.remaining<=30?` · 距末班 ${s.remaining} 分钟`:''}</div><dl><div><dt>首班</dt><dd>${serviceTime(s.first)}</dd></div><div><dt>最后可上车</dt><dd>${serviceTime(s.last)}</dd></div><div><dt>最晚班次终点</dt><dd>${s.destination||'待核实'}</dd></div></dl>${s.carry?'<p class="note">延续 '+s.date+' 的运营服务</p>':''}${s.notes.map(n=>`<p class="note">${n}</p>`).join('')}</div>`;
 }
 $('detail').innerHTML=html;
 syncSelectionRings();
}

function setFilter(id){
 clearCues();
 filter=id;$('line-select').value=id;
 if(id!=='all'&&!city.stationLines(selectedStation).some(l=>l.id===id)){
  selectedStation=city.edges.find(e=>e.line===id)?.from||city.lines.find(l=>l.id===id)?.names[0]||selectedStation;
  $('station').value=selectedStation;
 }
 $('station-message').textContent='';render();autoFit=false;updateFitButton();centerOn(...city.positions[selectedStation]);
}

function setPlayControl(active){
 const btn=$('play');
 btn.setAttribute('aria-pressed',String(active));
 btn.setAttribute('aria-label',active?'暂停':'播放');
 btn.title=active?'暂停播放':'播放时间演化';
}

function updateSliderVisual(val=playing?playHead:minute){
 const slider=$('slider');
 const min=Number(slider.min)||0,max=Number(slider.max)||1439;
 const clamped=Math.max(min,Math.min(max,val));
 const pct=max>min?((clamped-min)/(max-min))*100:0;
 slider.value=String(clamped);
 slider.style.setProperty('--progress',`${pct.toFixed(3)}%`);
}

function updateModeStatus(){
 const t=timeLabel(minute),cinema=uiMode==='cinema',endMin=showPlan?showPlan.phases.evening.end:1680;
 const modeText=live?`${city.name}当前时间`:showWorker?'准备放映…':cinema?(minute>=endMin?'放映结束':!playing?'放映已暂停':skippingPlateau?'快进跳过白天平稳时段':fastForward?'平稳时段 · 快进':'重点放映：开线与收车'):playing?'匀速播放':rangeMode==='morning'?'早间开线变化段':rangeMode==='evening'?'夜间收车变化段':rangeMode==='night'?'夜间放大时段':'所选时间';
 const eff=selectedDate();
 $('selected-time').textContent=(minute>=1440?'次日 ':'')+t;
 $('mode').textContent=modeText;
 $('mode-popover').textContent=modeText;
 $('viewing-date').textContent=eff;
 $('viewing-date-popover').textContent=eff;
 $('dock-status').hidden=!(cinema||showWorker||!$('show-status').hidden);
 $('zen-clock').textContent=(playing||cinema)?`${minute>=1440?'次日 ':''}${t}`:'';
 $('now').setAttribute('aria-pressed',String(live));
 $('now').querySelector('.btn-label').textContent=live?'实时':'回现在';
}

function render(now=performance.now()){
 const t=timeLabel(minute),eff=selectedDate();
 updateModeStatus();
 updateSliderVisual();
 $('slider').setAttribute('aria-valuetext',t);
 $('time-input').value=t;$('date').value=date;
 $('date-label').textContent=uiMode==='cinema'?'放映起始日期':(rangeMode==='night'||rangeMode==='evening')?'夜间起始日期':'查看日期';
 $('calendar-note').textContent=city.calendarNote(eff);

 if(playing)$('events').hidden=false;
 const netKey=`${city.id}|${eff}|${minute%1440}|${filter}`;
 if(lastNetKey!==netKey){
  lastNetKey=netKey;
  const counts=Object.fromEntries(city.lines.filter(l=>filter==='all'||l.id===filter).map(l=>[l.id,0]));
  let open=0,total=0;const available=new Set();
  const nEdges=city.edges.length;
  for(let i=0;i<nEdges;i++){
   const edge=city.edges[i];
   const vis=filter==='all'||filter===edge.line;
   const s=info(edge);
   edgeStates[i]=s.state==='open'?1:s.state==='unknown'?2:0;
   edgeStates[nEdges+i]=s.extraOnly?1:0;
   if(!vis)continue;
   total++;
   if(s.state==='open'){counts[edge.line]++;open++;available.add(edge.from);}
  }
  publishChanges(counts);
  routeCanvas.setFilter(filter);
  routeCanvas.syncStates(edgeStates,now,pendingSnap,fastForward||skippingPlateau);
  pendingSnap=false;
  for(const [name,n]of nodes){
   const vis=filter==='all'||city.stationLines(name).some(l=>l.id===filter);
   if(n.vis!==vis){n.vis=vis;n.g.style.display=vis?'':'none';}
   if(!vis)continue;
   const active=!city.suspended[name]&&available.has(name);
   if(n.active!==active){
    n.active=active;n.g.dataset.active=String(active);
    n.circle.setAttribute('fill',active?'var(--surface)':'var(--closed)');
   }
  }
  const countStations=city.stations.filter(n=>filter==='all'||city.stationLines(n).some(l=>l.id===filter)).length;
  $('count').textContent=`有车方向 ${open} / ${total}，${countStations} 站`;
  drawCanvasNow(now);
 }
 renderDetail();
}

function setCinemaControl(text,pressed,ariaLabel){
 const b=$('cinema');
 b.querySelector('.btn-label').textContent=text;
 b.setAttribute('aria-pressed',String(pressed));
 b.setAttribute('aria-label',ariaLabel);
}

let feed='log',lastCounts=null,lane=0;
const closingLines=new Set();
const feedButtons=document.querySelectorAll('[data-feed]');
function setFeed(mode){
 feed=mode;
 for(const button of feedButtons)button.setAttribute('aria-pressed',String(button.dataset.feed===mode));
 $('events').dataset.feed=mode;
 $('danmaku').replaceChildren();
 if(mode==='log')$('event-log').scrollTop=$('event-log').scrollHeight;
}
for(const button of feedButtons)button.onclick=()=>setFeed(button.dataset.feed);
setFeed(feed);
function clearCues(){
 lastNetKey='';lastCounts=null;closingLines.clear();lane=0;
 $('event-log').replaceChildren();$('danmaku').replaceChildren();$('events').hidden=true;
}
function publishChanges(counts){
 const cues=lineChanges(lastCounts,counts,minute,closingLines);
 lastCounts=counts;
 if(!playing||!cues.length)return;
 const log=$('event-log'),groups=new Map();
 const clock=(minute>=1440?'次日 ':'')+timeLabel(minute);
 for(const cue of cues){
  const line=city.lines.find(l=>l.id===cue.line);
  const row=document.createElement('div'),name=document.createElement('b');
  row.className='event-row';
  name.style.setProperty('--route',line.color);
  name.textContent=city.lineLabel(line);
  const action={open:'开线',closing:'部分收车',closed:'收车'}[cue.kind];
  row.append(clock+' ',name,' '+action);
  log.append(row);
  if(!groups.has(action))groups.set(action,[]);
  groups.get(action).push(name);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 log.scrollTo({top:log.scrollHeight,behavior:reduced?'instant':'smooth'});
 if(feed!=='fly')return;
 const lanes=Math.max(3,Math.min(6,Math.floor((innerHeight-178)/34)));
 const speed=Math.max(175,innerWidth/5);
 for(const [action,names] of groups){
  while(names.length){
   const node=document.createElement('div');
   node.className='danmaku-item event-row';
   const track=lane++%lanes;
   node.style.top=track*34+'px';
   node.append(clock+' '+action);
   $('danmaku').append(node);
   do{
    node.append(names.shift().cloneNode(true));
   }while(names.length&&node.offsetWidth<Math.min(innerWidth-120,360));
   const duration=(innerWidth+node.offsetWidth)/speed;
   node.style.animationDuration=duration+'s';
   // Keep a safe gap from the preceding message even after pausing.
   const prev=Array.from($('danmaku').children).findLast(n=>n!==node&&n.style.top===node.style.top);
   if(prev){
    if(reduced)prev.remove();
    else{
     const gap=prev.getBoundingClientRect().right+20-innerWidth;
     const pending=prev.getAnimations()[0]?.effect.getComputedTiming();
     const wait=pending?Math.max(0,pending.delay-pending.localTime):0;
     node.style.animationDelay=(wait+Math.max(0,gap/speed*1000))+'ms';
    }
   }
   node.onanimationend=()=>node.remove();
   if(reduced)setTimeout(()=>node.remove(),4000);
  }
 }
}
function stop(){
 playing=false;skippingPlateau=false;fastForward=false;
 if(rafId!==null){cancelAnimationFrame(rafId);rafId=null;}
 lastFrameAt=0;beatElapsed=0;playHead=minute;fromMinute=minute;
 document.body.classList.remove('is-playing');
 document.body.classList.add('playback-paused');
 setPlayControl(false);
 if(showWorker){showWorker.terminate();showWorker=null;$('play').disabled=false;setCinemaControl('放映',false,'重点放映');$('show-status').hidden=true;}
}
function startLoop(){
 document.body.classList.add('is-playing');
 if(rafId!==null)return;
 lastFrameAt=0;fromMinute=minute;playHead=minute;beatElapsed=0;beatDuration=140;
 rafId=requestAnimationFrame(frameLoop);
}
function setTime(n){
 const jump=Math.abs(n-minute)>3||n<minute;
 stop();clearCues();live=false;
 if(jump)pendingSnap=true;
 minute=n;playHead=n;fromMinute=n;render();
}

function syncTimeOptionButtons(open){
 for(const id of ['time-options-toggle','time-options-desktop']){
  const b=$(id);if(!b)continue;
  b.setAttribute('aria-expanded',String(open));
  b.setAttribute('aria-pressed',String(open));
  b.setAttribute('aria-label',open?'收起日期与时间选项':'展开日期与时间选项');
 }
}

function closeTopPopovers(except=''){
 if(except!=='search-controls')panelOpen('search-controls','search-toggle',false);
 if(except!=='extra-tools')panelOpen('extra-tools','tools-toggle',false);
 if(except!=='about-panel')panelOpen('about-panel','about-toggle',false);
}

function setUiMode(nextMode){
 uiMode=nextMode;
 document.body.classList.toggle('cinema',nextMode==='cinema');
 document.body.classList.toggle('zen',nextMode==='zen');
 $('zen-toggle').setAttribute('aria-pressed',String(nextMode==='zen'));
 $('zen-exit').hidden=nextMode!=='zen';
 if(nextMode==='zen'){
  closeTopPopovers();
  panelOpen('station-details','show-detail',false);
  $('time-options').hidden=true;syncTimeOptionButtons(false);
 }
 if(autoFit)fitAll();
 updateModeStatus();
}

function exitShow(){
 stop();clearCues();
 if(uiMode==='cinema'){date=selectedDate();minute%=1440;playHead=minute;fromMinute=minute;}
 showPlan=null;
 setUiMode('normal');
 setCinemaControl('放映',false,'重点放映');$('restart-show').hidden=true;$('show-status').hidden=true;
 applyRange('all',false);
}

function configureShow(){
 filter='all';$('line-select').value='all';
 const start=showPlan.phases.morning.start,end=showPlan.phases.evening.end;
 live=false;playing=true;fastForward=false;skippingPlateau=false;pendingSnap=true;
 document.body.classList.remove('playback-paused');
 minute=start;playHead=start;fromMinute=start;beatElapsed=0;beatDuration=140;rangeMode='all';
 $('slider').min=start;$('slider').max=end;
 $('ticks').innerHTML=[start,showPlan.phases.morning.allOpen,showPlan.phases.evening.firstClose,end].map(m=>`<span>${m>=1440?'次日 ':''}${timeLabel(m)}</span>`).join('');
 setCinemaControl('退出',true,'退出重点放映');
 $('play').disabled=false;setPlayControl(true);
 $('restart-show').hidden=false;$('show-status').hidden=true;
 clearCues();
 closeTopPopovers();
 panelOpen('station-details','show-detail',false);
 $('time-options').hidden=true;syncTimeOptionButtons(false);
 autoFit=true;updateFitButton();
 setUiMode('cinema');
 render();
 startLoop();
}

function beginShow(){
 stop();date=selectedDate();minute%=1440;playHead=minute;live=false;
 $('show-status').hidden=false;$('show-status').textContent='正在整理早晚变化时段…';
 setCinemaControl('取消',false,'取消放映准备');$('play').disabled=true;
 const worker=showWorker=new Worker(new URL('./show-worker.mjs',import.meta.url),{type:'module'});
 render();
 const fail=()=>{if(showWorker!==worker)return;stop();$('show-status').hidden=false;$('show-status').textContent='放映准备失败，请重试；仍可拖动时间轴查看。';render();};
 worker.onerror=fail;
 worker.onmessage=({data})=>{if(showWorker!==worker)return;if(data.error){fail();return;}worker.terminate();showWorker=null;showPlan=data.plan;configureShow();};
 worker.postMessage({cityId:city.id,date});
}

function setPresetTicks(mode,min,max){
 if(mode==='morning'||mode==='evening'){
  const mid=Math.round((min+max)/2);
  $('ticks').innerHTML=[min,mid,max].map(m=>`<span>${m>=1440?'次日 ':''}${timeLabel(m)}</span>`).join('');
 }else if(mode==='night'){
  $('ticks').innerHTML=['21:00','22:00','23:00','次日 00:00','01:00','02:00'].map(t=>`<span>${t}</span>`).join('');
 }else{
  $('ticks').innerHTML=['00:00','06:00','12:00','18:00','23:59'].map(t=>`<span>${t}</span>`).join('');
 }
}

function applyRange(mode,moveClock=true){
 clearCues();
 rangeMode=mode;
 const next=applyRangeMode(date,minute,mode,d=>phases(d));
 if(moveClock){date=next.date;minute=next.minute;playHead=minute;fromMinute=minute;pendingSnap=true;}
 $('slider').min=next.min;$('slider').max=next.max;
 setPresetTicks(mode,next.min,next.max);
 $('range').textContent=mode==='night'?'切回全天':'夜间 21:00–02:00';
 $('range').setAttribute('aria-pressed',String(mode==='night'));
 document.querySelectorAll('[data-range]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.range===mode)));
}

function switchCity(id){
 if(!cities[id]||city.id===id)return;
 if(uiMode==='cinema')exitShow();
 stop();clearCues();
 city=getCity(id);showPlan=null;
 try{localStorage.setItem('metro-city',id);}catch{}
 const url=new URL(location.href);url.searchParams.set('city',id);history.replaceState(null,'',url);
 buildCityMap();
 autoFit=true;updateFitButton();
 if(rangeMode!=='all'){applyRange(rangeMode,true);}else{applyRange('all',false);}
 render();fitAll();
}

$('labels-toggle').onclick=()=>{showLabels=!showLabels;applyLabelsVisibility();};
$('cinema').onclick=()=>{if(uiMode==='cinema'||showWorker){exitShow();render();}else beginShow();};
$('restart-show').onclick=()=>configureShow();
$('slider').oninput=e=>setTime(Math.round(Number(e.target.value)));
$('time-input').onchange=e=>{if(!e.target.value)return;const [h,m]=e.target.value.split(':').map(Number);date=selectedDate();if(uiMode==='cinema')exitShow();applyRange('all',false);setTime(h*60+m);};
function searchStation(){const name=$('station').value.trim();if(city.stations.includes(name))select(name,true,true);else{$('station-message').textContent=name?`未找到“${name}”，请从站名列表中选择。`:'请输入车站名称。';$('station').setAttribute('aria-invalid','true');}}
$('station').onchange=searchStation;$('station').oninput=()=>{if(city.stations.includes($('station').value.trim()))searchStation();};
$('line-select').onchange=e=>setFilter(e.target.value);
$('show-detail').onclick=()=>{showDetails();autoFit=false;updateFitButton();centerOn(...city.positions[selectedStation]);$('close-detail').focus();};
$('date').onchange=()=>{if(!$('date').value){$('date').value=date;return;}const value=$('date').value;if(uiMode==='cinema')exitShow();date=value;live=false;stop();clearCues();if(rangeMode==='morning'||rangeMode==='evening')applyRange(rangeMode,true);render();};

$('now').onclick=()=>{
 if(uiMode==='cinema')exitShow();
 stop();clearCues();pendingSnap=true;
 live=true;date=todayShanghai();minute=shanghaiMinute();playHead=minute;fromMinute=minute;
 applyRange('all',false);render();
};

$('play').onclick=()=>{
 playing=!playing;live=false;
 if(playing&&minute>=Number($('slider').max)){minute=Number($('slider').min);playHead=minute;fromMinute=minute;pendingSnap=true;clearCues();}
 document.body.classList.toggle('is-playing',playing);
 document.body.classList.toggle('playback-paused',!playing);
 setPlayControl(playing);
 render();
 if(playing)startLoop();
};

$('range').onclick=()=>{if(uiMode==='cinema')exitShow();stop();live=false;applyRange(rangeMode==='night'?'all':'night',true);render();};
document.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{
 if(uiMode==='cinema')exitShow();
 stop();live=false;
 applyRange(b.dataset.range,true);
 render();
});
document.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>{if(uiMode==='cinema')exitShow();date=selectedDate();applyRange('all',false);setTime(Number(b.dataset.time));});
document.querySelectorAll('[data-city]').forEach(b=>b.onclick=()=>switchCity(b.dataset.city));

$('zen-toggle').onclick=()=>setUiMode(uiMode==='zen'?'normal':'zen');
$('zen-exit').onclick=()=>setUiMode('normal');
$('freshness-badge').onclick=()=>{closeTopPopovers('about-panel');panelOpen('station-details','show-detail',false);panelOpen('about-panel','about-toggle',$('about-panel').hidden);};

$('copy-prompt').onclick=async()=>{
 const btn=$('copy-prompt');
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(UPDATE_DATA_PROMPT);
  else{const ta=document.createElement('textarea');ta.value=UPDATE_DATA_PROMPT;document.body.append(ta);ta.select();document.execCommand('copy');ta.remove();}
  btn.textContent='已复制';
 }catch{btn.textContent='请手动全选复制';}
 setTimeout(()=>{btn.textContent='复制提示词';},2200);
};

function frameLoop(now){
 if(!playing){
  const sweeping=routeCanvas.render(now);
  if(sweeping){rafId=requestAnimationFrame(frameLoop);return;}
  rafId=null;lastFrameAt=0;return;
 }
 if(!lastFrameAt){lastFrameAt=now;rafId=requestAnimationFrame(frameLoop);return;}
 const dt=Math.min(0.05,Math.max(0,(now-lastFrameAt)/1000));
 lastFrameAt=now;
 const maxMin=Number($('slider').max);
 let renderedThisFrame=false;
 if(uiMode==='cinema'&&showPlan){

  if(minute<maxMin){
   beatElapsed+=dt*1000;
   let stepped=false;
   while(beatElapsed>=beatDuration&&minute<maxMin){
    beatElapsed-=beatDuration;
    const previous=minute,next=nextShowStep(showPlan,minute);
    fromMinute=previous;
    minute=Math.min(maxMin,next.minute);
    fastForward=next.fast;skippingPlateau=next.skippingPlateau;
    beatDuration=next.fast?44:140;

    stepped=true;
   }
   const t=minute>=maxMin?1:Math.min(1,beatElapsed/beatDuration);
   playHead=fromMinute+(minute-fromMinute)*(1-(1-t)*(1-t));
   if(stepped){render(now);renderedThisFrame=true;}else if(playHead!==minute)updateSliderVisual(playHead);
  }
  if(minute>=maxMin){
   minute=maxMin;playHead=maxMin;updateSliderVisual(maxMin);
   stop();document.body.classList.remove('playback-paused');render(now);
   drawCanvasNow(now);return;
  }
 }else{
  playHead=Math.min(maxMin,playHead+dt*6.5);
  const nextMin=Math.min(maxMin,Math.floor(playHead+1e-6));
  if(nextMin!==minute){minute=nextMin;render(now);renderedThisFrame=true;}
  else updateSliderVisual(playHead);
  if(minute>=maxMin){playHead=maxMin;updateSliderVisual(maxMin);stop();document.body.classList.remove('playback-paused');render(now);drawCanvasNow(now);return;}
 }
 if(!renderedThisFrame)routeCanvas.render(now);
 rafId=requestAnimationFrame(frameLoop);
}

setInterval(()=>{
 if(!playing&&live){
  const now=shanghaiMinute(),today=todayShanghai();
  if(now!==minute||today!==date){minute=now;date=today;playHead=now;render();}
 }
},1000);

function panelOpen(panel,button,open){$(panel).hidden=!open;if(button)$(button).setAttribute('aria-expanded',String(open));}
function showDetails(){
 if(innerWidth<=900){$('time-options').hidden=true;syncTimeOptionButtons(false);closeTopPopovers();}
 panelOpen('about-panel','about-toggle',false);
 panelOpen('station-details','show-detail',true);
 renderDetail();
}
$('search-toggle').onclick=()=>{const open=$('search-controls').hidden;closeTopPopovers('search-controls');panelOpen('search-controls','search-toggle',open);if(open)$('station').focus();};
$('tools-toggle').onclick=()=>{const open=$('extra-tools').hidden;closeTopPopovers('extra-tools');panelOpen('extra-tools','tools-toggle',open);};
$('close-detail').onclick=()=>{panelOpen('station-details','show-detail',false);$('search-toggle').focus();};
$('about-toggle').onclick=()=>{const open=$('about-panel').hidden;closeTopPopovers('about-panel');panelOpen('station-details','show-detail',false);panelOpen('about-panel','about-toggle',open);};
$('close-about').onclick=()=>{panelOpen('about-panel','about-toggle',false);$('tools-toggle').focus();};
function toggleTimeOptions(){
 const open=$('time-options').hidden;
 $('time-options').hidden=!open;
 syncTimeOptionButtons(open);
 if(open&&innerWidth<=900){panelOpen('station-details','show-detail',false);closeTopPopovers();}
}
$('time-options-toggle').onclick=toggleTimeOptions;
$('time-options-desktop').onclick=toggleTimeOptions;

document.addEventListener('keydown',e=>{
 const inField=document.activeElement&&(document.activeElement.tagName==='INPUT'||document.activeElement.tagName==='SELECT');
 if(e.key==='Escape'){
  if(uiMode==='zen')setUiMode('normal');
  else if(!$('station-details').hidden)$('close-detail').click();
  else if(!$('about-panel').hidden)$('close-about').click();
  else if(!$('search-controls').hidden)panelOpen('search-controls','search-toggle',false);
  else if(!$('extra-tools').hidden)panelOpen('extra-tools','tools-toggle',false);
  else if(!$('time-options').hidden)toggleTimeOptions();
 }else if(!inField&&(e.key==='z'||e.key==='Z')){
  setUiMode(uiMode==='zen'?'normal':'zen');
 }else if(!inField&&(e.key==='+'||e.key==='=')){
  e.preventDefault();dismissGestureHint();zoomAt(Math.min(1.6,zoom+.15));
 }else if(!inField&&e.key==='-'){
  e.preventDefault();dismissGestureHint();zoomAt(Math.max(.12,zoom-.15));
 }else if(!inField&&e.key==='0'){
  e.preventDefault();autoFit=true;updateFitButton();fitAll();
 }
});

/* Click outside popovers closes lightweight menus */
document.addEventListener('pointerdown',e=>{
 const t=e.target;
 if(!$('extra-tools').hidden&&!t.closest('#extra-tools,#tools-toggle'))panelOpen('extra-tools','tools-toggle',false);
 if(!$('search-controls').hidden&&!t.closest('#search-controls,#search-toggle'))panelOpen('search-controls','search-toggle',false);
});

function scale(){$('map').style.width=`${city.mapSize.width*zoom}px`;$('map').style.height=`${city.mapSize.height*zoom}px`;routeCanvas.setZoom(zoom);routeCanvas.syncPadding();updateFitButton();drawCanvasNow();}
function visibleCenter(){
 const s=$('map-scroll');
 if(uiMode==='zen')return {x:s.clientWidth/2,y:s.clientHeight/2};
 const top=innerWidth>900?48:52;
 const bottom=document.querySelector('.dock-capsule').getBoundingClientRect().top||s.clientHeight;
 return {x:s.clientWidth/2,y:(top+bottom)/2};
}
function centerOn(x,y){const s=$('map-scroll'),c=visibleCenter();s.scrollTo({left:x*zoom+s.clientWidth/2-c.x,top:y*zoom+s.clientHeight/2-c.y});scheduleCanvasDraw();}
function zoomAtPoint(value,clientX,clientY){
 const next=Math.max(.12,Math.min(1.8,value));
 if(Math.abs(next-zoom)<1e-4)return;
 const s=$('map-scroll'),rect=s.getBoundingClientRect();
 const vx=clientX-rect.left,vy=clientY-rect.top;
 const mapX=(s.scrollLeft+vx-s.clientWidth/2)/zoom;
 const mapY=(s.scrollTop+vy-s.clientHeight/2)/zoom;
 autoFit=false;zoom=next;scale();
 s.scrollTo({left:mapX*zoom+s.clientWidth/2-vx,top:mapY*zoom+s.clientHeight/2-vy});
 drawCanvasNow();
}
function zoomAt(value){
 const c=visibleCenter(),rect=scroller.getBoundingClientRect();
 zoomAtPoint(value,rect.left+c.x,rect.top+c.y);
}
function updateFitButton(){
 const btn=$('fit');
 btn.setAttribute('aria-pressed',String(autoFit));
 btn.textContent=autoFit?'全图':`${Math.round(zoom*100)}%`;
 btn.title=autoFit?'当前为全图自适应 (快捷键 0)':'点击恢复全图自适应 (快捷键 0)';
}

function fitAll(){
 const s=$('map-scroll');
 const padX=uiMode==='zen'?24:innerWidth>900?64:20;
 const topOcc=uiMode==='zen'?16:uiMode==='cinema'?16:innerWidth>900?58:58;
 const botOcc=uiMode==='zen'?16:innerWidth>900?84:108;
 const availW=Math.max(120,s.clientWidth-padX);
 const availH=Math.max(120,s.clientHeight-topOcc-botOcc);
 zoom=Math.min(availW/city.mapSize.width,availH/city.mapSize.height);
 scale();
 centerOn(city.mapSize.width/2,city.mapSize.height/2);
}

$('plus').onclick=()=>{dismissGestureHint();zoomAt(Math.min(1.8,zoom*1.25));};
$('minus').onclick=()=>{dismissGestureHint();zoomAt(Math.max(.12,zoom/1.25));};
$('fit').onclick=()=>{dismissGestureHint();autoFit=true;fitAll();};
$('readable').onclick=()=>{
 panelOpen('extra-tools','tools-toggle',false);dismissGestureHint();
 if(!showLabels){showLabels=true;applyLabelsVisibility();}
 autoFit=false;zoom=1;scale();centerOn(...city.positions[selectedStation]);
};
$('city').onclick=()=>{
 panelOpen('extra-tools','tools-toggle',false);dismissGestureHint();
 autoFit=false;
 const s=$('map-scroll'),b=city.cityBounds;
 zoom=Math.max(.5,Math.min(.95,(s.clientWidth-(innerWidth>900?120:40))/(b.right-b.left),(s.clientHeight-180)/(b.bottom-b.top)));
 scale();centerOn((b.left+b.right)/2,(b.top+b.bottom)/2);
};

/* Desktop pinch-to-zoom (macOS trackpad / Ctrl+wheel) + Double-click zoom */
scroller.addEventListener('wheel',e=>{
 if(!(e.ctrlKey||e.metaKey))return;
 e.preventDefault();dismissGestureHint();
 const factor=Math.exp(-e.deltaY*0.006);
 zoomAtPoint(zoom*factor,e.clientX,e.clientY);
},{passive:false});

scroller.addEventListener('dblclick',e=>{
 if(e.target.closest('.stop'))return;
 dismissGestureHint();
 if(zoom>=1.2){autoFit=true;fitAll();}
 else zoomAtPoint(Math.min(1.6,zoom*1.6),e.clientX,e.clientY);
});

/* Mobile two-finger pinch-to-zoom */
let pinch=null;
scroller.addEventListener('touchstart',e=>{
 if(e.touches.length===2){
  dismissGestureHint();
  const [a,b]=e.touches;
  pinch={dist:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,startZoom:zoom};
 }else{pinch=null;}
},{passive:true});
scroller.addEventListener('touchmove',e=>{
 if(e.touches.length===2&&pinch){
  e.preventDefault();
  const [a,b]=e.touches;
  const dist=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1;
  const mx=(a.clientX+b.clientX)/2,my=(a.clientY+b.clientY)/2;
  zoomAtPoint(pinch.startZoom*(dist/pinch.dist),mx,my);
 }
},{passive:false});
scroller.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=null;},{passive:true});

window.addEventListener('resize',()=>{routeCanvas.resize();if(autoFit)fitAll();else drawCanvasNow();});
new MutationObserver(()=>{routeCanvas.syncTheme();drawCanvasNow();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
scroller.addEventListener('scroll',scheduleCanvasDraw,{passive:true});

applyLabelsVisibility();
routeCanvas.resize();
buildCityMap();
applyRange('all',false);
render();
fitAll();
maybeShowGestureHint();

let drag=null;
scroller.onpointerdown=e=>{if(e.pointerType==='mouse'){drag={x:e.clientX,y:e.clientY,left:scroller.scrollLeft,top:scroller.scrollTop,moved:false};}};
scroller.onpointermove=e=>{if(!drag||!e.buttons)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5){drag.moved=true;dismissGestureHint();}if(drag.moved){autoFit=false;updateFitButton();scroller.scrollLeft=drag.left-dx;scroller.scrollTop=drag.top-dy;drawCanvasNow();e.preventDefault();}};
scroller.addEventListener('click',e=>{if(drag?.moved){e.preventDefault();e.stopPropagation();}drag=null;},true);
window.addEventListener('pointerup',()=>setTimeout(()=>drag=null,0));
