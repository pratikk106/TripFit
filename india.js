import {additionalTrips} from './explore.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {City,State} from 'country-state-city';
import {destinations} from './destinations.js';
const key=process.env.TRIPFIT_GEOAPIFY_KEY;
const states=new Map(State.getStatesOfCountry('IN').map(s=>[s.isoCode,s.name]));
const mh=[[18.75,73.41],[18.64,72.87],[18.99,73.27],[17.92,73.66],[18.44,72.9],[19.07,73.54],[17.68,74],[19.88,75.34]];
export const featured=destinations.map(([name,category],i)=>({name,category,state:'Maharashtra',lat:mh[i][0],lon:mh[i][1]}));
for(const [name,state,lat,lon,category,sites] of [
 ...additionalTrips,
 ['Jaipur','Rajasthan',26.912,75.787,'Heritage','Amber Fort|City Palace|Hawa Mahal|Jantar Mantar'],
 ['Panaji','Goa',15.49,73.83,'Beach','Miramar Beach|Dona Paula|Fontainhas|Goa State Museum'],
 ['Manali','Himachal Pradesh',32.24,77.19,'Mountains','Hadimba Temple|Museum of Himachal Culture|Manu Temple|Old Manali'],
 ['Kochi','Kerala',9.97,76.27,'Beach','Fort Kochi Beach|St Francis Church|Mattancherry Palace|Jew Town'],
 ['Mysuru','Karnataka',12.3,76.65,'Heritage','Mysore Palace|Devaraja Market|Mysuru Zoo|Karanji Lake'],
 ['Rishikesh','Uttarakhand',30.09,78.27,'Mountains','Ram Jhula|Parmarth Niketan|Beatles Ashram|Triveni Ghat'],
 ['Guwahati','Assam',26.14,91.74,'Forest','Assam State Zoo|Botanical Garden|Umananda Temple|Assam State Museum'],
 ['Delhi','Delhi',28.61,77.21,'Heritage','Red Fort|Chandni Chowk|India Gate|National Museum'],
 ['Mumbai','Maharashtra',18.94,72.83,'Beach','Gateway of India|Colaba Causeway|Marine Drive|Girgaon Chowpatty'],
 ['Kolkata','West Bengal',22.57,88.36,'Heritage','Victoria Memorial|Maidan|Indian Museum|Park Street'],
 ['Chennai','Tamil Nadu',13.08,80.27,'Beach','Marina Beach|San Thome Basilica|Kapaleeshwarar Temple|Elliot’s Beach'],
 ['Bengaluru','Karnataka',12.97,77.59,'Heritage','Cubbon Park|Vidhana Soudha|Bangalore Palace|Lalbagh'],
 ['Hyderabad','Telangana',17.38,78.49,'Heritage','Charminar|Chowmahalla Palace|Salar Jung Museum|Hussain Sagar'],
 ['Varanasi','Uttar Pradesh',25.32,82.97,'Heritage','Assi Ghat|Tulsi Ghat|Dashashwamedh Ghat|Man Mandir Observatory']
])featured.push({name,state,lat,lon,category,sites:sites.split('|')});
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const cities=[...featured,...City.getCitiesOfCountry('IN').map(c=>({name:c.name,state:states.get(c.stateCode),lat:+c.latitude,lon:+c.longitude}))];
const aliases={goa:'panaji',bangalore:'bengaluru',mysore:'mysuru','new delhi':'delhi',bombay:'mumbai',alibag:'alibaug',lonavla:'lonavala',aurangabad:'chhatrapati sambhajinagar'};
const known=new Map();
for (const city of cities) {
 const id = city.lat + ',' + city.lon;
 if (!known.has(id)) known.set(id, city);
}

// Only external results need a portable ID. Bind their fields to the server key.
function signature(payload) {
 return createHmac('sha256', key).update('tripfit-city-v1:' + payload).digest();
}
function suggestion({name,state,lat,lon}) {
 let id = lat + ',' + lon;
 if (!known.has(id)) {
   const payload = Buffer.from(JSON.stringify({name,state,lat,lon})).toString('base64url');
   id = payload + '.' + signature(payload).toString('base64url');
 }
 return {id,name,state,lat,lon};
}
export function resolveCity(id) {
 if (known.has(id)) return known.get(id);
 if (!key || typeof id !== 'string' || id.length > 3500) return;
 const [payload, tag, ...rest] = id.split('.');
 if (!payload || !tag || rest.length) return;
 const actual = Buffer.from(tag, 'base64url');
 if (actual.length !== 32 || !timingSafeEqual(actual, signature(payload))) return;
 return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
export const pune=cities.find(c=>c.name==='Pune');
const cache=new Map();
export async function geo(path,query){
 const url=path+'?'+new URLSearchParams(query);
 if(cache.has(url))return cache.get(url);
 const res=await fetch('https://api.geoapify.com/'+url+'&apiKey='+encodeURIComponent(key),{signal:AbortSignal.timeout(query.offset===undefined?4500:18000)});
 if(!res.ok)throw Error('Geoapify unavailable');
 const result=(await res.json()).features.map(f=>f.properties);
 if(cache.size>=300)cache.delete(cache.keys().next().value);
 cache.set(url,result);
 return result;
}
export async function lookup(text){
 const raw=clean(text), q=Object.hasOwn(aliases,raw)?aliases[raw]:raw;
 const hits=cities.filter(c=>clean(c.name).startsWith(q)).sort((a,b)=>Number(clean(b.name)===q)-Number(clean(a.name)===q));
 if(key && raw.length>=3)try{
 const extra=await geo('v1/geocode/autocomplete',{text,filter:'countrycode:in',limit:6});
 hits.splice(3,0,...extra.filter(p=>p.country_code==='in').map(p=>({name:p.address_line1||p.city,state:p.state||p.address_line2,lat:p.lat,lon:p.lon})));
 }catch{}
 const seen=new Set();
 return hits.filter(c=>{
 const label=c.name+c.state;
 if(!c.name||seen.has(label))return false;
 seen.add(label);return true;
 }).slice(0,10).map(suggestion);
}
export function distance(a,b){return Math.round(exactDistance(a,b))}
export function exactDistance(a,b){
 const r=Math.PI/180;
 return (12742*Math.asin(Math.sqrt(Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lon-b.lon)*r/2)**2)));
}
export async function details(city,live=true){
 let places=[],source='Sample stops';
 if(key&&live)try{
 const rows=await geo('v2/places',{categories:'tourism.sights,entertainment.museum,leisure.park',filter:'circle:'+city.lon+','+city.lat+',12000',bias:'proximity:'+city.lon+','+city.lat,limit:30});
 const seen=new Set();
 places=rows.filter(p=>p.name&&!seen.has(p.name)&&seen.add(p.name)).slice(0,10).map(p=>({name:p.name,lat:p.lat,lon:p.lon,address:p.address_line2}));
 if(places.length)source='Geoapify';
 }catch{}
 if(!places.length)places=(city.sites||[]).map(name=>({name}));
 return {source:places.length?source:'Free time',attractions:places.map((p,i)=>({...p,id:i,zone:String(Math.floor(i/2)),opens:540,closes:1050,duration:90,fee:100}))};
}
