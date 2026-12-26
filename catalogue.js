import { url, publishableKey } from './supabase-config.js';

let cache;
let pending;
export async function readCatalogue(fallback) {
  if (cache?.until > Date.now()) return cache;
  if (!pending) pending = load(fallback).finally(() => { pending = null; });
  return pending;
}

async function load(fallback) {
  try {
    const response = await fetch(url + '/rest/v1/destination?select=*,attractions:attraction(*)&attractions.order=id.asc', {
      headers: { apikey: publishableKey }, signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!rows.length) throw Error('Empty catalogue');
    cache = { records: new Map(rows.map(row=>[row.name,row])), source:'supabase', until:Date.now()+60000 };
  } catch (error) {
    console.warn('Using bundled catalogue:',error.message);
    cache = { records: fallback, source:'bundled', until:Date.now()+15000 };
  }
  return cache;
}
