import {edgeInfo,dateShift} from './schedule.mjs';
export const SHOW_START=240, SHOW_END=1680;
export function computeTransitionPhases(date,edges,read=edgeInfo){
 let firstOpen=Infinity,allOpen=-Infinity,firstClose=Infinity,allClosed=-Infinity,activeEdges=0;
 for(const edge of edges){
  const info=read(edge,date,720);
  if(info.first==null||info.last==null)continue;
  activeEdges++;
  if(info.first<firstOpen)firstOpen=info.first;
  if(info.first>allOpen)allOpen=info.first;
  if(info.last<firstClose)firstClose=info.last;
  if(info.last>allClosed)allClosed=info.last;
 }
 if(!activeEdges){
  return {maxOpen:0,morning:{start:SHOW_START,end:SHOW_START,firstOpen:SHOW_START,allOpen:SHOW_START},evening:{start:SHOW_END,end:SHOW_END,firstClose:SHOW_END,allClosed:SHOW_END},plateau:{start:SHOW_START,end:SHOW_END}};
 }
 return {
  maxOpen:activeEdges,
  morning:{start:Math.max(SHOW_START,firstOpen-5),end:Math.min(SHOW_END,allOpen+5),firstOpen,allOpen},
  evening:{start:Math.max(SHOW_START,firstClose-5),end:Math.min(SHOW_END,allClosed+5),firstClose,allClosed},
  plateau:{start:allOpen,end:firstClose},
 };
}
// Compare every directed boarding state, rather than total counts: simultaneous
// openings and closings must not cancel each other and disappear from the film.
export function buildShowPlan(date,edges,read=edgeInfo){
 const ids=[...new Set(edges.map(e=>e.line))],events=[],previous=new Uint8Array(edges.length);
 let previousCounts=null;const closingNotified=new Set();
 for(let minute=SHOW_START;minute<=SHOW_END;minute++){
  const actual=dateShift(date,Math.floor(minute/1440)),counts=Object.fromEntries(ids.map(id=>[id,0]));let changed=minute===SHOW_START;
  for(let i=0;i<edges.length;i++){
   const state=read(edges[i],actual,minute%1440).state==='open'?1:0;
   if(state!==previous[i])changed=true;previous[i]=state;counts[edges[i].line]+=state;
  }
  if(changed){
   const cues=lineChanges(previousCounts,counts,minute,closingNotified);
   events.push({minute,counts,cues});previousCounts=counts;
  }
 }
 const totals=events.map(e=>({minute:e.minute,open:Object.values(e.counts).reduce((a,b)=>a+b,0)}));
 const maxOpen=Math.max(0,...totals.map(t=>t.open));
 const firstOpen=totals.find(t=>t.open>0)?.minute??SHOW_START;
 const allOpen=totals.find(t=>t.open===maxOpen)?.minute??firstOpen;
 const firstClose=totals.find(t=>t.minute>allOpen&&t.open<maxOpen)?.minute??SHOW_END;
 const allClosed=totals.find(t=>t.minute>firstClose&&t.open===0)?.minute??SHOW_END;
 const phases={
  maxOpen,
  morning:{start:Math.max(SHOW_START,firstOpen-5),end:Math.min(SHOW_END,allOpen+5),firstOpen,allOpen},
  evening:{start:Math.max(SHOW_START,firstClose-5),end:Math.min(SHOW_END,allClosed+5),firstClose,allClosed},
  plateau:{start:allOpen,end:firstClose},
 };
 return {start:SHOW_START,end:SHOW_END,events,phases};
}
export function nextShowStep(plan,minute){
 if(minute>=plan.end)return {minute:plan.end,fast:false,skippingPlateau:false};
 const next=plan.events.find(e=>e.minute>minute)?.minute??plan.end;
 const gap=next-minute;
 // Keep the last three minutes before an event at normal speed and never jump
 // across a timetable transition, even in the accelerated daytime sequence.
 const fast=gap>15;
 if(!fast)return {minute:Math.min(plan.end,minute+2,next),fast:false,skippingPlateau:false};
 const target=Math.min(plan.end,next-3);
 const prev=plan.events.findLast(e=>e.minute<=minute)?.minute??plan.start;
 const skippingPlateau=gap>90||(target-prev)>90;
 const step=skippingPlateau?Math.max(30,Math.ceil((target-prev)/4)):30;
 return {minute:Math.min(target,minute+step),fast:true,skippingPlateau};
}
export function crossedCues(plan,from,to){return plan.events.filter(e=>e.minute>from&&e.minute<=to).flatMap(e=>e.cues.map(c=>({...c,minute:e.minute})));}

export function lineChanges(previousCounts,counts,minute,closingNotified){
 const cues=[];
   if(previousCounts)for(const id of Object.keys(counts)){
    const was=previousCounts[id],now=counts[id];
    if(!was&&now)cues.push({line:id,kind:'open',text:'开始有车可乘'});
    else if(was&&!now)cues.push({line:id,kind:'closed',text:'全部方向收车'});
    else if(minute>=720&&now<was&&!closingNotified.has(id)){closingNotified.add(id);cues.push({line:id,kind:'closing',text:'部分方向收车'});}
   }
 return cues;
}
