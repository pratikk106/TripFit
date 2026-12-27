import {createClient} from '@supabase/supabase-js';
import {url,publishableKey} from './supabase-config.js';

export const verifier=createClient(url,publishableKey,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
}).auth;

export async function requireLogin(req,res,next){
  res.set('Cache-Control','private, no-store');
  const token=/^Bearer ([^\s]+)$/i.exec(req.get('authorization')||'')?.[1];
  const reject=()=>res.status(401).json({error:'Please sign in to use TripFit.'});
  if(!token)return reject();
  try{
    const {data,error}=await verifier.getUser(token);
    if(error && (!error.status||error.status>=500))throw error;
    if(error||!data.user||data.user.is_anonymous)return reject();
  }catch{
    return res.status(503).json({error:'Sign-in verification unavailable. Please retry.'});
  }
  next();
}
