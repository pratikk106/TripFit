import {geo,resolveCity,exactDistance} from './india.js';
import {destinations} from './destinations.js';

const categories='tourism.sights,tourism.attraction,entertainment.museum,entertainment.zoo,beach,leisure.park';
const pageSize=100;
const routes=new Map();

export async function drivingRoute(from,to,via=[]){
 if(!process.env.TRIPFIT_GEOAPIFY_KEY)throw Error('No routing key');
 const key=[from,...via,to].map(c=>c.lat+','+c.lon).join('|');
 if(routes.has(key))return routes.get(key);
 const query=new URLSearchParams({waypoints:key,mode:'drive',apiKey:process.env.TRIPFIT_GEOAPIFY_KEY});
 const r=await fetch('https://api.geoapify.com/v1/routing?'+query,{signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Routing unavailable');
 const feature=(await r.json()).features[0];
 const coords=feature.geometry.type==='MultiLineString'?feature.geometry.coordinates.flat():feature.geometry.coordinates;
 let km=0;
 const path=[];
 for(const [lon,lat] of coords){
   const last=path.at(-1);
   if(last)km+=exactDistance(last,{lat,lon});
   path.push({lat,lon,km});
 }
 if(path.length<2)throw Error('Missing path');
 const sections=[];
 let start=0;
 for(let i=1;i<path.length;i++){
   if(path[i].km-path[start].km>=40||i===path.length-1){
     sections.push(path.slice(start,i+1));start=i;
   }
 }
 const legs=feature.properties.legs.map(l=>Math.max(1,Math.round(l.time/60)));
 if(legs.length!==via.length+1||!legs.every(Number.isFinite))throw Error('Incomplete directions');
 const route={sections,km:feature.properties.distance/1000,legs,line:path.filter((_,i)=>i%Math.ceil(path.length/750)===0||i===path.length-1).map(p=>[+p.lat.toFixed(5),+p.lon.toFixed(5)])};
 if(routes.size>=20)routes.delete(routes.keys().next().value);
 routes.set(key,route);
 return route;
}

export function nearest(point,path){
 let best={away:Infinity};
 const scale=111.32*Math.cos(point.lat*Math.PI/180);
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   const dx=(b.lon-a.lon)*scale,dy=(b.lat-a.lat)*111.32;
   const x=(point.lon-a.lon)*scale,y=(point.lat-a.lat)*111.32;
   const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
   const away=Math.hypot(x-t*dx,y-t*dy);
   if(away<best.away)best={away,along:a.km+t*(b.km-a.km)};
 }
 return best;
}
function box(path){
 const x=path.map(p=>p.lon),y=path.map(p=>p.lat);
 return 'rect:'+[Math.min(...x)-.06,Math.min(...y)-.05,Math.max(...x)+.06,Math.max(...y)+.05].join(',');
}
function clean(rows){
 return rows.filter(p=>p.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({
   id:p.place_id||[p.name,p.lat,p.lon].join(','),name:p.name,lat:p.lat,lon:p.lon,address:p.address_line2,
   type:p.categories?.find(c=>c.includes('.'))?.split('.').at(-1).replaceAll('_',' ')
 }));
}
async function cityPage(city,offset){
 const bias='proximity:'+city.lon+','+city.lat;
 const [boundary]=await geo('v1/geocode/search',{text:city.name+', '+city.state+', India',type:'city',filter:'countrycode:in',bias,limit:1});
 if(!boundary?.place_id||!Number.isFinite(boundary.lat)||exactDistance(city,boundary)>30)throw Error('No city boundary');
 const rows=await geo('v2/places',{categories,filter:'place:'+boundary.place_id,bias,limit:pageSize,offset});
 if(!rows.length&&!offset)throw Error('No results');
 return {places:clean(rows),next:rows.length===pageSize?offset+pageSize:null};
}

export async function attractions(req,res){
 const {origin,destination,cursor=0}=req.body||{};
 const from=resolveCity(origin),to=destination&&resolveCity(destination);
 if(!from||(destination!==undefined&&!to)||!Number.isSafeInteger(cursor)||cursor<0||cursor>100000)
   return res.status(400).json({error:'Choose a valid city or route.'});
 try{
   if(!process.env.TRIPFIT_GEOAPIFY_KEY)throw Error();
   if(!to)return res.json(await cityPage(from,cursor));
   const route=await drivingRoute(from,to);
   const index=Math.floor(cursor/1000),offset=(cursor%1000)*pageSize;
   if(index>=route.sections.length)return res.status(400).json({error:'Unknown route section.'});
   const section=route.sections[index];
   const rows=await geo('v2/places',{categories,filter:box(section),limit:pageSize,offset});
   const edge=Math.min(5,route.km*.1);
   const places=clean(rows).map(p=>({...p,...nearest(p,section)}))
     .filter(p=>p.away<=5&&p.along>edge&&p.along<route.km-edge);
   const next=rows.length===pageSize?cursor+1:index+1<route.sections.length?(index+1)*1000:null;
   res.json({places,next,line:cursor===0?route.line:undefined,km:route.km});
 }catch{
   if(to||cursor)return res.status(503).json({error:'Could not load more sights from Geoapify. Please retry.'});
   const names=from.name==='Pune'?['Shaniwar Wada','Aga Khan Palace','Pataleshwar Caves','Raja Dinkar Kelkar Museum']:from.sites||destinations.find(d=>d[0]===from.name)?.[7].map(d=>d[0])||[];
   res.json({places:names.map(name=>({name,id:name})),next:null,sample:true});
 }
}
