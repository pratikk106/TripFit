import test from 'node:test';
import assert from 'node:assert/strict';
import {insights} from './insights.js';

async function run(kind,destination='26.912,75.787'){
 const res={code:200,status(code){this.code=code;return this},json(data){this.body=data}};
 await insights({body:{destination,kind,days:3,transport:'train'}},res);
 return res;
}

test('weather is scoped to a known city, sanitized and cached',async t=>{
 process.env.OPENWEATHER_KEY='test-weather';
 const stub=t.mock.method(globalThis,'fetch',async url=>{
   assert.match(url,/api.openweathermap.org/);
   return Response.json({main:{temp:22,feels_like:23,humidity:55},weather:[{description:'clear sky'}],dt:100,other:'private'});
 });
 assert.equal((await run('weather','invalid')).code,400);
 assert.equal((await run('weather')).body.temp,22);
 assert.equal((await run('weather')).body.other,undefined);
 assert.equal(stub.mock.calls.length,1);
});
test('weather authorization failures do not block tips or disclose credentials',async t=>{
 process.env.OPENROUTER_KEY='test-router';
 process.env.OPENWEATHER_KEY='test-weather';
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   if(url.includes('openweathermap'))return new Response('test-weather',{status:401});
   assert.equal(JSON.parse(options.body).model,'nvidia/nemotron-3.5-lightning:free');
   assert.equal(options.headers.Authorization,'Bearer test-router');
   return Response.json({choices:[{message:{content:'Try local food.'}}]});
 });
 const w=await run('weather','28.61,77.21');
 assert.equal(w.code,502);
 assert.ok(!w.body.error.includes('test-weather'));
 assert.equal((await run('tips','28.61,77.21')).body.tips,'Try local food.');
});
