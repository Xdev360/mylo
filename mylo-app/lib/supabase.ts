import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/* The Mylo Supabase project, the same one the current app and the website
   use, with its publishable key (js/config.js ships the same pair). Row level
   security decides what a signed-in person can read and write. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://bjenyxrxbfgphnbncnwv.supabase.co';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqZW55eHJ4YmZncGhuYm5jbnd2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ3ODg2MjksImV4cCI6MjEwMDM2NDYyOX0.hDr4ehJO_tZo7VXYh3Njfm6Ig0rDlYBDtDWasOecfmM';

/* Several parts of a screen often ask for the same thing in the same moment.
   While one identical read is on its way the others share its answer. Any
   write ends that at once, so nothing read after a change is ever older. */
const going = new Map<string, Promise<Response>>();
const once: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  if (method !== 'GET') { going.clear(); return fetch(input, init); }
  if (init?.signal || !url.includes('/rest/v1/')) return fetch(input, init);
  const h = new Headers(init?.headers);
  const key = `${url} ${h.get('authorization')} ${h.get('accept')} ${h.get('range')} ${h.get('prefer')}`;
  let p = going.get(key);
  if (!p) { p = fetch(input, init); going.set(key, p); const done = () => { if (going.get(key) === p) going.delete(key); }; p.then(done, done); }
  return (await p).clone();
};

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true }, global: { fetch: once } });
  return client;
}
