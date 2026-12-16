'use client';

import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';

/* Names you save people as, like contacts on your phone: only you see them,
   and they replace the person's own name everywhere in your Mylo. Kept on the
   device for speed and in your account so every phone shows the same. */
const KEY = 'mylo.nicknames.v1';
let names: Record<string, string> = {};
if (typeof window !== 'undefined') { try { names = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { names = {}; } }
const subs = new Set<() => void>();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(names)); } catch { /* full */ } subs.forEach(f => f()); };

export const nick = (id?: string | null) => (id ? names[id] || '' : '');

export async function loadNicknames() {
  try {
    const { data, error } = await supabase().from('contact_names').select('target,name');
    if (error) return;
    const next = Object.fromEntries(((data ?? []) as { target: string; name: string }[]).map(r => [r.target, r.name]));
    if (JSON.stringify(next) === JSON.stringify(names)) return;
    names = next; save();
  } catch { /* offline: the device copy stays */ }
}

export async function setNickname(id: string, name: string) {
  const n = name.trim().slice(0, 40);
  if (n) names = { ...names, [id]: n }; else { const { [id]: _gone, ...rest } = names; void _gone; names = rest; }
  save();
  try {
    const sb = supabase();
    if (n) await sb.from('contact_names').upsert({ target: id, name: n }, { onConflict: 'owner,target' });
    else await sb.from('contact_names').delete().eq('target', id);
  } catch { /* kept on this phone */ }
}

const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useNickname = (id?: string | null) => useSyncExternalStore(sub, () => nick(id), () => '');
export const onNicknames = sub;
