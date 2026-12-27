import {apiFetch} from './client.js';
import {elapsed,clock} from './timing.js';
import React,{useState,useEffect} from 'react';

export default function Sights({from,to,MapView,plan,reroute,pending,routeError,controls,children}){
 const [places,setPlaces]=useState([]),[route,setRoute]=useState(null);
 const [busy,loading]=useState(true),[error,fail]=useState(''),[query,filter]=useState('');
 const [cursor,advance]=useState(0),[retry,again]=useState(0),[sample,fallback]=useState(false);
 useEffect(()=>{
   const control=new AbortController();
   async function collect(){
     loading(true);fail('');
     let next=cursor;
     try{
       for(let i=0;i<10&&next!==null;i++){
         const response=await apiFetch('/api/attractions',{method:'POST',headers:{'Content-Type':'application/json'},
           body:JSON.stringify({origin:from.id,destination:to?.id,cursor:next}),signal:control.signal});
         const data=await response.json();
         if(!response.ok)throw Error(data.error||'Unable to load sights.');
         if(data.line)setRoute(data);
         if(data.sample)fallback(true);
         setPlaces(previous=>{
           const byId=new Map(previous.map(p=>[p.id,p]));
           for(const p of data.places){
             if(!byId.has(p.id)||byId.get(p.id).away>p.away)byId.set(p.id,p);
           }
           return [...byId.values()].sort((a,b)=>to?a.along-b.along:a.name.localeCompare(b.name));
         });
         next=data.next;advance(next);
       }
     }catch(e){if(!control.signal.aborted)fail(e.message)}
     finally{if(!control.signal.aborted)loading(false)}
   }
   collect();
   return ()=>control.abort();
 },[retry]);
 const selected=plan?.drive?.via||[];
 const ids=new Set(selected.map(p=>p.id));
 const remove=id=>reroute(selected.filter(v=>v.id!==id));
 const matches=places.filter(p=>[p.name,p.type,p.address].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <article className="sights">
 <span className="eyebrow">{to?'Personal transport · optional stops':'Explore the city'}</span>
 <h2>{to?from.name+' → '+to.name:from.name+' attractions'}</h2>
 {(!to||route||plan?.drive)&&<MapView p={{from,to:to||from,line:plan?.drive?.line||route?.line,cityOnly:!to,places:matches.filter(p=>!ids.has(p.id)),selected}}/>}
 {controls}
 {(!to||plan)&&<>
 {plan&&<div className="routeSummary" aria-live="polite">
 <b>{pending?'Updating route…':plan.km+' km · '+elapsed(plan.drive?.minutes??plan.hours*60)+(to?' outbound':' total')}</b>
 <span>₹{plan.total.toLocaleString('en-IN')} group total</span>
 {plan.drive&&<small>Driving {elapsed(plan.drive.legs.reduce((a,b)=>a+b,0))} · Visits {elapsed(selected.reduce((n,v)=>n+v.duration,0))} · {to?'Arrive':'Return'} {clock(to?plan.drive.arrival:plan.finish)}</small>}
 </div>}
 {to?<p>Choose stops within 5 km of the original road. They’re visited in route order on the way out. Return is direct.</p>:<p>{pending?'Updating city route…':'Add sights below for a day trip from the city centre and back. The closest remaining stop comes next.'}</p>}
 <small>Each stop starts at 60 min and ₹100 per person. Edit these estimates below. Check access and opening hours before leaving.</small>
 {routeError&&<p className="warn" role="alert">{routeError}</p>}
 {selected.length>0&&<div className="picked"><div className="heading"><b>{selected.length} of 12 stops</b><button disabled={pending} onClick={()=>reroute([])}>Clear stops</button></div>
 {selected.map((v,i)=><div key={v.id+'-'+v.duration+'-'+v.fee} className="pickedStop">
 <b>{i+1}. {v.name}</b>
 <div className="edits">{[['duration','Minutes',1,480],['fee','Entry ₹ each',0,100000]].map(([field,label,min,max])=><label key={field}>{label}
 <input type="number" min={min} max={max} required disabled={pending} defaultValue={v[field]}
 onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
 onBlur={e=>{const el=e.currentTarget,n=el.valueAsNumber;el.value=v[field];if(Number.isInteger(n)&&n>=min&&n<=max&&n!==v[field])reroute(selected.map(s=>s.id===v.id?{...s,[field]:n}:s))}}/></label>)}
 <button disabled={pending} aria-label={'Remove '+v.name} onClick={()=>remove(v.id)}>Remove</button></div>
 </div>)}</div>}
 </>}
 {children}
 <small>{sample?'Live city data unavailable. Showing sample stops.':'Geoapify · '+places.length+' named sights found'} {busy&&' · Loading sights…'}</small>
 {places.length>0&&<input type="search" aria-label="Filter attractions" placeholder="Search attractions, areas or types" value={query} onChange={e=>filter(e.target.value)}/>}
 <div className="sightlist">{matches.map(p=><div className="stopRow" key={p.id}><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat?p.lat+','+p.lon:p.name+', '+from.name)}>
 <b>{p.name} ↗</b>
 {to&&<small>Km {Math.round(p.along)} · {p.away.toFixed(1)} km from route</small>}
 <small>{[p.type,p.address].filter(Boolean).join(' · ')}</small>
 </a>{(to||Number.isFinite(p.lat))&&<button type="button" aria-label={(ids.has(p.id)?'Remove stop ':'Add stop ')+p.name} disabled={pending||(!ids.has(p.id)&&selected.length>=12)} aria-pressed={ids.has(p.id)}
 onClick={()=>ids.has(p.id)?remove(p.id):reroute([...selected,{...p,duration:60,fee:100}])}>{ids.has(p.id)?'Added ✓':'+ Add'}</button>}</div>)}</div>
 {!busy&&!error&&!matches.length&&<p>No matching sights found.</p>}
 {error&&<p role="alert" className="warn">{error}</p>}
 {!busy&&cursor!==null&&<button onClick={()=>again(n=>n+1)}>{error?'Retry':'Load more attractions'}</button>}
 </article>
}
