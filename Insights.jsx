import {apiFetch} from './client.js';
import React,{useState,useEffect} from 'react';
import {CloudSun,Sparkles} from 'lucide-react';

export default function Insights({p,expanded}){
 const [weather,setWeather]=useState(null);
 const [tips,setTips]=useState(null);
 const [loading,setLoading]=useState('');
 async function load(kind,signal){
   setLoading(kind);
   const update=kind==='tips'?setTips:setWeather;
   try{
     const response=await apiFetch('/api/insights',{method:'POST',signal,headers:{'Content-Type':'application/json'},
       body:JSON.stringify({kind,destination:p.destinationId||p.id,days:p.itinerary.length,transport:p.transport})});
     update(await response.json());
   }catch{if(!signal?.aborted)update({error:'Connection failed. Please try again.'})}
   finally{if(!signal?.aborted)setLoading('')}
 }
 useEffect(()=>{
   const controller=new AbortController();
   if(expanded)load('weather',controller.signal);
   return ()=>controller.abort();
 },[expanded]);
 const ready=weather&&!weather.error;
 return <div className="insights">
  <div className="heading"><b><CloudSun/> {p.name} now</b>
  <button disabled={!!loading} onClick={()=>load('weather')}>{loading==='weather'?'Checking…':ready?'Refresh':'Check weather'}</button></div>
  {ready&&<><p><b>{Math.round(weather.temp)}°C</b> · {weather.description} · Feels like {Math.round(weather.feels_like)}°C · {weather.humidity}% humidity</p>
  <small>OpenWeather · {new Date(weather.at*1000).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} IST · Current conditions only</small></>}
  {weather?.error&&<small role="status">{weather.error}</small>}
  {tips?.tips?<><p className="advice">{tips.tips}</p><small>NVIDIA Nemotron 3.5 Lightning via OpenRouter · Check local details before travelling.</small></>:
  <button className="ask" disabled={!!loading} onClick={()=>load('tips')}><Sparkles/>{loading==='tips'?'Getting tips…':'Get AI travel tips'}</button>}
  {tips?.error&&<small role="status">{tips.error}</small>}
 </div>
}
