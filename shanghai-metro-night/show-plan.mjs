import {edgeInfo} from './schedule.mjs';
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
export function lineChanges(previousCounts,counts,minute,closingNotified){
 if(!previousCounts)return [];
 const cues=[];
 for(const [line,now] of Object.entries(counts)){
  const was=previousCounts[line];
  if(!was&&now)cues.push({line,kind:'open',text:'开线'});
  else if(was&&!now)cues.push({line,kind:'closed',text:'收车'});
  else if(minute>=720&&now<was&&!closingNotified.has(line)){
   closingNotified.add(line);
   cues.push({line,kind:'closing',text:'部分收车'});
  }
 }
 return cues;
}
