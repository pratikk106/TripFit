import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan } from './planner.js';
import { destinations } from './destinations.js';

function plan(index, options = {}) {
  const [name,category,hours,bus,cab,room,food,rows] = destinations[index];
  const attractions = rows.map(([name,zone,duration,fee,opens=540,closes=1080]) =>
    ({name,zone,duration,fee,opens,closes}));
  return makePlan({name,category,hours,bus,cab,room,food,attractions},
    {budget:12000,people:4,days:2,transport:'bus',stay:'budget',...options});
}

test('Alibaug demo', () => {
  const p = plan(1);
  assert.equal(p.total,11700);
  assert.equal(p.balance,300);
  assert.equal(p.perPerson,2925);
  assert.deepEqual(p.itinerary.map(d=>d.visits.length),[2,2]);
});
test('shortfall and optional tickets', () => {
  assert.equal(plan(1,{budget:5000}).balance,-6700);
  assert.equal(plan(0,{budget:1}).costs.Sightseeing,0);
});
test('fifth traveller needs another cab and room', () => {
  const p = plan(1,{people:5,transport:'cab',stay:'standard'});
  assert.equal(p.costs.Transport,12400);
  assert.equal(p.costs.Accommodation,6600);
  assert.equal(plan(1,{days:1}).costs.Accommodation,0);
});
test('all sample itineraries respect transfers, hours and return time', () => {
  destinations.forEach((_,i)=>{
    for(let days=1;days<=5;days++){
      const seen=new Set();
      for(const day of plan(i,{days,budget:100000}).itinerary){
        let cursor=420+60*day.outbound;
        for(const v of day.visits){
          assert.ok(!seen.has(v.name));
          seen.add(v.name);
          assert.ok(v.start>=Math.max(cursor+v.transfer,v.opens));
          assert.equal(v.end-v.start,v.duration);
          assert.ok(v.end<=Math.min(v.closes,1260-60*day.inbound));
          cursor=v.end;
        }
      }
    }
  });
});

test('overnight journeys reserve travel time across day boundaries', () => {
  const trip={name:'Test',hours:30,bus:100,food:100,room:500,attractions:[{name:'Park',opens:540,closes:1080,duration:60,fee:0}]};
  const settings={budget:10000,people:1,transport:'train',stay:'budget'};
  assert.equal(makePlan(trip,{...settings,days:2}).feasible,false);
  const p=makePlan(trip,{...settings,days:4});
  assert.equal(p.itinerary[1].visits[0].start,780);
  assert.equal(p.itinerary[2].returnAt,900);
  assert.equal(p.itinerary[3].travelling,true);
});

import {dailyCosts} from './daily.js';
test('daily totals reconcile across transport, group sizes and overnight trips',()=>{
 for(const transport of ['train','bus','cab','flight']){
  for(const people of [1,4,5,20]){
   for(const days of [1,2,4,10]){
    const p=makePlan({hours:days===10?30:2,bus:239,cab:4500,food:400,room:1800,attractions:[{name:'Lake',opens:540,closes:1080,zone:'A',duration:60,fee:55}]},{transport,people,days,stay:'budget',budget:500000});
    assert.equal(p.itinerary.reduce((sum,d)=>sum+dailyCosts(p,d).total,0),p.total);
   }
  }
 }
});

test('selected stops reserve time and fees even on tight budgets',()=>{
 const drive={legs:[40,60],returnMinutes:90,via:[{name:'Park',duration:60,fee:100}]};
 const p=plan(0,{drive,transport:'car',budget:1});
 assert.equal(p.drive.minutes,160);
 assert.equal(p.itinerary[0].visits[0].start,460);
 assert.equal(p.itinerary[0].visits[0].end,520);
 assert.equal(p.costs.Sightseeing,400);
 assert.ok(p.balance<0);
 assert.equal(p.itinerary[1].returnAt,1170);
});
