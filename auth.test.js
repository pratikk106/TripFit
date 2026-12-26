import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {authenticateUser} from './auth.js';

test('signup rejects short passwords before sending a request',async()=>{
  await assert.rejects(authenticateUser({}, {password:'short'},true), /at least 8/);
});

test('signup sends the registration request and waits for confirmation (simulated email service)',async()=>{
  const credentials={email:'test@example.com',password:'demo-only-password'};
  let request;
  const db=createClient('https://example.invalid','test-only',{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(url,options)=>{
      request={url:String(url),body:JSON.parse(options.body)};
      return Response.json({id:'test',email:credentials.email,identities:[]});
    }}
  });
  const {data,error}=await authenticateUser(db.auth,credentials,true);
  assert.equal(error,null);
  assert.equal(new URL(request.url).pathname,'/auth/v1/signup');
  assert.equal(request.body.email,credentials.email);
  assert.equal(request.body.password,credentials.password);
  assert.equal(data.session,null);
  assert.equal(data.user.email,credentials.email);
});
