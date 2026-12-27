import assert from 'node:assert/strict';
const origin='18.51957,73.85535';
async function post(path,data){
 const r=await fetch('http://localhost:3001/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+process.env.TRIPFIT_TEST_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({origin,...data})});
 const json=await r.json();assert.ok(r.ok,json.error);return json;
}
const {places}=await post('attractions',{});
const stops=[places[0],places[12],places[32]].map(p=>({...p,duration:60,fee:100}));
let previous;
for(const n of [1,2,3,2]){
 const p=await post('city-tour',{via:stops.slice(0,n),people:2,budget:5000,start:540,transport:'car'});
 assert.equal(p.drive.legs.length,n+1);
 assert.equal(p.drive.minutes,p.drive.driving+60*n);
 assert.ok(p.drive.line.length>1);
 assert.equal(p.total,700+n*200+p.costs.Transport);
 if(n===2&&previous)assert.deepEqual(p,previous);
 if(n===2)previous=p;
 console.log(p.drive.via.map(v=>v.name),p.km,p.drive.minutes,p.total);
}
