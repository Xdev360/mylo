'use client';

import { useEffect } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';
import { usePrefs, type Prefs } from './system';

/* Push: notifications that reach the phone when Mylo is closed.

   Once notifications are allowed and you are signed in, this phone subscribes
   with the server's public key (push_public_key) and saves the subscription
   (push_subscriptions) with your time zone and which reminders you want. The
   database then sends a push for new messages, friend requests, likes and
   comments, and tasks whose time has come (see the push edge function).

   On iPhone this works once Mylo is added to the Home Screen (iOS 16.4 on). */

export const PUSH_ON = 'mylo.push.on';
const b64ToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const b64u = (b: ArrayBuffer | null) => b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function enablePush(prefs?: Prefs['reminders']): Promise<'on' | 'off' | 'unsupported' | 'denied' | 'signed-out'> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const sb = supabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return 'signed-out';
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { data: key } = await sb.rpc('push_public_key');
  if (!key) return 'off';
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with an older server key is refused by the phone's
  // push service, so start a fresh one whenever the key has changed.
  if (sub && b64u(sub.options.applicationServerKey) !== key) {
    await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key as string) });
  const { error } = await sb.from('push_subscriptions').upsert({
    endpoint: sub.endpoint, user_id: u.user.id,
    p256dh: b64u(sub.getKey('p256dh')), auth: b64u(sub.getKey('auth')),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos',
    prefs: prefs ?? {}
  });
  if (error) return 'off';
  try { localStorage.setItem(PUSH_ON, '1'); } catch { /* blocked */ }
  return 'on';
}

export async function disablePush() {
  try { localStorage.removeItem(PUSH_ON); } catch { /* blocked */ }
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase().from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe().catch(() => {});
}

/* Keeps this phone's subscription saved and its reminder choices current. */
export function PushKeeper() {
  const { user } = useSession();
  const [prefs] = usePrefs();
  const key = JSON.stringify(prefs.reminders);
  useEffect(() => {
    if (!user || !pushSupported()) return;
    const run = () => { if (Notification.permission === 'granted') void enablePush(JSON.parse(key)).catch(() => {}); };
    const t = setTimeout(run, 1500);
    // Allowed later (the primer, onboarding, the browser's own prompt): subscribe then.
    let perm: PermissionStatus | null = null;
    navigator.permissions?.query({ name: 'notifications' as PermissionName }).then(p => { perm = p; p.onchange = run; }).catch(() => {});
    return () => { clearTimeout(t); if (perm) perm.onchange = null; };
  }, [user, key]);
  return null;
}
