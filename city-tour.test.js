import test from 'node:test';
import assert from 'node:assert/strict';
import {citySchedule,orderStops} from './city-tour.js';
const city={lat:18,lon:73,name:'Test'};
const stops=[{lat:18.1,lon:73,duration:60,fee:100},{lat:18.2,lon:73,duration:30,fee:0}];
const road={legs:[10,20,30],km:40};
test('city loop visits nearest first and accounts for every leg',()=>{
 assert.deepEqual(orderStops(city,[...stops].reverse()),stops);
 const p=citySchedule(city,stops,road,{people:2,transport:'car',budget:1500,start:540});
 assert.equal(p.finish,690);
 assert.equal(p.itinerary[0].visits[1].start,630);
 assert.equal(p.total,1220);
 assert.equal(p.balance,280);
});
test('city trip includes extra vehicles and flags late returns and budget shortfalls',()=>{
 const p=citySchedule(city,stops,road,{people:5,transport:'cab',budget:100,start:1200});
 assert.equal(p.costs.Transport,1040);
 assert.equal(p.total,3290);
 assert.equal(p.feasible,false);
 assert.equal(p.balance,-3190);
});
