'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { supabase } from '@/lib/account/supabase';
import { authMessage, signInWithProvider } from '@/lib/account/signin';

/* Continue with Google, through Google's own sign-in. Google's window then
   says it is signing you in to app.staymylo.com, instead of showing the
   Supabase address the old redirect went through. Our own button stays on
   screen; Google's button sits invisibly on top of it and takes the tap.
   Inside the phone app Google does not allow its own button, so there (and
   if Google's script cannot load) the tap falls back to the redirect.
   On an iPhone or iPad it always redirects: opened from the home screen icon
   or inside another app, Google's window loses the page that opened it and
   stays white after you pick an account. The page itself going to Google and
   back has no second window to lose. */
const CLIENT_ID = '535245596123-8iigjlr7cpq7esebngti7k4nebo5pph3.apps.googleusercontent.com';

type GsiId = {
  initialize: (o: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global { interface Window { google?: { accounts?: { id?: GsiId } }; Capacitor?: { isNativePlatform?: () => boolean } } }

const apple = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const standalone = () => typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches;

let loading: Promise<GsiId | null> | null = null;
function loadGsi(): Promise<GsiId | null> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise(res => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(window.google?.accounts?.id ?? null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
    window.setTimeout(() => res(window.google?.accounts?.id ?? null), 8000);
  });
  return loading;
}

async function sha256hex(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export default function GoogleButton({ className, next, disabled, onBusy, onError, onDone, children }: {
  className: string; next: string; disabled?: boolean;
  onBusy?: (b: boolean) => void; onError: (m: string) => void; onDone?: () => void; children: ReactNode;
}) {
  const wrap = useRef<HTMLSpanElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  const cbs = useRef({ next, onBusy, onError, onDone });
  useEffect(() => { cbs.current = { next, onBusy, onError, onDone }; }, [next, onBusy, onError, onDone]);

  useEffect(() => {
    if (window.Capacitor?.isNativePlatform?.() || apple() || standalone()) return;
    let gone = false;
    (async () => {
      const gsi = await loadGsi();
      if (!gsi || gone || !slot.current || !wrap.current) return;
      const raw = crypto.randomUUID() + crypto.randomUUID();
      gsi.initialize({
        client_id: CLIENT_ID,
        nonce: await sha256hex(raw),
        ux_mode: 'popup',
        auto_select: false,
        context: 'signin',
        callback: async ({ credential }: { credential: string }) => {
          const c = cbs.current;
          c.onBusy?.(true);
          const { error } = await supabase().auth.signInWithIdToken({ provider: 'google', token: credential, nonce: raw });
          if (error) { c.onBusy?.(false); c.onError(authMessage(error)); return; }
          if (c.onDone) c.onDone(); else window.location.assign(c.next);
        }
      });
      const w = Math.min(400, Math.max(200, Math.round(wrap.current.offsetWidth)));
      gsi.renderButton(slot.current, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: w });
      ready.current = true;
    })();
    return () => { gone = true; };
  }, []);

  // Without Google's button (phone app, or the script blocked) our button redirects as before.
  const fallback = async () => {
    if (ready.current) return;
    onBusy?.(true); onError('');
    try { await signInWithProvider('google', next); } catch (e) { onBusy?.(false); onError(authMessage(e)); }
  };

  return (
    <span ref={wrap} className="si-gwrap">
      <button type="button" className={className} onClick={fallback} disabled={disabled}>{children}</button>
      <div ref={slot} className="si-gslot" aria-hidden={false} style={disabled ? { pointerEvents: 'none' } : undefined} />
    </span>
  );
}
