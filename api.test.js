import {verifier} from './require-login.js';
test.beforeEach(t=>t.mock.method(verifier,'getUser',async token=>token==='test-token'
 ? {data:{user:{id:'test'}}}
 : {error:{status:401}}));
function signedFetch(url,options={}){
 return fetch(url,{...options,headers:{...options.headers,Authorization:'Bearer test-token'}});
}
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';

delete process.env.TRIPFIT_GEOAPIFY_KEY;
const trip = {budget:12000, people:4, days:2, transport:'bus', stay:'budget'};

async function endpoint(t, route) {
  const {default: app} = await import(route==='burst'?'./app.js?burst':'./api/' + route + '.js');
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port + '/api/' + route;
}

test('catalogue, city search, named plans and Explore', async t => {
  const catalogue = await signedFetch(await endpoint(t,'destinations')).then(r=>r.json());
  assert.equal(catalogue.length,8);
  const cities = await endpoint(t,'cities');
  const [city] = await signedFetch(cities+'?q=Alibag').then(r=>r.json());
  assert.equal(city.name,'Alibaug');
  const url = await endpoint(t,'plans');
  const post = destination => signedFetch(url,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...trip,destination})});
  const [plan] = await (await post(city.id)).json();
  assert.equal(plan.total,11700);
  assert.equal(plan.balance,300);
  const local=await (await post('')).json();
  assert.ok(local.length && local.every(p=>p.to.state==='Maharashtra'));
  assert.equal((await post('unknown')).status,400);
});

test('external city IDs work on a fresh instance and reject changes', async t => {
  process.env.TRIPFIT_GEOAPIFY_KEY='test-only';
  t.after(()=>{delete process.env.TRIPFIT_GEOAPIFY_KEY});
  t.mock.method(globalThis,'fetch',async()=>Response.json({features:[{properties:{
    country_code:'in',address_line1:'Testville',state:'Goa',lat:15.1234,lon:74.0123
  }}]}));
  const first = await import('./india.js?first');
  const [city] = await first.lookup('Testville');
  const second = await import('./india.js?second');
  assert.equal(second.resolveCity(city.id).name,'Testville');
  assert.equal(second.resolveCity('x'+city.id),undefined);
});

test('request bursts return 429 and a retry interval', async t => {
  const url = (await endpoint(t,'burst')).replace('/api/burst','/api/destinations');
  for(let i=0;i<=120;i++){
    const response = await signedFetch(url);
    await response.text();
    if(response.status===429){
      assert.ok(Number(response.headers.get('retry-after'))>0);
      return;
    }
    assert.equal(response.status,200);
  }
  assert.fail('No rate limit');
});

test('Explore limits state, category and nearby distance without broadening empty results',async t=>{
 const url=await endpoint(t,'plans');
 const search=async filters=>(await signedFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...trip,origin:'28.61,77.21',destination:'',...filters})})).json();
 const goa=await search({state:'Goa',category:'Beach'});
 assert.ok(goa.length && goa.every(p=>p.to.state==='Goa'&&p.category==='Beach'));
 const nearby=await search({nearby:true});
 assert.ok(nearby.some(p=>p.to.state==='Haryana'));
 assert.ok(nearby.every(p=>p.km<=50));
 const selected=await search({nearby:true,state:'Delhi'});
 assert.ok(selected.length&&selected.every(p=>p.to.state==='Delhi'&&p.km<=50));
 assert.deepEqual(await search({nearby:true,state:'Goa'}),[]);
 assert.deepEqual(await search({state:'Delhi',category:'Beach'}),[]);
 const regions=await signedFetch(await endpoint(t,'states')).then(r=>r.json());
 assert.equal(regions.length,36);
});

import {nearest} from './attractions.js';
test('roadside distance uses the path segments and preserves travel order',()=>{
 const road=[{lat:18,lon:73,km:0},{lat:18,lon:74,km:106},{lat:19,lon:74,km:217}];
 const first=nearest({lat:18.01,lon:73.5},road);
 const second=nearest({lat:18.5,lon:74.01},road);
 assert.ok(first.away<5&&second.away<5&&first.along<second.along);
 assert.ok(nearest({lat:18.5,lon:73.5},road).away>5);
});

test('personal car fuel is shared, public transport charges each traveller',async t=>{
 const url=await endpoint(t,'plans');
 async function cost(transport,people){
 const [p]=await (await signedFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...trip,destination:'Mumbai',transport,people})})).json();
 return p.costs.Transport;
 }
 assert.equal(await cost('car',1),await cost('car',4));
 assert.equal(await cost('car',5),2*await cost('car',1));
 assert.equal(await cost('train',4),4*await cost('train',1));
});

test('planner API rejects missing or invalid sessions',async t=>{
 const url=await endpoint(t,'plans');
 assert.equal((await fetch(url,{method:'POST'})).status,401);
 assert.equal((await fetch(url,{method:'POST',headers:{Authorization:'Bearer invalid'}})).status,401);
});
