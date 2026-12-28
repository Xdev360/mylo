'use client';

import { markSettled } from './settled';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';
import { useStore, type Item } from './store';
import { useJournal, useMetaStore, type Entry, type Meta } from './goals';
import { todayIso } from './dates';
import { refreshLocal } from './local';

/* Tasks, goals, journal and rewards, saved to the account.

   The screens keep reading and writing the device copy exactly as before, so
   the app stays instant and works offline. This file keeps that copy and the
   account's copy (tables app_items and app_state) the same:

   - Signing in on a device that already has things: they are added to the
     account. Signing in on an empty device: the account's things arrive.
   - After that, whatever changed here since the last sync is sent, and
     whatever changed elsewhere is brought in. If the same thing changed in
     both places, this device's version is kept.
   - A device that last synced a different account takes that account's copy
     instead of mixing two people's things.

   Sharing: an item whose details say "share with my room" (meta.room) is
   marked shared, and room_shared_items() lets the people in a room read
   those, and only those. */

const SYNC_KEY = 'mylo.sync.v1';
const REWARDS_KEY = 'mylo.rewards.state.v1';
type Row = { id: string; item: Item; meta: Meta; deleted: boolean; updated_at: string };
type Saved = { uid: string; snap: Record<string, string>; state?: string };

// Key order must not matter: the database hands objects back with their keys sorted.
const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().filter(k => (v as Record<string, unknown>)[k] !== undefined).map(k => [k, stable((v as Record<string, unknown>)[k])])) : v;
const hash = (v: unknown) => { const s = JSON.stringify(stable(v)); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; };
const readSaved = (): Saved | null => { try { return JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null'); } catch { return null; } };
const writeSaved = (s: Saved) => { try { localStorage.setItem(SYNC_KEY, JSON.stringify(s)); } catch { /* blocked */ } };
const readRewards = () => { try { return JSON.parse(localStorage.getItem(REWARDS_KEY) ?? '{}'); } catch { return {}; } };

type Rw = { seenBadges?: string[]; lastLevel?: number; opened?: { week: string; seen?: boolean }[]; cards?: Record<string, number>; firstEgg?: boolean; [k: string]: unknown };
function mergeRewards(here: Rw, there: Rw): Rw {
  const out: Rw = { ...here };
  out.seenBadges = [...new Set([...(here.seenBadges ?? []), ...(there.seenBadges ?? [])])];
  out.lastLevel = Math.max(here.lastLevel ?? 1, there.lastLevel ?? 1);
  const weeks = new Map((here.opened ?? []).map(o => [o.week, o]));
  for (const o of there.opened ?? []) { const h = weeks.get(o.week); weeks.set(o.week, h ? { ...h, seen: !!(h.seen || o.seen) } : o); }
  out.opened = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week));
  if (there.firstEgg) out.firstEgg = true;
  return out;
}

export default function Sync() {
  const { user } = useSession();
  const uid = user?.id ?? null;
  const { items, ready, replace } = useStore();
  const [metaAll, setMeta] = useMetaStore();
  const [journal, setJournal] = useJournal();
  const live = useRef({ items, metaAll, journal });
  useEffect(() => { live.current = { items, metaAll, journal }; }, [items, metaAll, journal]);
  const replaceRef = useRef(replace);
  useEffect(() => { replaceRef.current = replace; }, [replace]);
  const runRef = useRef<(pull: boolean) => Promise<void>>(async () => {});
  const busy = useRef(false);
  const again = useRef(false);
  const pulledAt = useRef(0);

  const run = useCallback(async (pull: boolean) => {
    if (!uid || !ready) return;
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    try {
      const sb = supabase();
      let saved = readSaved();
      const foreign = !!saved && saved.uid !== uid;       // this device last held someone else's things
      if (!saved || foreign) saved = { uid, snap: {} };
      let { items: mine, metaAll: metas, journal: jr } = live.current;
      if (foreign) { mine = []; metas = {}; jr = {}; }

      if (pull || foreign) {
        const [{ data: rows, error }, { data: st, error: stError }] = await Promise.all([
          sb.from('app_items').select('id,item,meta,deleted,updated_at').eq('user_id', uid),
          sb.from('app_state').select('journal,rewards,updated_at').eq('user_id', uid).maybeSingle()
        ]);
        // Half an answer is no answer: carrying on would send this phone's empty
        // rewards and journal over the account's real ones.
        if (error || stError) throw error ?? stError;
        pulledAt.current = Date.now();
        // Read this device's things again now the account has answered: a tick
        // made while the answer was on its way (say, after a proof photo on a
        // slow line) must not be put back to how it was.
        if (!foreign) ({ items: mine, metaAll: metas, journal: jr } = live.current);
        const server = new Map((rows ?? []).map(r => [r.id, r as Row]));
        const local = new Map(mine.map(i => [i.id, i]));
        const nextItems: Item[] = []; const nextMeta: Record<string, Meta> = { ...metas };
        const snap = { ...saved.snap };
        // Things here: keep them when they are new or changed here, else take the account's.
        for (const i of mine) {
          const r = server.get(i.id); const h = hash([i, metas[i.id] ?? {}]);
          const dirty = saved.snap[i.id] !== h;
          if (!r || dirty) { nextItems.push(i); continue; }
          if (r.deleted) { delete nextMeta[i.id]; delete snap[i.id]; continue; }
          nextItems.push(r.item); nextMeta[i.id] = r.meta ?? {}; snap[i.id] = hash([r.item, r.meta ?? {}]);
        }
        // Things only on the account: new from another device, unless removed here since.
        for (const [id, r] of server) {
          if (local.has(id) || r.deleted) continue;
          if (saved.snap[id]) continue;                     // removed here; the push below tells the account
          nextItems.push(r.item); nextMeta[id] = r.meta ?? {}; snap[id] = hash([r.item, r.meta ?? {}]);
        }
        saved = { ...saved, snap };
        if (hash(nextItems) !== hash(mine)) { replaceRef.current(nextItems); mine = nextItems; }
        if (hash(nextMeta) !== hash(metas)) { setMeta(nextMeta); metas = nextMeta; }
        // Journal and rewards: one row. Changed here since the last sync, send; else take the account's.
        // First sync on this device: the account is the truth, and anything made
        // here before it answered is added on top. Never the other way round.
        if (st && !foreign && saved.state === undefined) {
          const here = readRewards();
          const j2 = { ...((st.journal ?? {}) as Record<string, Entry>), ...jr };
          if (hash(j2) !== hash(jr)) { setJournal(j2); jr = j2; }
          const r2 = Object.keys(st.rewards ?? {}).length ? mergeRewards({ ...here, ...st.rewards }, here) : here;
          if (hash(r2) !== hash(here)) { try { localStorage.setItem(REWARDS_KEY, JSON.stringify(r2)); } catch { /* blocked */ } refreshLocal(); }
        }
        const localState = { journal: jr, rewards: readRewards() };
        const lh = hash(localState);
        const sv = st ? { journal: (st.journal ?? {}) as Record<string, Entry>, rewards: st.rewards ?? {} } : null;
        if (sv && (foreign || saved.state === lh || (saved.state === undefined && lh === hash({ journal: {}, rewards: {} })))) {
          if (hash(sv) !== lh) {
            setJournal(sv.journal); jr = sv.journal;
            const before = JSON.stringify(readRewards());
            try { localStorage.setItem(REWARDS_KEY, JSON.stringify(sv.rewards)); } catch { /* blocked */ }
            saved.state = hash(sv); writeSaved(saved);
            if (JSON.stringify(sv.rewards) !== before) refreshLocal();   // every screen reads the one shared copy
          }
          saved.state = hash(sv);
        } else if (sv && sv.rewards && Object.keys(sv.rewards).length) {
          // Changed on both: keep this device's, plus what the account already
          // knows was seen or earned, so a popup closed on one device never
          // comes back on another.
          const merged = mergeRewards(readRewards(), sv.rewards);
          const before = JSON.stringify(readRewards());
          if (JSON.stringify(merged) !== before) {
            try { localStorage.setItem(REWARDS_KEY, JSON.stringify(merged)); } catch { /* blocked */ }
            refreshLocal();
          }
        }
        live.current = { items: mine, metaAll: metas, journal: jr };
        markSettled(uid);
      }

      // Send what changed here.
      const snap = { ...saved.snap }; const up: Record<string, unknown>[] = []; const now = new Date().toISOString();
      const have = new Set(mine.map(i => i.id));
      for (const i of mine) {
        const m = metas[i.id] ?? {}; const h = hash([i, m]);
        if (snap[i.id] === h) continue;
        up.push({ user_id: uid, id: i.id, item: i, meta: m, shared: !!m.room && !m.hidden, deleted: false, updated_at: now }); snap[i.id] = h;
      }
      for (const id of Object.keys(snap)) if (!have.has(id)) { up.push({ user_id: uid, id, item: {}, meta: {}, shared: false, deleted: true, updated_at: now }); delete snap[id]; }
      for (let i = 0; i < up.length; i += 200) { const { error } = await sb.from('app_items').upsert(up.slice(i, i + 200)); if (error) throw error; }
      const localState = { journal: jr, rewards: readRewards() }; const lh = hash(localState);
      if (saved.state !== lh) {
        const { error } = await sb.from('app_state').upsert({ user_id: uid, journal: localState.journal, rewards: localState.rewards, updated_at: now });
        if (error) throw error;
      }
      writeSaved({ uid, snap, state: lh });
    } catch { /* offline or the tables are not there yet: the device copy carries on, and the next change tries again */ }
    finally { busy.current = false; if (again.current) { again.current = false; void runRef.current(false); } }
  }, [uid, ready, setMeta, setJournal]);
  useEffect(() => { runRef.current = run; }, [run]);

  // Signing in, and coming back to the app: bring in what changed elsewhere.
  useEffect(() => { void run(true); }, [run]);
  // Pull to refresh asks for the account again, then says when it has it.
  useEffect(() => {
    const pull = () => { void runRef.current(true).finally(() => window.dispatchEvent(new Event('mylo:refreshed'))); };
    window.addEventListener('mylo:refresh', pull);
    return () => window.removeEventListener('mylo:refresh', pull);
  }, []);
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible' && Date.now() - pulledAt.current > 30_000) void run(true); };
    document.addEventListener('visibilitychange', back); window.addEventListener('focus', back);
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
  }, [run]);
  // Any change here: send it shortly after.
  useEffect(() => {
    if (!uid || !ready) return;
    const t = setTimeout(() => void run(false), 1200);
    return () => clearTimeout(t);
  }, [items, metaAll, journal, uid, ready, run]);
  // Rewards live in their own key; look once a minute and when the tab hides.
  useEffect(() => {
    if (!uid) return;
    const t = setInterval(() => void run(false), 60_000);
    const hide = () => { if (document.visibilityState === 'hidden') void run(false); };
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide); };
  }, [uid, run]);

  return null;
}

/* ── What a room shares ─────────────────────────────────────────────────── */
export type SharedThing = { userId: string; id: string; title: string; kind: Item['kind']; done: boolean; daily: boolean };
export function useRoomShared(roomId: string | null | undefined) {
  const { user } = useSession();
  const [things, setThings] = useState<SharedThing[] | null>(null);
  useEffect(() => {
    if (!roomId || !user) return;
    let off = false;
    const load = async () => {
      const { data, error } = await supabase().rpc('room_shared_items', { p_room_id: roomId });
      if (off || error) return;
      const today = todayIso();
      setThings(((data ?? []) as { user_id: string; id: string; item: Item; meta: Meta }[]).map(r => {
        const daily = (r.meta?.repeat ?? (r.item.kind === 'system' ? 'daily' : 'once')) !== 'once';
        return { userId: r.user_id, id: r.id, title: r.meta?.title ?? r.item.title, kind: r.item.kind, daily, done: daily ? (r.meta?.log ?? []).includes(today) : !!r.item.done };
      }));
    };
    void load();
    const t = setInterval(load, 45_000);
    return () => { off = true; clearInterval(t); };
  }, [roomId, user]);
  return things;
}
