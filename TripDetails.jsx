import {elapsed,clock as time} from './timing.js';
import React from 'react';

const money = n => '₹' + n.toLocaleString('en-IN',{maximumFractionDigits:2});
const count = (n,label) => n+' '+label+(n===1?'':'s');

import {dailyCosts} from './daily.js';
export default function TripDetails({p,expanded=false}) {
 if(p.cityTour)return <details className="schedule" open={expanded}>
  <summary>City itinerary · {count(p.visitCount,'stop')}</summary>
  <p>{money(p.total)} for {count(p.people,'traveller')} · {money(p.perPerson)} each</p>
  <b>{money(Math.abs(p.balance))} {p.balance<0?'over budget':'remaining'}</b>
  <dl>{Object.entries(p.costs).filter(([k])=>k!=='Accommodation').map(([k,v])=><div key={k}><dt>{k}</dt><dd>{money(v)}</dd></div>)}</dl>
  <small>Estimated {p.transport==='car'?'fuel ₹8':'cab ₹13'}/km per four travellers · Meals ₹350 each · Parking and tolls excluded</small>
  {!p.feasible&&<p className="warn">Return is after 9 pm. Start earlier or shorten the visits.</p>}
  <section><b>{time(p.start)} · Leave {p.from.name} centre</b>
   {p.itinerary[0].visits.map((v,i)=><p key={v.id}>
    <small>{elapsed(v.transfer)} drive</small>
    <b>{time(v.start)} – {time(v.end)}</b> · {i+1}. {v.name}
    <small>{elapsed(v.duration)} visit · {money(v.fee*p.people)} group entry</small>
   </p>)}
   <small>{elapsed(p.drive.legs.at(-1))} drive back</small>
   <b>{time(p.finish)} · Return to {p.from.name} centre</b>
  </section>
 </details>;
 const days=p.itinerary.length;
 const rooms=Math.ceil(p.people/2);
 const cabs=Math.ceil(p.people/4);
 return <details className="schedule" open={expanded}>
  <summary>Trip plan · {count(days,'day')} · {count(p.visitCount,'stop')}</summary>
  <p>{p.from.name}, {p.from.state} → {p.name}, {p.to.state} → {p.from.name}</p>
  <small>{count(p.people,'traveller')} · {p.transport} · ~{p.km} km and {p.drive?elapsed(p.drive.minutes)+' outbound including stops · '+p.drive.returnKm+' km and '+elapsed(p.drive.returnMinutes)+' back':p.hours+' h each way'}</small>
  <p>Budget {money(p.budget)} · Group {money(p.total)} · {money(p.perPerson)} each</p>
  <b>{money(Math.abs(p.balance))} {p.balance<0?'over budget':'remaining'}</b>
  <dl>
   <div><dt>{['cab','car'].includes(p.transport)?count(cabs,p.transport)+' round trip':money(p.costs.Transport/(2*p.people))+' × '+p.people+' × 2 legs'}</dt><dd>{money(p.costs.Transport)}</dd></div>
   <div><dt>{days===1?'No overnight stay':count(rooms,p.stay+' room')+' × '+count(days-1,'night')+' at '+money(p.costs.Accommodation/rooms/(days-1))}</dt><dd>{money(p.costs.Accommodation)}</dd></div>
   <div><dt>Meals · {money(p.costs.Food/days/p.people)} per person daily</dt><dd>{money(p.costs.Food)}</dd></div>
   <div><dt>Entry tickets for the group</dt><dd>{money(p.costs.Sightseeing)}</dd></div>
  </dl>
  {!p.feasible?<p className="warn">The return journey needs more time. Try a longer trip or faster transport.</p>:<>
  <small>{p.source==='Free time'?'No sights available for this location. Entry fees are excluded.':p.source+' · Times and fees are estimates.'} {['cab','car'].includes(p.transport)&&'The round-trip vehicle cost is counted on day one.'}</small>
  {p.itinerary.map(d=>{
    const c=dailyCosts(p,d);
    return <section key={d.day}>
     <div className="daytitle"><b>Day {d.day}</b><b>{money(c.total)}</b></div>
     {!!d.outbound&&<p>07:00 · Leave {p.from.name} for {p.name}</p>}
     {[...d.visits,...(p.drive&&Math.floor(p.drive.arrival/1440)===d.day-1?[{arrival:true,start:p.drive.arrival%1440}]:[])].sort((a,b)=>a.start-b.start||Number(!!b.arrival)-Number(!!a.arrival)).map(v=>v.arrival?<p key="arrival">{time(v.start)} · Arrive in {p.name}</p>:<p key={v.id}><b>{time(v.start)} – {time(v.end)}</b> · {v.name} {v.roadside&&<em> · On the way</em>}
       <small>{v.roadside?'Selected stop':v.address||p.name} · {v.duration} min · {v.fee?money(v.fee)+' each':'Free entry'}</small>
       {v.transfer>0&&<small>{v.transfer} min {v.roadside?'drive':'from the previous stop'}</small>}
       <a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v.lat&&v.lon?v.lat+','+v.lon:[v.name,p.name,p.to.state,'India'].join(', '))}>View location ↗</a>
     </p>)}
     {!d.visits.length&&<p>{d.travelling?'In transit':'Free time in '+p.name}</p>}
     {!!d.inbound&&<p>{time(d.returnAt)} · Leave {p.name} for {p.from.name}</p>}
     <small>Travel {money(c.fare)} · Stay {money(c.room)} · Meals {money(c.food)} · Entry {money(c.tickets)}</small>
    </section>
  })}
  </>}
 </details>
}

