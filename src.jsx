import {apiFetch} from './client.js';
import CityTour from './CityTour.jsx';
import {elapsed} from './timing.js';
import Sights from './Sights.jsx';
import Insights from './Insights.jsx';
import TripDetails from './TripDetails.jsx';
import React,{useEffect,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {Navigation,MapPin,ArrowRight,ArrowUpDown,SlidersHorizontal,Clock,Scale,Plus,Check,TrainFront,Bus,Car,Plane,Compass} from 'lucide-react';
import './style.css';
import {Account,Login,useAccount} from './Account.jsx';

const money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});

const modes={train:TrainFront,bus:Bus,car:Car,cab:Car,flight:Plane};
const initial={origin:{name:'Delhi',state:'Delhi',lat:28.61,lon:77.21,id:'28.61,77.21'},destination:{name:'Jaipur',state:'Rajasthan',lat:26.912,lon:75.787,id:'26.912,75.787'},budget:15000,people:2,days:3,stay:'budget',transport:'train',category:''};

async function searchCities(name, signal) {
 const response = await apiFetch('/api/cities?q=' + encodeURIComponent(name), {signal});
 const data = await response.json();
 if (!response.ok) throw Error(data.error || 'City search unavailable.');
 return data;
}

function City({label,value,change}){
 const [query,set]=useState(value.name),[list,results]=useState([]),[active,open]=useState(false);
 useEffect(()=>set(value.name),[value.name]);
 useEffect(()=>{
  results([]);
  if(!active||!query.trim())return;
  const controller=new AbortController();
  const timer=setTimeout(()=>searchCities(query,controller.signal).then(results).catch(()=>{}),300);
  return ()=>{clearTimeout(timer);controller.abort()};
 },[query,active]);
 function choose(c){change(c);set(c.name);open(false)}
 return <div className="city" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))open(false)}}>
 <label>{label}<input required autoComplete="off" value={query} placeholder="Search India" onFocus={e=>{e.target.select();open(true)}} onChange={e=>{set(e.target.value);change({name:e.target.value});open(true)}} onKeyDown={e=>{if(e.key==='Escape')open(false);if(e.key==='Enter'&&active&&list.length){e.preventDefault();choose(list[0])}}}/></label>
 {active&&list.length>0&&<div className="menu">{list.map(c=><button type="button" key={c.id+c.name} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(c)}>{c.name}<small>{c.state}</small></button>)}</div>}
 </div>
}

function RouteMap({p}){
 const ref=useRef();
 useEffect(()=>{
 const map=L.map(ref.current,{scrollWheelZoom:false,attributionControl:true});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 const points=[p.from,p.to].map(c=>[c.lat,c.lon]);
 if(!p.cityOnly||p.line)L.polyline(p.line||points,{color:'#12665c',weight:3,dashArray:p.line?null:'7 8'}).addTo(map);
 function pin(c,color,r,visible){
 const label=document.createElement('b');label.textContent=c.name;
 L.circleMarker([c.lat,c.lon],{radius:r,fillColor:color,fillOpacity:1,color:'white',weight:3}).addTo(map).bindTooltip(label,{permanent:visible,direction:'top',offset:[0,-9]});
 }
 pin(p.from,'#174940',8,true);if(!p.cityOnly)pin(p.to,'#ed683b',9,true);
 const markers=(p.places||p.itinerary.flatMap(d=>d.visits)).filter(v=>v.lat);
 markers.forEach(v=>pin(v,'#ed683b',5,false));
 (p.selected||[]).forEach((v,i)=>pin({...v,name:(i+1)+'. '+v.name},'#145748',9,true));
 const bounds=p.line||points.concat(markers.map(v=>[v.lat,v.lon]));
 const resize=()=>{map.invalidateSize();map.fitBounds(bounds,{padding:[55,52],maxZoom:p.cityOnly?15:11})};
 const observer=new ResizeObserver(resize);observer.observe(ref.current);resize();
 return ()=>{observer.disconnect();map.remove()};
 },[p]);
 return <div ref={ref} className="map" aria-label="Map of the origin and destination"/>
}

function Plan({p,save,saved,full,bookmark,expanded,pending}){
 return <article>
 <div className="heading"><div><span className="eyebrow">{p.to.state} · {p.transport}</span><h2>{p.from.name} → {p.name}</h2></div>
 <button disabled={pending||(full&&!saved)} aria-pressed={saved} onClick={save}>{saved?<Check/>:<Plus/>}{saved?'Added':full?'List full':'Compare'}</button></div>
 <div className="info"><Clock/> {p.drive?elapsed(p.drive.minutes)+" outbound":p.hours+" h one way"} · ~{p.km} km · {p.days||p.itinerary.length} days · {p.people} travelling</div>
 {!p.feasible&&<p className="warn">Allow more time for the return journey or choose faster transport.</p>}
 <div className="total"><div><small>Estimated group total</small><strong>{money(p.total)}</strong></div><div><small>Per person</small><b>{money(p.perPerson)}</b></div><span className={p.balance<0?'warn':'ok'}>{money(Math.abs(p.balance))} {p.balance<0?'over budget':'left'}</span></div>
 <div className="bar">{Object.values(p.costs).map((n,i)=><i key={i} style={{flex:n}}/>)}</div>
 <div className="costs">{Object.entries(p.costs).map(([k,n])=><div key={k}><small>{k}</small><b>{money(n)}</b></div>)}</div>
 <Insights p={p} expanded={expanded}/>
 <TripDetails p={p} expanded={expanded}/>
 <button className="bookmark" disabled={pending} onClick={bookmark}>Save trip</button>
 </article>
}

function planKey(p,body){
 return JSON.stringify([body.origin,body.destination||p.id,p.budget,p.people,p.itinerary.length,p.transport,p.stay,
   p.drive?.via.map(v=>[v.id,v.duration,v.fee])]);
}

export function App(){
 const account=useAccount();
 if(account.user===undefined)return <main className="loginPage" role="status">Opening TripFit…</main>;
 if(!account.user)return <Login account={account}/>;
 return <Planner key={account.user.id} account={account}/>;
}

function Planner({account}){
 const [area,setArea]=useState('city'),[city,setCity]=useState(null);

 const [tour,setTour]=useState(null);
 function reopen(p){
   setTour(null);
   if(p.cityTour){
     clearResults();setTour(p);setCity(p.from);setArea('city');mode(true);
     set(prev=>({...prev,origin:p.from}));
     requestAnimationFrame(()=>document.querySelector('.results').scrollIntoView());return;
   }
   set({origin:{...p.from,id:p.originId||p.from.lat+','+p.from.lon},destination:{...p.to,id:p.destinationId||p.id},budget:p.budget,people:p.people,days:p.itinerary.length,stay:p.stay,transport:p.transport,category:''});
   revision.current++;setRouting(false);routeMessage('');setCity(null);mode(false);show([p]);alert('');
   requestAnimationFrame(()=>document.querySelector('.results').scrollIntoView());
 }
 const [f,set]=useState(initial),[explore,mode]=useState(false),[plans,show]=useState([]),[saved,save]=useState([]),[error,alert]=useState(''),[busy,loading]=useState(false);
 const cityMode=explore&&area==='city';
 const [regions,setRegions]=useState([]);
 const [searched,markSearched]=useState(false);
 const revision=useRef(0);
 const [routing,setRouting]=useState(false),[routeError,routeMessage]=useState('');
 async function reroute(via){
   const current=plans[0];
   const token=++revision.current;
   const body={origin:current.originId||current.from.lat+','+current.from.lon,
     destination:current.destinationId||current.id,budget:current.budget,people:current.people,
     days:current.itinerary.length,transport:current.transport,stay:current.stay,
     via:via.map(({id,name,lat,lon,duration,fee})=>({id,name,lat,lon,duration,fee}))};
   setRouting(true);routeMessage('');
   try{
     const response=await apiFetch('/api/plans',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
     const rows=await response.json();
     if(!response.ok)throw Error(rows.error);
     if(token!==revision.current)return;
     const plan={...rows[0],originId:body.origin,destinationId:body.destination,
       key:planKey(rows[0],body)};
     show([plan]);
     if(account.user)account.record(plan);
   }catch(err){if(token===revision.current)routeMessage(err.message||'Could not update route. Please retry.')}
   finally{if(token===revision.current)setRouting(false)}
 }
 useEffect(()=>{apiFetch('/api/states').then(r=>r.json()).then(data=>{if(Array.isArray(data))setRegions(data)}).catch(()=>alert('State list unavailable. Please reload.'))},[]);
 function clearResults(){setTour(null);revision.current++;setRouting(false);routeMessage('');setCity(null);show([]);markSearched(false);alert('')}
 function update(patch){
   if(explore||patch.origin||patch.destination||patch.transport)clearResults();
   set(prev=>({...prev,...patch}));
 }
 async function search(e){
 e?.preventDefault();const token=++revision.current;loading(true);alert('');
 try{
 async function resolve(c){
 if(c.id&&Number.isFinite(c.lat)&&Number.isFinite(c.lon))return c;
 const list=await searchCities(c.name);
 const hits=list.filter(x=>x.name.toLowerCase()===c.name.trim().toLowerCase());
 if(hits.length!==1)throw Error('Select a location from the suggestions for '+c.name+'.');
 return hits[0];
 }
 if(cityMode){
   const place=await resolve(f.origin);
   if(token===revision.current){
     setCity(place);
     set(prev=>({...prev,origin:place}));
   }
   return;
 }
 const body={...f,state:explore?f.state||'':'',nearby:explore&&!!f.nearby,origin:(await resolve(f.origin)).id,destination:explore?'':(await resolve(f.destination)).id};
 if(!explore&&plans[0]?.drive?.via.length&&plans[0].originId===body.origin&&plans[0].destinationId===body.destination)
   body.via=plans[0].drive.via.map(({id,name,lat,lon,duration,fee})=>({id,name,lat,lon,duration,fee}));
 const res=await apiFetch('/api/plans',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const rows=await res.json();if(!res.ok)throw Error(rows.error);
 const results=rows.map(p=>({...p,originId:body.origin,destinationId:body.destination||p.id,key:planKey(p,body)}));
 if(token!==revision.current)return;
 markSearched(true);show(results);
 if(e&&results.length&&account.user)account.record(results[0]);
 if(e)requestAnimationFrame(()=>document.querySelector('.results').scrollIntoView());
 }catch(err){if(token===revision.current)alert(err.message)}finally{loading(false)}
 }
 useEffect(()=>{search()},[]);
 function toggle(p){
 if(saved.some(c=>c.key===p.key))save(saved.filter(c=>c.key!==p.key));
 else if(saved.length<2){save([...saved,p]);if(saved.length)requestAnimationFrame(()=>document.getElementById('compare').scrollIntoView())}
 }
 const top=plans[0];
 return <><header><nav><span><Navigation fill="currentColor"/></span>TripFit<a href="#compare"><Scale/> Compare ({saved.length}/2)</a><Account account={account} onOpen={reopen}/></nav></header>
 <main><div className="hero"><div className="eyebrow"><Compass/> INDIA TRIP PLANNER</div><h1>Where to next?</h1><p>Plan your route, split the costs and explore India.</p></div>
 <div className="layout"><form onSubmit={search}><h3><SlidersHorizontal/> Trip preferences</h3>
 <div className="tabs">{['Plan a route','Explore'].map((t,i)=><button type="button" key={t} aria-pressed={explore===!!i} onClick={()=>{if(explore!==!!i){clearResults();mode(!!i)}}}>{t}</button>)}</div>
 {explore&&<div className="tabs">{['city','state'].map(x=><button key={x} type="button" aria-pressed={area===x} onClick={()=>{clearResults();setArea(x)}}>{x==='city'?'City sights':'State & nearby'}</button>)}</div>}
 <div className="locations"><City label={cityMode?'Explore city':'From'} value={f.origin} change={origin=>{update({origin});if(cityMode&&origin.id)setCity(origin)}}/>
 {cityMode?null:explore?<><label>Destination state<select value={f.state||''} onChange={e=>update({state:e.target.value})}>
 <option value="">{f.nearby?'Any state within 50 km':f.origin.state||'Starting city’s state'}</option>
 {regions.map(r=><option key={r}>{r}</option>)}</select></label>
 <label className="nearby"><input type="checkbox" checked={!!f.nearby} onChange={e=>update({nearby:e.target.checked})}/>Within 50 km of {f.origin.name||'start'}</label>
 <small>{f.nearby?'Estimated one-way distance. Clear the state to include nearby border towns.':'Statewide results may be farther than 50 km.'}</small>
 <label>Destination type<select value={f.category} onChange={e=>update({category:e.target.value})}><option value="">All types</option>{['Mountains','Beach','Heritage','Forest'].map(x=><option key={x}>{x}</option>)}</select></label></>:<>
 <button className="swap" type="button" aria-label="Swap locations" onClick={()=>update({origin:f.destination,destination:f.origin})}><ArrowUpDown/></button>
 <City label="To" value={f.destination} change={destination=>update({destination})}/></>}
 </div>
 {!cityMode&&<><div className="numbers">{[['budget','Group budget (₹)',10000000],['people','Travellers',20],['days','Days',30]].map(([k,t,max])=><label key={k}>{t}<input required type="number" min="1" max={max} value={f[k]} onChange={e=>update({[k]:e.target.value===''?'':+e.target.value})}/></label>)}</div>
 <div>How are you travelling?<div className="tabs"><button type="button" aria-pressed={['car','cab'].includes(f.transport)} onClick={()=>update({transport:'car'})}>Personal</button><button type="button" aria-pressed={!['car','cab'].includes(f.transport)} onClick={()=>update({transport:'train'})}>Public transport</button></div>
 <div className="modes">{Object.entries(modes).filter(([k])=>['car','cab'].includes(k)===['car','cab'].includes(f.transport)).map(([k,Icon])=><button key={k} type="button" aria-pressed={f.transport===k} onClick={()=>update({transport:k})}><Icon/>{k==='car'?'Own car':k}</button>)}</div></div>
 {f.transport==='car'&&<small>Fuel estimate ₹8/km per car, four people per car. Tolls excluded.</small>}
 <label>Accommodation<select value={f.stay} onChange={e=>update({stay:e.target.value})}><option value="budget">Budget stay</option><option value="standard">Standard stay</option></select></label></>}
 <button className="submit" disabled={busy}>{busy?'Planning…':cityMode?'Show attractions':'Find trips'} <ArrowRight/></button>{error&&<p role="alert" className="warn">{error}</p>}</form>
 <div className="results">
 {cityMode&&city&&<CityTour key={city.id+JSON.stringify(tour?.drive?.via)+tour?.total+tour?.start} initial={tour} city={city} account={account} MapView={RouteMap}/>}
 {!city&&!top&&!error&&<article role="status">{busy?'Finding trips…':searched?'No matching destinations found. Try a different destination type or state.':cityMode?'Select a city to see its attractions.':'Choose your preferences and select Find trips.'}</article>}{account.notice&&<p role="status">{account.notice}</p>}{top&&<>{!explore&&['car','cab'].includes(top.transport)?<Sights key={[top.originId,top.destinationId,top.transport].join('|')} plan={top} reroute={reroute} pending={routing||busy} routeError={routeError} from={{...top.from,id:top.originId||top.from.lat+','+top.from.lon}} to={{...top.to,id:top.destinationId||top.id}} MapView={RouteMap}/>:<div className="mapbox"><RouteMap p={top}/><small><MapPin/> {top.from.name} → {top.name} · Straight line preview</small></div>}
 <p className="note">{plans.length>1&&plans.length+' featured trips · '}Estimated fares and times only. Check transport availability before booking.</p></>}
 {plans.map(p=><Plan pending={routing} expanded={plans.length===1} bookmark={()=>account.record(p,true)} key={p.key} p={p} saved={saved.some(x=>x.key===p.key)} save={()=>toggle(p)} full={saved.length===2}/>)}</div></div>
 <article id="compare"><h3><Scale/> Compare trips</h3>{saved.length<2&&<p>Choose two plans to compare. You can change your search between selections.</p>}
 <div className="pair">{saved.map(p=><div key={p.key}><b>{p.from.name} → {p.name}</b><p>{p.people} travelling · {p.itinerary.length} days · {p.transport} · {p.stay} stay</p>
 <p>{money(p.total)} total · {money(p.perPerson)} each</p><p>{money(p.balance)} remaining from {money(p.budget)}</p><p>{p.drive?elapsed(p.drive.minutes)+" outbound":p.hours+" h one way"} · {p.feasible?p.itinerary.flatMap(d=>d.visits.map(v=>v.name)).join(', ')||'Free time':'Trip too short'}</p><button onClick={()=>toggle(p)}>Remove</button></div>)}</div></article>
 <footer>City data by Country State City · <a href="https://www.geoapify.com/">Powered by Geoapify</a> when connected</footer></main></>
}
if(typeof document!=='undefined')createRoot(document.getElementById('root')).render(<App/>);
