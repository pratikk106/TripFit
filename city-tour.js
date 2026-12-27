import {resolveCity,exactDistance} from './india.js';
import {drivingRoute} from './attractions.js';

export function orderStops(city,stops){
 const remaining=[...stops], ordered=[];
 while(remaining.length){
   const last=ordered.at(-1)||city;
   remaining.sort((a,b)=>exactDistance(last,a)-exactDistance(last,b));
   ordered.push(remaining.shift());
 }
 return ordered;
}

export function citySchedule(city,via,road,{people,transport,budget,start}){
 let cursor=start;
 const visits=via.map((v,i)=>{
   const transfer=road.legs[i];
   const begin=cursor+transfer;
   cursor=begin+v.duration;
   return {...v,start:begin,end:cursor,transfer};
 });
 const finish=cursor+road.legs.at(-1);
 const minutes=finish-start;
 const driving=road.legs.reduce((n,x)=>n+x,0);
 const costs={
   Transport:Math.round(road.km*(transport==='car'?8:13))*Math.ceil(people/4),
   Food:people*350,
   Sightseeing:people*via.reduce((n,v)=>n+v.fee,0),
   Accommodation:0
 };
 const total=Object.values(costs).reduce((n,x)=>n+x,0);
 return {cityTour:true,from:city,to:city,name:city.name+' city tour',people,transport,budget,start,finish,
   costs,total,perPerson:total/people,balance:budget-total,visitCount:via.length,
   km:Math.round(road.km*10)/10,drive:{via,line:road.line,legs:road.legs,minutes,driving},
   itinerary:[{day:1,visits}],feasible:finish<=1260};
}

export async function cityTour(req,res){
 const {origin,via,people,transport,budget,start}=req.body||{};
 const city=typeof origin==='string'&&resolveCity(origin);
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 if(!city||!int(people,1,20)||!int(budget,1,10000000)||!int(start,0,1439)||
   !['car','cab'].includes(transport)||!Array.isArray(via)||!int(via.length,1,12)||
   new Set(via.map(v=>v?.id)).size!==via.length||
   via.some(v=>!v||typeof v.id!=='string'||!v.id||v.id.length>500||typeof v.name!=='string'||!v.name.trim()||
    v.name.length>250||!Number.isFinite(v.lat)||!Number.isFinite(v.lon)||exactDistance(city,v)>100||
    !int(v.duration,1,480)||!int(v.fee,0,100000)))
   return res.status(400).json({error:'Select 1–12 different city sights and check your trip details.'});
 const stops=orderStops(city,via.map(({id,name,lat,lon,duration,fee})=>({id,name,lat,lon,duration,fee})));
 try{
   const road=await drivingRoute(city,city,stops);
   res.json(citySchedule({...city,id:origin},stops,road,{people,transport,budget,start}));
 }catch{
   res.status(503).json({error:'Driving directions unavailable for this selection. Try another stop or retry.'});
 }
}
