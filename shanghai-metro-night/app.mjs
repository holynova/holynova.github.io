import {cities,cityOrder,getCity} from './cities.mjs';
import {timeLabel,shanghaiMinute} from './network.mjs';
import {todayShanghai,serviceTime} from './schedule.mjs';
import {offsetRoute,routeMidpoint} from './layout.mjs';
import {computeTransitionPhases,nextShowStep,crossedCues} from './show-plan.mjs';
import {effectiveDate,applyRangeMode} from './timeline.mjs';
import {UPDATE_DATA_PROMPT} from './update-prompt.mjs';

const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
const savedCity=(()=>{try{const p=new URLSearchParams(location.search).get('city')||localStorage.getItem('metro-city');return cities[p]?p:'shanghai';}catch{return 'shanghai';}})();
let city=getCity(savedCity);
let minute=shanghaiMinute(),date=todayShanghai(),live=true,playing=false,zoom=.7,autoFit=true;
let uiMode='normal',rangeMode='all',filter='all',selectedStation=city.defaultStation;
let showPlan=null,showWorker=null,fastForward=false,skippingPlateau=false,cueQueue=[],lastCueAt=0,cueLane=0;
let drawn=[],nodes=new Map(),phaseCache={key:'',value:null},lastNetKey='';
let rafId=null,lastFrameAt=0,playHead=minute,fromMinute=minute,beatElapsed=0,beatDuration=140;

function el(tag,attrs,parent=$('map')){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;}
function phases(forDate=date){
 if(showPlan&&forDate===date)return showPlan.phases;
 const key=`${city.id}|${forDate}`;
 if(phaseCache.key!==key){phaseCache={key,value:computeTransitionPhases(forDate,city.edges,city.edgeInfo)};}
 return phaseCache.value;
}

function renderFreshnessInfo(){
 const today=todayShanghai();
 $('freshness-badge').textContent=`采集 ${city.retrieved}`;
 $('city-freshness-list').innerHTML=cityOrder.map(id=>{
  const c=cities[id];
  const days=Math.max(0,Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(c.retrieved+'T12:00:00Z'))/86400000));
  return `<li><strong>${c.name}</strong>：采集于 ${c.retrieved}（距当前 ${days} 天，版本 ${c.version}，${c.lines.length} 条线）</li>`;
 }).join('');
 $('update-prompt-preview').textContent=UPDATE_DATA_PROMPT;
}

function buildCityMap(){
 const svg=$('map');svg.replaceChildren();nodes=new Map();lastNetKey='';
 svg.setAttribute('viewBox',`0 0 ${city.mapSize.width} ${city.mapSize.height}`);
 svg.setAttribute('aria-label',`${city.title} ${city.lines.length} 条线路双向服务示意图`);
 document.title=`末班之后｜${city.title}时间地图`;
 $('map-attribution').textContent=`${city.title}官方示意图 · 采集 ${city.retrieved}`;

 const geography=el('g',{'aria-hidden':'true'},svg);
 if(city.landmarks.type==='shanghai'){
  el('path',{d:city.landmarks.riverPath,stroke:'var(--river)','stroke-width':35,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'},geography);
  const riverLabel=el('text',{x:city.landmarks.riverLabelAt[0]+20,y:city.landmarks.riverLabelAt[1]+70,class:'river-label'},geography);riverLabel.textContent='黄浦江';
 }else if(city.landmarks.type==='beijing'){
  const [tx,ty]=city.landmarks.tam;
  el('rect',{x:tx-48,y:ty-16,width:96,height:30,rx:6,class:'landmark-box'},geography);
  const tam=el('text',{x:tx,y:ty+5,'text-anchor':'middle',class:'landmark-label'},geography);tam.textContent='天安门';
  const [cx,cy]=city.landmarks.capAirport;
  const ca=el('text',{x:cx,y:cy,'text-anchor':'middle',class:'landmark-label'},geography);ca.textContent='✈ 首都机场';
  const [dx,dy]=city.landmarks.dxAirport;
  const da=el('text',{x:dx,y:dy,'text-anchor':'middle',class:'landmark-label'},geography);da.textContent='✈ 大兴机场';
 }
 const north=el('text',{x:city.mapSize.width-120,y:130,class:'map-orientation'},geography);north.textContent='↑ 北';

 const lineLayer=el('g',{},svg),nodeLayer=el('g',{},svg);
 drawn=city.edges.map(edge=>{
  const line=city.lines.find(l=>l.id===edge.line);
  const points=offsetRoute(city.paths[`${edge.line}|${edge.from}|${edge.to}`]);
  const g=el('g',{'data-line':edge.line,'data-from':edge.from,'data-to':edge.to},lineLayer);
  g.style.color=line.color;
  const d=points.map((p,i)=>(i?'L':'M')+p.join(',')).join('');
  const halo=el('path',{d,fill:'none',stroke:line.color,'stroke-width':10,'stroke-linecap':'round','stroke-linejoin':'round',class:'route-halo'},g);
  const path=el('path',{d,fill:'none',stroke:line.color,'stroke-width':2.7,'stroke-linecap':'round','stroke-linejoin':'round',class:'route-stroke'},g);
  const {x:mx,y:my,ux,uy}=routeMidpoint(points);
  const arrow=el('path',{d:`M${mx-ux*4-uy*2.5},${my-uy*4+ux*2.5}L${mx+ux*2},${my+uy*2}L${mx-ux*4+uy*2.5},${my-uy*4-ux*2.5}`,fill:'none',stroke:line.color,'stroke-width':1.5},g);
  return {edge,line,g,path,arrow,halo,vis:null,state:null,extra:null,color:null};
 });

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
 $('selected-time').textContent=(minute>=1440?'次日 ':'')+t;
 $('mode').textContent=live?`${city.name}当前时间`:showWorker?'准备放映…':cinema?(minute>=endMin?'放映结束':!playing?'放映已暂停':skippingPlateau?'快进跳过白天平稳时段':fastForward?'平稳时段 · 快进':'重点放映：开线与收车'):playing?'匀速播放':rangeMode==='morning'?'早间开线变化段':rangeMode==='evening'?'夜间收车变化段':rangeMode==='night'?'夜间放大时段':'所选时间';
 $('zen-clock').textContent=(playing||cinema)?`${minute>=1440?'次日 ':''}${t}`:'';
 $('now').setAttribute('aria-pressed',String(live));
 $('now').querySelector('.btn-label').textContent=innerWidth<=900?(live?'实时':'回现在'):(live?'实时中':'回到现在');
}

function render(){
 const t=timeLabel(minute),eff=selectedDate();
 updateModeStatus();
 updateSliderVisual();
 $('slider').setAttribute('aria-valuetext',t);
 $('time-input').value=t;$('date').value=date;$('viewing-date').textContent=eff;
 $('date-label').textContent=uiMode==='cinema'?'放映起始日期':(rangeMode==='night'||rangeMode==='evening')?'夜间起始日期':'查看日期';
 $('calendar-note').textContent=city.calendarNote(eff);

 const netKey=`${city.id}|${eff}|${minute%1440}|${filter}`;
 if(lastNetKey!==netKey){
  lastNetKey=netKey;
  let open=0,total=0;const available=new Set();
  for(const e of drawn){
   const vis=filter==='all'||filter===e.edge.line;
   if(e.vis!==vis){e.vis=vis;e.g.style.display=vis?'':'none';}
   if(!vis)continue;
   const s=info(e.edge),color=s.state==='open'?e.line.color:s.state==='unknown'?'#bd97ce':'var(--closed)';
   total++;
   if(s.state==='open'){open++;available.add(e.edge.from);}
   const stateChanged=e.state!==s.state;
   if(stateChanged){
    e.state=s.state;e.g.dataset.state=s.state;
   }
   if(e.extra!==s.extraOnly||stateChanged){
    const dash=s.extraOnly||s.state==='unknown'?'5 5':'none';
    if(e.extra!==s.extraOnly){e.extra=s.extraOnly;e.g.dataset.extra=String(s.extraOnly);}
    e.path.setAttribute('stroke-dasharray',dash);
   }
   if(e.color!==color){
    e.color=color;e.path.setAttribute('stroke',color);e.arrow.setAttribute('stroke',color);
   }
  }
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
 }
 renderDetail();
}

function setCinemaControl(text,pressed,ariaLabel){
 const b=$('cinema');
 b.querySelector('.btn-label').textContent=text;
 b.setAttribute('aria-pressed',String(pressed));
 b.setAttribute('aria-label',ariaLabel);
}

function clearCues(){cueQueue=[];$('danmaku').replaceChildren();}
function enqueueCues(list){
 for(const c of list){
  const pill=cueQueue.find(p=>p.minute===c.minute&&p.kind===c.kind&&p.lines.length<4);
  if(pill)pill.lines.push(c.line);
  else cueQueue.push({minute:c.minute,kind:c.kind,line:c.line,lines:[c.line],text:c.text});
 }
 if(cueQueue.length>16)cueQueue.splice(0,cueQueue.length-16);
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
function setTime(n){stop();clearCues();live=false;minute=n;playHead=n;fromMinute=n;render();}

function setUiMode(nextMode){
 uiMode=nextMode;
 document.body.classList.toggle('cinema',nextMode==='cinema');
 document.body.classList.toggle('zen',nextMode==='zen');
 $('zen-toggle').setAttribute('aria-pressed',String(nextMode==='zen'));
 $('zen-exit').hidden=nextMode!=='zen';
 if(nextMode==='zen'){
  panelOpen('station-details','show-detail',false);
  panelOpen('about-panel','about-toggle',false);
  panelOpen('extra-tools','tools-toggle',false);
  panelOpen('search-controls','search-toggle',false);
 }
 if(autoFit)fitAll();
 updateModeStatus();
 positionPanels();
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
 live=false;playing=true;fastForward=false;skippingPlateau=false;
 document.body.classList.remove('playback-paused');
 minute=start;playHead=start;fromMinute=start;beatElapsed=0;beatDuration=140;rangeMode='all';
 $('slider').min=start;$('slider').max=end;
 $('ticks').innerHTML=[start,showPlan.phases.morning.allOpen,showPlan.phases.evening.firstClose,end].map(m=>`<span>${m>=1440?'次日 ':''}${timeLabel(m)}</span>`).join('');
 setCinemaControl('退出',true,'退出重点放映');
 $('play').disabled=false;setPlayControl(true);
 $('restart-show').hidden=false;$('show-status').hidden=true;
 clearCues();
 panelOpen('station-details','show-detail',false);panelOpen('about-panel','about-toggle',false);panelOpen('time-options','time-options-toggle',false);
 $('time-options-toggle').setAttribute('aria-pressed','false');
 $('time-options-toggle').setAttribute('aria-label','展开日期与时间选项');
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

function emitNextCue(){
 if(!cueQueue.length)return;
 const pill=cueQueue.shift();
 const line=city.lines.find(l=>l.id===pill.line),node=document.createElement('div');
 node.className='danmaku-item';node.style.setProperty('--cue-color',line.color);node.style.top=`${4+(cueLane++%4)*5.2}%`;
 const names=pill.lines.map(id=>city.lineLabel(city.lines.find(l=>l.id===id))).join('、');
 node.textContent=`${pill.minute>=1440?'次日 ':''}${timeLabel(pill.minute)}  ${names} · ${pill.text}`;
 $('danmaku').append(node);$('show-announcement').textContent=node.textContent;
 node.addEventListener('animationend',()=>node.remove(),{once:true});
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(()=>node.remove(),5500);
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
 rangeMode=mode;
 const next=applyRangeMode(date,minute,mode,d=>phases(d));
 if(moveClock){date=next.date;minute=next.minute;playHead=minute;fromMinute=minute;}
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
 render();fitAll();positionPanels();
}

$('cinema').onclick=()=>{if(uiMode==='cinema'||showWorker){exitShow();render();}else beginShow();};
$('restart-show').onclick=()=>configureShow();
$('slider').oninput=e=>setTime(Math.round(Number(e.target.value)));
$('time-input').onchange=e=>{if(!e.target.value)return;const [h,m]=e.target.value.split(':').map(Number);date=selectedDate();if(uiMode==='cinema')exitShow();applyRange('all',false);setTime(h*60+m);};
function searchStation(){const name=$('station').value.trim();if(city.stations.includes(name))select(name,true,true);else{$('station-message').textContent=name?`未找到“${name}”，请从站名列表中选择。`:'请输入车站名称。';$('station').setAttribute('aria-invalid','true');}}
$('station').onchange=searchStation;$('station').oninput=()=>{if(city.stations.includes($('station').value.trim()))searchStation();};
$('line-select').onchange=e=>setFilter(e.target.value);
$('show-detail').onclick=()=>{showDetails();autoFit=false;updateFitButton();centerOn(...city.positions[selectedStation]);$('close-detail').focus();};
$('date').onchange=()=>{if(!$('date').value){$('date').value=date;return;}const value=$('date').value;if(uiMode==='cinema')exitShow();date=value;live=false;stop();if(rangeMode==='morning'||rangeMode==='evening')applyRange(rangeMode,true);render();};

$('now').onclick=()=>{
 if(uiMode==='cinema')exitShow();
 stop();clearCues();
 live=true;date=todayShanghai();minute=shanghaiMinute();playHead=minute;fromMinute=minute;
 applyRange('all',false);render();
};

$('play').onclick=()=>{
 playing=!playing;live=false;
 if(playing&&minute>=Number($('slider').max)){minute=Number($('slider').min);playHead=minute;fromMinute=minute;clearCues();}
 document.body.classList.toggle('is-playing',playing);
 document.body.classList.toggle('playback-paused',!playing);
 setPlayControl(playing);
 render();
 if(playing)startLoop();else if(rafId!==null){cancelAnimationFrame(rafId);rafId=null;lastFrameAt=0;}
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
$('freshness-badge').onclick=()=>{$('about-toggle').click();};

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
 if(!playing){rafId=null;return;}
 if(!lastFrameAt){lastFrameAt=now;rafId=requestAnimationFrame(frameLoop);return;}
 const dt=Math.min(0.05,Math.max(0,(now-lastFrameAt)/1000));
 lastFrameAt=now;
 const maxMin=Number($('slider').max);
 if(uiMode==='cinema'&&showPlan){
  if(cueQueue.length&&now-lastCueAt>=360){emitNextCue();lastCueAt=now;}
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
    enqueueCues(crossedCues(showPlan,previous,minute));
    stepped=true;
   }
   const t=minute>=maxMin?1:Math.min(1,beatElapsed/beatDuration);
   playHead=fromMinute+(minute-fromMinute)*(1-(1-t)*(1-t));
   if(stepped)render();else if(playHead!==minute)updateSliderVisual(playHead);
  }
  if(minute>=maxMin&&!cueQueue.length){
   minute=maxMin;playHead=maxMin;updateSliderVisual(maxMin);
   stop();document.body.classList.remove('playback-paused');render();return;
  }
 }else{
  playHead=Math.min(maxMin,playHead+dt*6.5);
  const nextMin=Math.min(maxMin,Math.floor(playHead+1e-6));
  if(nextMin!==minute){minute=nextMin;render();}
  else updateSliderVisual(playHead);
  if(minute>=maxMin){playHead=maxMin;updateSliderVisual(maxMin);stop();render();return;}
 }
 rafId=requestAnimationFrame(frameLoop);
}

setInterval(()=>{
 if(!playing&&live){
  const now=shanghaiMinute(),today=todayShanghai();
  if(now!==minute||today!==date){minute=now;date=today;playHead=now;render();}
 }
},1000);

function panelOpen(panel,button,open){$(panel).hidden=!open;if(button)$(button).setAttribute('aria-expanded',String(open));}
function showDetails(){if(innerWidth<=900&&!$('time-options').hidden)$('time-options-toggle').click();panelOpen('about-panel','about-toggle',false);panelOpen('station-details','show-detail',true);renderDetail();positionPanels();}
$('search-toggle').onclick=()=>{panelOpen('search-controls','search-toggle',$('search-controls').hidden);positionPanels();};
$('tools-toggle').onclick=()=>panelOpen('extra-tools','tools-toggle',$('extra-tools').hidden);
function positionPanels(){
 const search=document.querySelector('.search-panel').getBoundingClientRect(),timeline=document.querySelector('.timeline').getBoundingClientRect();
 for(const id of ['station-details','about-panel']){
  const panel=$(id);panel.style.top=`${search.bottom+10}px`;
  const bottom=innerWidth<=900?timeline.top-10:innerHeight-18;
  const available=Math.max(110,bottom-search.bottom-10);
  panel.style.maxHeight=`${innerWidth<=900?Math.min(300,available*.65):available}px`;
 }
}
$('close-detail').onclick=()=>{panelOpen('station-details','show-detail',false);$('show-detail').focus();};
$('about-toggle').onclick=()=>{const open=$('about-panel').hidden;panelOpen('station-details','show-detail',false);panelOpen('about-panel','about-toggle',open);positionPanels();};
$('close-about').onclick=()=>{panelOpen('about-panel','about-toggle',false);$('about-toggle').focus();};
$('time-options-toggle').onclick=()=>{const open=$('time-options').hidden;panelOpen('time-options','time-options-toggle',open);$('time-options-toggle').setAttribute('aria-pressed',String(open));$('time-options-toggle').setAttribute('aria-label',open?'收起日期与时间选项':'展开日期与时间选项');if(open&&innerWidth<=900){panelOpen('station-details','show-detail',false);panelOpen('about-panel','about-toggle',false);}positionPanels();};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(uiMode==='zen')setUiMode('normal');
  else if(!$('station-details').hidden)$('close-detail').click();
  else if(!$('about-panel').hidden)$('close-about').click();
  else if(!$('time-options').hidden)$('time-options-toggle').click();
 }else if((e.key==='z'||e.key==='Z')&&document.activeElement.tagName!=='INPUT'&&document.activeElement.tagName!=='SELECT'){
  setUiMode(uiMode==='zen'?'normal':'zen');
 }
});

function scale(){$('map').style.width=`${city.mapSize.width*zoom}px`;$('map').style.height=`${city.mapSize.height*zoom}px`;}
function visibleCenter(){
 const s=$('map-scroll');
 if(uiMode==='zen')return {x:s.clientWidth/2,y:s.clientHeight/2};
 const top=Math.max(document.querySelector('.search-panel').getBoundingClientRect().bottom,$('station-details').hidden?0:$('station-details').getBoundingClientRect().bottom);
 const bottom=document.querySelector('.timeline').getBoundingClientRect().top||s.clientHeight;
 return {x:uiMode==='cinema'?s.clientWidth/2:innerWidth>900?(280+s.clientWidth-68)/2:s.clientWidth/2,y:uiMode==='cinema'?(16+bottom)/2:innerWidth>900?(36+bottom)/2:(top+bottom)/2};
}
function centerOn(x,y){const s=$('map-scroll'),c=visibleCenter();s.scrollTo({left:x*zoom+s.clientWidth/2-c.x,top:y*zoom+s.clientHeight/2-c.y});}
function zoomAt(value){const s=$('map-scroll'),c=visibleCenter(),x=(s.scrollLeft+c.x-s.clientWidth/2)/zoom,y=(s.scrollTop+c.y-s.clientHeight/2)/zoom;autoFit=false;updateFitButton();zoom=value;scale();centerOn(x,y);}
function updateFitButton(){$('fit').setAttribute('aria-pressed',String(autoFit));}

function fitAll(){
 const s=$('map-scroll');
 const padX=uiMode==='zen'?24:uiMode==='cinema'?32:innerWidth>900?360:24;
 const topOcc=uiMode==='zen'?16:uiMode==='cinema'?16:innerWidth>900?40:document.querySelector('.search-panel').getBoundingClientRect().bottom+12;
 const botOcc=uiMode==='zen'?16:(document.querySelector('.timeline').getBoundingClientRect().height||100)+32;
 const availW=Math.max(120,s.clientWidth-padX);
 const availH=Math.max(120,s.clientHeight-topOcc-botOcc);
 zoom=Math.min(availW/city.mapSize.width,availH/city.mapSize.height);
 scale();
 centerOn(city.mapSize.width/2,city.mapSize.height/2);
}

$('plus').onclick=()=>zoomAt(Math.min(1.6,zoom+.15));
$('minus').onclick=()=>zoomAt(Math.max(.12,zoom-.15));
$('fit').onclick=()=>{autoFit=true;updateFitButton();fitAll();};
$('readable').onclick=()=>{autoFit=false;updateFitButton();zoom=1;scale();centerOn(...city.positions[selectedStation]);};
$('city').onclick=()=>{
 autoFit=false;updateFitButton();
 const s=$('map-scroll'),b=city.cityBounds;
 zoom=Math.max(.5,Math.min(.9,(s.clientWidth-(innerWidth>900?380:70))/(b.right-b.left),(s.clientHeight-210)/(b.bottom-b.top)));
 scale();centerOn((b.left+b.right)/2,(b.top+b.bottom)/2);
};

window.addEventListener('resize',()=>{positionPanels();if(autoFit)fitAll();});
buildCityMap();
applyRange('all',false);
render();
fitAll();
positionPanels();

let drag=null;const scroller=$('map-scroll');
scroller.onpointerdown=e=>{if(e.pointerType==='mouse'){drag={x:e.clientX,y:e.clientY,left:scroller.scrollLeft,top:scroller.scrollTop,moved:false};}};
scroller.onpointermove=e=>{if(!drag||!e.buttons)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;if(drag.moved){autoFit=false;updateFitButton();scroller.scrollLeft=drag.left-dx;scroller.scrollTop=drag.top-dy;e.preventDefault();}};
scroller.addEventListener('click',e=>{if(drag?.moved){e.preventDefault();e.stopPropagation();}drag=null;},true);
window.addEventListener('pointerup',()=>setTimeout(()=>drag=null,0));
