import {dateShift} from './schedule.mjs';
export function effectiveDate(date,minute){return dateShift(date,Math.floor(minute/1440));}
// Changing the viewport must not change the selected calendar instant across midnight.
export function changeRange(date,minute,night){
 const actual=effectiveDate(date,minute),clock=minute%1440;
 if(!night)return {date:actual,minute:clock};
 if(clock<=120)return {date:dateShift(actual,-1),minute:clock+1440};
 return {date:actual,minute:Math.max(1260,clock)};
}
export function applyRangeMode(date,minute,mode,phases){
 const actual=effectiveDate(date,minute),clock=minute%1440;
 if(mode==='morning'&&phases){
  const {start,end}=phases.morning;
  return {date:actual,minute:start,min:start,max:end};
 }
 if(mode==='evening'&&phases){
  const {start,end}=phases.evening;
  const shifted=clock<=120?dateShift(actual,-1):actual;
  return {date:shifted,minute:start,min:start,max:end};
 }
 if(mode==='night'){
  const next=changeRange(date,minute,true);
  return {...next,min:1260,max:1560};
 }
 return {date:actual,minute:clock,min:0,max:1439};
}
