export function makePlan(destination, { budget, people, days, transport, stay, drive=null }) {
  const costs = {
    Transport: !['cab','car'].includes(transport)
      ? destination.bus * people * 2
      : destination.cab * Math.ceil(people / 4),
    Accommodation: Math.round(destination.room * (stay === 'budget' ? 0.75 : 1))
      * Math.ceil(people / 2) * (days - 1),
    Food: destination.food * people * days,
    Sightseeing: drive?drive.via.reduce((sum,v)=>sum+v.fee*people,0):0
  };
  const baseCost = costs.Transport + costs.Accommodation + costs.Food;
  const selected=new Set(drive?.via.map(v=>v.name.toLowerCase())||[]);
  const available = destination.attractions.filter(a=>!selected.has(a.name.toLowerCase())).sort((a, b) => a.zone.localeCompare(b.zone));
  const itinerary = [];
  let arrival=420;
  const roadside=(drive?.via||[]).map((v,i)=>{
    const start=arrival+drive.legs[i];
    arrival=start+v.duration;
    return {...v,roadside:true,transfer:drive.legs[i],start,end:arrival};
  });
  arrival+=drive?drive.legs.at(-1):destination.hours*60;
  const returnMinutes=drive?.returnMinutes??destination.hours*60;
  const departure = (days - 1) * 1440 + 1260 - returnMinutes;
  const feasible = departure - arrival >= 60;
  for (let day = 1; day <= days; day++) {
    const outbound = day === 1 ? destination.hours : 0;
    const offset = (day-1)*1440;
    const inbound = feasible && Math.floor(departure/1440) === day-1 ? returnMinutes/60 : 0;
    let cursor = Math.max(540,arrival-offset);
    const finish = Math.min(1080,departure-offset);
    const visits = [];
    // Spread stops across remaining days, keeping adjacent zones together.
    const target = Math.ceil(available.length / (days - day + 1));
    for (let index = 0; index < available.length && visits.length < target;) {
      const attraction = available[index];
      const previous = visits.at(-1);
      const transfer = previous ? (previous.zone === attraction.zone ? 15 : 45) : 0;
      const start = Math.max(cursor + transfer, attraction.opens);
      const end = start + attraction.duration;
      const tickets = attraction.fee * people;
      if (end > Math.min(finish, attraction.closes)
          || (tickets > 0 && baseCost + costs.Sightseeing + tickets > budget)) {
        index++;
        continue;
      }
      costs.Sightseeing += tickets;
      visits.push({ ...attraction, transfer, start, end });
      available.splice(index, 1);
      cursor = end;
    }
    const stops=roadside.filter(v=>Math.floor(v.start/1440)===day-1)
      .map(v=>({...v,start:v.start-offset,end:v.end-offset}));
    itinerary.push({ day, outbound, inbound, returnAt:Math.max(0,departure-offset),
      travelling:finish<=cursor, visits:[...stops,...visits] });
  }
  const total = Object.values(costs).reduce((sum, cost) => sum + cost, 0);
  return { drive:drive?{...drive,arrival,minutes:arrival-420}:null, feasible, id: destination.id, name: destination.name, category: destination.category,
    hours: destination.hours, people, budget, transport, stay, costs, total, perPerson: total / people,
    balance: budget - total, itinerary, visitCount: itinerary.reduce((n, day) => n + day.visits.length, 0) };
}
