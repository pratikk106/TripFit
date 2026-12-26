export function dailyCosts(p,d) {
  const days=p.itinerary.length;
  const fare=['cab','car'].includes(p.transport) ? (d.day===1?p.costs.Transport:0)
    : (Number(d.day===1)+Number(Boolean(d.inbound)))*p.costs.Transport/2;
  const room=d.day<days?p.costs.Accommodation/(days-1):0;
  const food=p.costs.Food/days;
  const tickets=d.visits.reduce((sum,v)=>sum+v.fee*p.people,0);
  return {fare,room,food,tickets,total:fare+room+food+tickets};
}

