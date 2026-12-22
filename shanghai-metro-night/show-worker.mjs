import {getCity} from './cities.mjs';
import {buildShowPlan} from './show-plan.mjs';
self.onmessage=({data})=>{
 try{
  const city=getCity(data.cityId);
  self.postMessage({plan:buildShowPlan(data.date,city.edges,city.edgeInfo)});
 }catch(error){
  self.postMessage({error:String(error.message||error)});
 }
};
