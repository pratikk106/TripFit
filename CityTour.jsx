import {apiFetch} from './client.js';
import React,{useState,useRef,useEffect} from 'react';
import Sights from './Sights.jsx';
import TripDetails from './TripDetails.jsx';

export default function CityTour({city,account,MapView,initial}){
 const [plan,setPlan]=useState(initial);
 const [busy,setBusy]=useState(false),[error,message]=useState('');
 const [settings,change]=useState({people:initial?.people??2,budget:initial?.budget??5000,
   start:initial?.start??540,transport:initial?.transport??'car'});
 const request=useRef(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 const via=plan?.drive.via||[];
 async function calculate(stops,options=settings){
   request.current?.abort();
   const controller=request.current=new AbortController();
   message('');
   if(!stops.length){setPlan(null);setBusy(false);return}
   setBusy(true);
   try{
     const res=await apiFetch('/api/city-tour',{method:'POST',headers:{'Content-Type':'application/json'},
       signal:controller.signal,body:JSON.stringify({...options,origin:city.id,
       via:stops.map(({id,name,lat,lon,duration,fee})=>({id,name,lat,lon,duration,fee}))})});
     const result=await res.json();
     if(!res.ok)throw Error(result.error);
     if(controller.signal.aborted)return;
     setPlan(result);
     if(account.user)account.record(result);
   }catch(e){
     if(!controller.signal.aborted){
       message(e.message);
       if(plan)change({people:plan.people,budget:plan.budget,start:plan.start,transport:plan.transport});
     }
   }finally{if(!controller.signal.aborted)setBusy(false)}
 }
 function update(patch){
   const next={...settings,...patch};change(next);calculate(via,next);
 }
 return <Sights from={city} MapView={MapView} plan={plan} pending={busy} reroute={calculate} routeError={error}
 controls={<div className="tourInputs">
 <label>Start time<input type="time" disabled={busy} value={[Math.floor(settings.start/60),settings.start%60].map(n=>String(n).padStart(2,'0')).join(':')} onChange={e=>{if(e.target.value)update({start:e.target.valueAsNumber/60000})}}/></label>
 <label>Transport<select disabled={busy} value={settings.transport} onChange={e=>update({transport:e.target.value})}><option value="car">Own car</option><option value="cab">Cab</option></select></label>
 {['people','budget'].map(k=><label key={k}>{k==='people'?'Travellers':'Budget (₹)'}<input key={settings[k]} type="number" required min="1" max={k==='people'?20:10000000} disabled={busy} defaultValue={settings[k]}
 onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{const el=e.currentTarget;if(!el.validity.valid)el.value=settings[k];else if(+el.value!==settings[k])update({[k]:+el.value})}}/></label>)}
 </div>}>
 {plan&&<><TripDetails p={plan} expanded/><button className="bookmark" disabled={busy} onClick={()=>account.record(plan,true)}>Save city tour</button></>}
 </Sights>
}
