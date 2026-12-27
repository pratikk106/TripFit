import {createClient} from '@supabase/supabase-js';
import {url,publishableKey} from './supabase-config.js';

export const db=createClient(url,publishableKey,{
  auth:{storage:window.sessionStorage}
});

export async function apiFetch(path,options={}){
  if(!path.startsWith('/api/'))throw Error('Invalid TripFit endpoint');
  const {data:{session}}=await db.auth.getSession();
  if(!session)throw Error('Please sign in again.');
  const headers=new Headers(options.headers);
  headers.set('Authorization','Bearer '+session.access_token);
  const response=await fetch(path,{...options,headers});
  if(response.status===401){
    await db.auth.signOut({scope:'local'});
    throw Error('Please sign in again.');
  }
  return response;
}
