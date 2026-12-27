import {requireLogin} from './require-login.js';
import {cityTour} from './city-tour.js';
import {attractions,drivingRoute,nearest} from './attractions.js';
import {insights} from './insights.js';
import express from 'express';
import { destinations } from './destinations.js';
import { makePlan } from './planner.js';

let attractionId = 0;
const fallback = new Map(destinations.map(([name, category, hours, bus, cab, room, food, sites], index) => {
  const id = index + 1;
  const attractions = sites.map(([name, zone, duration, fee, opens = 540, closes = 1080]) =>
    ({ id: ++attractionId, destination_id: id, name, zone, duration, fee, opens, closes }));
  return [name, { id, name, category, hours, bus, cab, room, food, attractions }];
}));
import {readCatalogue} from './catalogue.js';
async function catalogue(res){
  const {records,source}=await readCatalogue(fallback);
  res.set('X-TripFit-Catalogue',source);
  return records;
}
const app = express();
// Limit requests per warm instance. Vercel supplies the client IP at ingress.
const requests = new Map();
app.use('/api', (req, res, next) => {
  const ip = (process.env.VERCEL === '1' && req.get('x-vercel-forwarded-for')) || req.ip;
  const now = Date.now();
  let bucket = requests.get(ip);
  if (!bucket || now >= bucket.until) {
    if (requests.size >= 5000) requests.delete(requests.keys().next().value);
    bucket = { count: 0, until: now + 60000 };
    requests.set(ip, bucket);
  }
  if (++bucket.count > 120) {
    res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
    return res.status(429).json({error:'Too many requests. Try again in a minute.'});
  }
  next();
});
app.use('/api',requireLogin);
app.use(express.json({ limit: '24kb' }));
app.post('/api/city-tour',cityTour);
app.post('/api/attractions',attractions);
app.post('/api/insights',insights);
app.get('/api/destinations', async (_request, response) => {
  const records=await catalogue(response);
  response.json([...records.values()].map(({name,category})=>({name,category})).sort((a,b)=>a.name.localeCompare(b.name)));
});
import {lookup,featured,resolveCity,pune,distance,exactDistance,details} from './india.js';
const regions=[...new Set(featured.map(c=>c.state))].sort();
app.get('/api/states',(_req,res)=>res.json(regions));
app.get('/api/cities',async(req,res)=>{
 const q=req.query.q;
 res.json(typeof q==='string'&&q.trim()&&q.length<=100?await lookup(q):[]);
});
app.post('/api/plans',async(req,res)=>{
 const {budget,people,days,transport,stay,category='',destination='',origin}=req.body||{};
 const from=origin===undefined?pune:resolveCity(origin);
 const to=destination && (resolveCity(destination)||featured.find(c=>c.name.toLowerCase()===String(destination).toLowerCase()));
 const valid=(n,max)=>Number.isInteger(n)&&n>0&&n<=max;
 if(!from||typeof destination!=='string'||(destination&&!to)||!valid(budget,10000000)||!valid(people,20)||!valid(days,30)||!['bus','cab','car','train','flight'].includes(transport)||!['budget','standard'].includes(stay)||!['','Mountains','Beach','Heritage','Forest'].includes(category))
 return res.status(400).json({error:'Check your locations, budget and trip preferences.'});
 if(to && distance(from,to)<1)return res.status(400).json({error:'Choose a different destination.'});
 const {state='',nearby=false}=req.body;
 if(!to && ((state!==''&&!regions.includes(state))||typeof nearby!=='boolean'))
   return res.status(400).json({error:'Choose a valid state or nearby search.'});
 const factor=transport==='flight'?1:1.25;
 const options=to?[to]:featured.filter(city=>{
   if(category && category!==city.category)return false;
   const km=exactDistance(from,city);
   if(km<1)return false;
   if(nearby)return km*factor<=50 && (!state||city.state===state);
   return city.state===(state||from.state);
 });
 if(!options.length)return res.json([]);
 let via=req.body.via??[];
 if(!Array.isArray(via)||via.length>12||new Set(via.map(v=>v?.id)).size!==via.length||
   (via.length&&(!to||!['car','cab'].includes(transport)))||
   via.some(v=>!v||typeof v.id!=='string'||!v.id||v.id.length>500||typeof v.name!=='string'||!v.name.trim()||v.name.length>250||
     !Number.isFinite(v.lat)||!Number.isFinite(v.lon)||Math.abs(v.lat)>90||Math.abs(v.lon)>180||
     !valid(v.duration,480)||!Number.isInteger(v.fee)||v.fee<0||v.fee>100000))
   return res.status(400).json({error:'Choose up to 12 different roadside stops with valid times and fees.'});
 let road=null, direct=null;
 if(to&&['car','cab'].includes(transport)){
   try{
     direct=await drivingRoute(from,to);
     if(via.length){
       const path=direct.sections.flat();
       via=via.map(({id,name,lat,lon,duration,fee})=>({id,name,lat,lon,duration,fee,...nearest({lat,lon},path)})).sort((a,b)=>a.along-b.along);
       if(via.some(v=>v.away>5))return res.status(400).json({error:'A selected stop is outside the 5 km route corridor.'});
     }
     road=via.length?await drivingRoute(from,to,via):direct;
   }catch{
     if(via.length)return res.status(503).json({error:'Could not route through these stops. Your previous plan is unchanged. Try again or choose a different spot.'});
   }
 }
 const records=await catalogue(res);
 const plans=await Promise.all(options.map(async city=>{
 const row=records.get(city.name);
 const km=road?Math.round(road.km):Math.max(1,Math.round((nearby&&!to?exactDistance(from,city):distance(from,city))*factor));
 const legacy=row&&from===pune&&['bus','cab'].includes(transport);
 const speed={bus:45,car:55,cab:55,train:60,flight:700}[transport];
 const hours=road?Math.round(road.legs.reduce((a,b)=>a+b,0)/60*100)/100:legacy?row.hours:Math.ceil(km/speed)+(transport==='flight'?3:0);
 const fare={bus:Math.max(80,km*1.8),train:Math.max(100,km*1.2),flight:2500+km*3}[transport]||0;
 const data=to?await details(city):null;
 const stops=data?.source==='Geoapify'?data:row?{source:'Sample stops',attractions:row.attractions}:data||await details(city,false);
 const tripKm=road?road.km+direct.km:km*2;
 const vehicleCost=transport==='car'?Math.round(tripKm*8):legacy?row.cab+Math.round(Math.max(0,tripKm-2*(direct?.km||km))*13):Math.max(1500,Math.round(tripKm*13));
 const target={room:2200,food:550,...row,name:city.name,category:city.category||city.state,id:city.lat+','+city.lon,hours,
 bus:legacy?row.bus:Math.round(fare),cab:vehicleCost,attractions:stops.attractions};
 const drive=road?{legs:road.legs,via,returnMinutes:direct.legs[0],returnKm:Math.round(direct.km),line:road.line}:null;
 const plan=makePlan(target,{budget,people,days,transport,stay,drive});
 return {...plan,from,to:city,km,source:stops.source};
 }));
 plans.sort((a,b)=>Number(b.feasible)-Number(a.feasible)||Number(b.balance>=0)-Number(a.balance>=0)||Number(b.visitCount>0)-Number(a.visitCount>0)||a.total-b.total||a.hours-b.hours);
 res.json(plans);
});

export default app;
