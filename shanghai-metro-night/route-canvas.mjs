import {offsetRoute,routeMidpoint} from './layout.mjs';

const OPEN_MS=520;
const CLOSE_MS=560;
const FAST_MS=180;

function easeInOutQuad(t){return t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}

function buildPolyline(points){
 const cum=new Float32Array(points.length);
 let total=0;
 for(let i=1;i<points.length;i++){
  total+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  cum[i]=total;
 }
 const path=new Path2D();
 path.moveTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)path.lineTo(points[i][0],points[i][1]);
 return {points,cum,total:total||1,path,mid:routeMidpoint(points)};
}

function pointAt(poly,dist){
 const d=Math.max(0,Math.min(poly.total,dist));
 const {points,cum}=poly;
 for(let i=1;i<points.length;i++){
  if(d<=cum[i]){
   const seg=cum[i]-cum[i-1]||1;
   const t=(d-cum[i-1])/seg;
   return [points[i-1][0]+(points[i][0]-points[i-1][0])*t,points[i-1][1]+(points[i][1]-points[i-1][1])*t];
  }
 }
 return points[points.length-1];
}

function strokeSubPath(ctx,poly,startDist,endDist){
 const s=Math.max(0,startDist),e=Math.min(poly.total,endDist);
 if(e-s<=0.4)return;
 const {points,cum}=poly;
 const p0=pointAt(poly,s);
 ctx.beginPath();
 ctx.moveTo(p0[0],p0[1]);
 for(let i=1;i<points.length;i++){
  if(cum[i]>s&&cum[i]<e)ctx.lineTo(points[i][0],points[i][1]);
 }
 const p1=pointAt(poly,e);
 ctx.lineTo(p1[0],p1[1]);
 ctx.stroke();
}

function drawChevron(ctx,mid,color,alpha,width){
 const {x,y,ux,uy}=mid;
 ctx.strokeStyle=color;
 ctx.globalAlpha=alpha;
 ctx.lineWidth=width;
 ctx.beginPath();
 ctx.moveTo(x-ux*4-uy*2.5,y-uy*4+ux*2.5);
 ctx.lineTo(x+ux*2,y+uy*2);
 ctx.lineTo(x-ux*4+uy*2.5,y-uy*4-ux*2.5);
 ctx.stroke();
}

export function createRouteRenderer(canvas,scroller,stage){
 const ctx=canvas.getContext('2d');
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let city=null,edges=[],riverPath=null,filter='all',zoom=0.7;
 let stateArr=null,extraArr=null,sweepStart=null,sweepDur=null;
 let cw=0,ch=0,dpr=1,padX=0,padY=0;
 let pal=readPalette();

 function readPalette(){
  const cs=getComputedStyle(document.documentElement);
  const dark=document.documentElement.dataset.theme==='dark';
  return {
   dark,
   closed:cs.getPropertyValue('--closed').trim()||(dark?'#4e4d44':'#bdbab0'),
   river:cs.getPropertyValue('--river').trim()||(dark?'#1b3544':'#d6e7e7'),
   headFlash:dark?'#fffdf5':'#ffffff',
   tailDot:dark?'#f2c89b':'#a36e3b',
   unknown:'#bd97ce',
  };
 }

 function syncTheme(){pal=readPalette();}
 const themeObs=new MutationObserver(syncTheme);
 themeObs.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

 function syncPadding(){
  const st=getComputedStyle(stage);
  padX=parseFloat(st.paddingLeft)||0;
  padY=parseFloat(st.paddingTop)||0;
 }

 function resize(){
  const rect=canvas.getBoundingClientRect();
  if(rect.width<1||rect.height<1)return;
  dpr=Math.min(2,window.devicePixelRatio||1);
  cw=rect.width;ch=rect.height;
  canvas.width=Math.round(cw*dpr);
  canvas.height=Math.round(ch*dpr);
  syncPadding();
 }

 function setCity(nextCity){
  city=nextCity;
  riverPath=city.landmarks.type==='shanghai'?new Path2D(city.landmarks.riverPath):null;
  edges=city.edges.map(edge=>{
   const line=city.lines.find(l=>l.id===edge.line);
   const pts=offsetRoute(city.paths[`${edge.line}|${edge.from}|${edge.to}`]);
   return {edge,color:line.color,poly:buildPolyline(pts)};
  });
  const n=edges.length;
  stateArr=new Uint8Array(n);
  extraArr=new Uint8Array(n);
  sweepStart=new Float64Array(n).fill(-1e9);
  sweepDur=new Float32Array(n).fill(OPEN_MS);
  syncTheme();
 }

 function setFilter(nextFilter){filter=nextFilter;}
 function setZoom(nextZoom){zoom=nextZoom;}

 function syncStates(states,now,snap=false,fastMode=false){
  const instant=snap||reducedMotion.matches;
  const openDur=fastMode?FAST_MS:OPEN_MS;
  const closeDur=fastMode?FAST_MS:CLOSE_MS;
  for(let i=0;i<edges.length;i++){
   const code=states[i];
   const extra=states[edges.length+i];
   const prev=stateArr[i];
   if(code!==prev){
    stateArr[i]=code;
    if(instant){
     sweepStart[i]=-1e9;
     extraArr[i]=extra;
    }else if(code===1||prev===1){
     sweepStart[i]=now;
     sweepDur[i]=code===1?openDur:closeDur;
     if(code===1)extraArr[i]=extra;
    }else{
     sweepStart[i]=-1e9;
     extraArr[i]=extra;
    }
   }else{
    if(instant)sweepStart[i]=-1e9;
    if(code!==0)extraArr[i]=extra;
   }
  }
 }

 function render(now){
  if(!city||cw<1||ch<1)return false;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(dpr,0,0,dpr,0,0);

  const ox=padX-scroller.scrollLeft;
  const oy=padY-scroller.scrollTop;
  ctx.save();
  ctx.translate(ox,oy);
  ctx.scale(zoom,zoom);
  ctx.lineCap='round';
  ctx.lineJoin='round';

  if(riverPath){
   ctx.strokeStyle=pal.river;
   ctx.lineWidth=35;
   ctx.stroke(riverPath);
  }else if(city.landmarks.type==='beijing'){
   const [tx,ty]=city.landmarks.tam;
   ctx.fillStyle=pal.river;
   ctx.globalAlpha=0.55;
   ctx.beginPath();
   ctx.roundRect(tx-48,ty-16,96,30,6);
   ctx.fill();
   ctx.globalAlpha=1;
  }

  ctx.setLineDash([]);
  ctx.strokeStyle=pal.closed;
  ctx.globalAlpha=0.65;
  ctx.lineWidth=1.4;
  for(let i=0;i<edges.length;i++){
   if(filter!=='all'&&edges[i].edge.line!==filter)continue;
   ctx.stroke(edges[i].poly.path);
  }

  let animating=false;
  const haloAlpha=pal.dark?0.28:0.16;
  const headList=[];

  for(let i=0;i<edges.length;i++){
   const e=edges[i];
   if(filter!=='all'&&e.edge.line!==filter)continue;
   const code=stateArr[i];
   const extra=extraArr[i];
   const elapsed=now-sweepStart[i];
   const dur=sweepDur[i];
   const sweeping=elapsed>=0&&elapsed<dur;
   const dashed=extra===1||code===2;

   if(code===2){
    ctx.setLineDash([5,5]);
    ctx.strokeStyle=pal.unknown;
    ctx.globalAlpha=0.85;
    ctx.lineWidth=2.6;
    ctx.stroke(e.poly.path);
    ctx.setLineDash([]);
    continue;
   }

   if(code===1){
    if(!sweeping){
     if(!dashed){
      ctx.setLineDash([]);
      ctx.strokeStyle=e.color;
      ctx.globalAlpha=haloAlpha;
      ctx.lineWidth=10.5;
      ctx.stroke(e.poly.path);
     }
     ctx.setLineDash(dashed?[5,5]:[]);
     ctx.strokeStyle=e.color;
     ctx.globalAlpha=1;
     ctx.lineWidth=4.5;
     ctx.stroke(e.poly.path);
     ctx.setLineDash([]);
     drawChevron(ctx,e.poly.mid,e.color,0.9,1.5);
    }else{
     animating=true;
     const p=easeInOutQuad(elapsed/dur);
     const head=p*e.poly.total;
     ctx.setLineDash([]);
     ctx.strokeStyle=e.color;
     ctx.globalAlpha=haloAlpha+0.08;
     ctx.lineWidth=12;
     strokeSubPath(ctx,e.poly,0,head);
     ctx.setLineDash(dashed?[5,5]:[]);
     ctx.globalAlpha=1;
     ctx.lineWidth=4.6;
     strokeSubPath(ctx,e.poly,0,head);
     ctx.setLineDash([]);
     const [hx,hy]=pointAt(e.poly,head);
     headList.push({x:hx,y:hy,color:e.color,open:true,alpha:1});
    }
   }else if(sweeping){
    animating=true;
    const p=easeInOutQuad(elapsed/dur);
    const tail=p*e.poly.total;
    ctx.setLineDash([]);
    ctx.strokeStyle=e.color;
    ctx.globalAlpha=(1-p)*haloAlpha*1.1;
    ctx.lineWidth=10;
    strokeSubPath(ctx,e.poly,tail,e.poly.total);
    ctx.setLineDash(dashed?[5,5]:[]);
    ctx.globalAlpha=1-p*0.65;
    ctx.lineWidth=4.4-2.2*p;
    strokeSubPath(ctx,e.poly,tail,e.poly.total);
    ctx.setLineDash([]);
    const [tx,ty]=pointAt(e.poly,tail);
    headList.push({x:tx,y:ty,color:pal.tailDot,open:false,alpha:(1-p)*0.9});
   }else{
    drawChevron(ctx,e.poly.mid,pal.closed,0.35,1.2);
   }
  }

  for(let i=0;i<headList.length;i++){
   const h=headList[i];
   if(h.open){
    ctx.beginPath();
    ctx.arc(h.x,h.y,8.5,0,Math.PI*2);
    ctx.fillStyle=h.color;
    ctx.globalAlpha=0.42;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(h.x,h.y,3.5,0,Math.PI*2);
    ctx.fillStyle=pal.headFlash;
    ctx.globalAlpha=0.95;
    ctx.fill();
   }else{
    ctx.beginPath();
    ctx.arc(h.x,h.y,3.8,0,Math.PI*2);
    ctx.fillStyle=h.color;
    ctx.globalAlpha=h.alpha;
    ctx.fill();
   }
  }

  ctx.globalAlpha=1;
  ctx.restore();
  return animating;
 }

 function destroy(){themeObs.disconnect();}
 return {setCity,setFilter,setZoom,syncStates,syncTheme,syncPadding,resize,render,destroy};
}
