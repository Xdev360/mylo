'use client';

import '@/styles/system.css';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import ScreenHeader from '@/components/ScreenHeader';
import { captureInstall, detectBrowser, detectPlatform, isStandalone, leave, useInstallPrompt, type Browser, type Platform } from '@/lib/system';

/* How to put Mylo on the home screen, for the phone and browser in your hand:
   Safari (new and old), Chrome, Samsung Internet and the rest, or a way out
   when the link was opened inside another app. Where the browser can install
   by itself (Chrome on Android, Edge) it is one button. Onboarding shows the
   same guide just before nudges. <InstallCapture /> keeps the browser's install
   event from the moment the app opens. */

export function InstallCapture() {
  useEffect(() => { captureInstall(); }, []);
  return null;
}

const noop = () => () => {};

/* ── What each browser shows ─────────────────────────────────────────────
   Every step is a picture of the person's own browser with the one thing to
   tap lit up, so nobody has to hunt for it. */
type Scene = { on: 'bar' | 'menu' | 'sheet' | 'add' | 'home'; icon?: string; at?: 'top' | 'bottom'; rows?: string[]; pick?: number };
type StepT = { title: string; sub?: string; scene: Scene };
const DOTS = 'M5 12h.01M12 12h.01M19 12h.01', DOTSV = 'M12 5h.01M12 12h.01M12 19h.01', BARS = 'M4 7h16M4 12h16M4 17h16';
const SHARE = 'M12 15V3M8 7l4-4 4 4M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1';
const PLUS = 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 8.5v7M8.5 12h7';
const iosEnd: StepT[] = [
  { title: 'Tap Add to Home Screen', sub: 'Scroll down the list to find it', scene: { on: 'sheet', rows: ['Copy', 'Add to Reading List', 'Add Bookmark', 'Add to Home Screen'], pick: 3 } },
  { title: 'Tap Add', sub: 'Top right. Leave Open as Web App on', scene: { on: 'add', at: 'top' } }
];
const GUIDES: Record<string, StepT[]> = {
  'ios.safari': [{ title: 'Tap the three dots', sub: 'Next to the address bar', scene: { on: 'bar', at: 'bottom', icon: DOTS } }, { title: 'Tap Share', scene: { on: 'menu', at: 'bottom', rows: ['Share', 'Add to Bookmarks', 'New Tab'], pick: 0 } }, ...iosEnd],
  'ios.safari-old': [{ title: 'Tap the Share button', sub: 'At the bottom of Safari', scene: { on: 'bar', at: 'bottom', icon: SHARE } }, ...iosEnd],
  'ios.chrome': [{ title: 'Tap the Share button', sub: 'At the end of the address bar', scene: { on: 'bar', at: 'top', icon: SHARE } }, ...iosEnd],
  'ios.other': [{ title: 'Open the menu', scene: { on: 'bar', at: 'bottom', icon: BARS } }, { title: 'Tap Share', scene: { on: 'menu', at: 'bottom', rows: ['New Tab', 'Bookmarks', 'Share'], pick: 2 } }, ...iosEnd],
  'android.chrome': [{ title: 'Tap the three dots', sub: 'Top right of Chrome', scene: { on: 'bar', at: 'top', icon: DOTSV } }, { title: 'Tap Add to Home screen', scene: { on: 'menu', at: 'top', rows: ['New tab', 'History', 'Add to Home screen', 'Settings'], pick: 2 } }, { title: 'Tap Install', scene: { on: 'add' } }],
  'android.samsung': [{ title: 'Tap the menu', sub: 'Bottom right', scene: { on: 'bar', at: 'bottom', icon: BARS } }, { title: 'Tap Add page to', scene: { on: 'menu', at: 'bottom', rows: ['Bookmarks', 'Add page to', 'Settings'], pick: 1 } }, { title: 'Choose Home screen, then Add', scene: { on: 'add' } }],
  'android.other': [{ title: 'Open the browser menu', scene: { on: 'bar', at: 'top', icon: DOTSV } }, { title: 'Tap Add to Home screen', sub: 'It can also say Install', scene: { on: 'menu', at: 'top', rows: ['New tab', 'Share', 'Add to Home screen'], pick: 2 } }, { title: 'Tap Add', scene: { on: 'add' } }]
};
const HOME: StepT = { title: 'Open Mylo from there', sub: 'Full screen, like any other app', scene: { on: 'home' } };
const Svg = ({ d, s = 18 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={d.startsWith('M5 12h.01') || d.startsWith('M12 5h.01') ? 4 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const Tapper = () => <span className="ig-tap" aria-hidden />;

/* The little phone. */
function Phone({ scene }: { scene: Scene }) {
  const { on, at = 'bottom', icon = DOTS, rows = [], pick } = scene;
  const page = <div className="ig-page"><img src="/brand/mylo-logo-96.webp?v=20261214" alt="" /><i /><i /><i /></div>;
  const bar = (lit: boolean) => <div className={`ig-bar is-${at}`}><span className="ig-url">app.staymylo.com</span><span className={`ig-btn${lit ? ' is-lit' : ''}`}><Svg d={icon} />{lit && <Tapper />}</span></div>;
  return (
    <div className={`ig-phone on-${on} is-${at}`} aria-hidden>
      <span className="ig-isle" />
      {on === 'home' ? <div className="ig-home">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}<span className="ig-app"><img src="/brand/mylo-logo-192.webp?v=20261214" alt="" /><small>Mylo</small><Tapper /></span></div> : <>
        {page}{on === 'bar' && bar(true)}{on === 'menu' && bar(false)}
        {(on === 'menu' || on === 'sheet') && <div className={`ig-${on} is-${at}`}>{on === 'sheet' && <div className="ig-share"><img src="/brand/mylo-logo-96.webp?v=20261214" alt="" /><span><b>Mylo</b><small>app.staymylo.com</small></span></div>}
          {rows.map((r, i) => <span key={r} className={i === pick ? 'is-lit' : ''}>{r}{/Home/.test(r) && <Svg d={PLUS} s={16} />}{r === 'Share' && <Svg d={SHARE} s={16} />}{i === pick && <Tapper />}</span>)}</div>}
        {on === 'add' && <div className={`ig-add is-${at}`}><img src="/brand/mylo-logo-96.webp?v=20261214" alt="" /><b>Mylo</b><small>app.staymylo.com</small><span className="ig-btn is-lit is-word">{at === 'top' ? 'Add' : 'Install'}<Tapper /></span></div>}
      </>}
    </div>
  );
}

/* The words and the pictures, for /install and for the step in onboarding. */
export function useInstallGuide(platform?: Platform) {
  const detected = useSyncExternalStore(noop, detectPlatform, () => 'other' as Platform);
  const browser = useSyncExternalStore(noop, detectBrowser, () => 'other' as Browser);
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  const { canPrompt, installed, prompt } = useInstallPrompt();
  const [other, setOther] = useState<Platform | null>(null);
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [took, setTook] = useState(false);
  useEffect(() => { captureInstall(); }, []);

  const which = other ?? platform ?? detected;
  const mine = which === detected;
  const key = which === 'ios' ? (!mine ? 'ios.safari' : ['safari', 'safari-old', 'chrome'].includes(browser) ? `ios.${browser}` : browser === 'edge' || browser === 'firefox' ? 'ios.other' : 'ios.safari')
    : which === 'android' ? (!mine ? 'android.chrome' : browser === 'samsung' || browser === 'chrome' ? `android.${browser}` : 'android.other') : 'android.chrome';
  const steps = [...GUIDES[key], HOME];
  const at = Math.min(i, steps.length - 1);
  const done = installed || standalone || took;
  const inapp = mine && browser === 'inapp' && which !== 'other';
  // The pictures walk through on their own until you take over.
  useEffect(() => {
    if (hold || done || which === 'other' || inapp || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setI((at + 1) % steps.length), 3400);
    return () => clearTimeout(t);
  }, [at, hold, done, which, inapp, steps.length]);
  const pick = (n: number) => { setHold(true); setI((n + steps.length) % steps.length); };
  const install = async () => {
    if (busy) return;
    setBusy(true);
    try { if (await prompt() === 'accepted') setTook(true); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText('https://app.staymylo.com'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ } };

  const head = done ? ['Mylo is on your home screen', 'Open it from there from now on.']
    : inapp ? ['Open Mylo in your browser first', `This app has its own small browser, which can\u2019t add Mylo to your home screen.`]
    : which === 'other' ? ['Get Mylo on your phone', 'Open app.staymylo.com on your phone and sign in. Mylo shows you the rest.']
    : canPrompt && mine ? ['Put Mylo on your home screen', 'One tap and it opens like any other app.']
    : ['Put Mylo on your home screen', which === 'ios' ? 'It opens like an app, and your nudges can reach you.' : 'It opens like any other app.'];

  const view = done ? <Phone scene={HOME.scene} />
        : inapp ? <ol className="ig-list"><li><i>1</i>Tap the three dots at the top</li><li><i>2</i>{which === 'ios' ? 'Choose Open in external browser, or Open in Safari' : 'Choose Open in Chrome, or Open in browser'}</li><li><i>3</i>Come back to this page there</li></ol>
        : canPrompt && mine ? <Phone scene={HOME.scene} />
        : which === 'other' ? <Phone scene={HOME.scene} />
        : <section className="ig-stage" aria-roledescription="carousel" aria-label="How to add Mylo" onPointerDown={() => setHold(true)}>
            <Phone key={`${key}${at}`} scene={steps[at].scene} />
            <div className="ig-words" key={at} aria-live={hold ? 'polite' : 'off'}><small>Step {at + 1} of {steps.length}</small><h2>{steps[at].title}</h2><p>{steps[at].sub ?? '\u00a0'}</p></div>
            <div className="ig-nav">
              <button type="button" aria-label="Step before" onClick={() => pick(at - 1)}><Svg d="m15 18-6-6 6-6" s={20} /></button>
              <span>{steps.map((s, n) => <button key={s.title} type="button" aria-label={`Step ${n + 1}: ${s.title}`} aria-current={n === at ? 'step' : undefined} onClick={() => pick(n)}><i /></button>)}</span>
              <button type="button" aria-label="Next step" onClick={() => pick(at + 1)}><Svg d="m9 18 6-6-6-6" s={20} /></button>
            </div>
          </section>;
  const flip = () => { setI(0); setHold(false); setOther(which === 'ios' ? 'android' : 'ios'); };
  return { title: head[0], line: head[1], view, done, inapp, which, oneTap: canPrompt && mine, busy, install, copy, copied, flip };
}

export default function InstallGuide({ platform }: { platform?: Platform }) {
  const router = useRouter();
  const g = useInstallGuide(platform);
  const back = () => leave(router, '/settings');
  return (
    <main className="screen on-desk sys-screen ig">
      <ScreenHeader fallback="/settings" />
      <div className="ig-head"><h1>{g.title}</h1><p>{g.line}</p></div>
      {g.view}
      <div className="sys-actions ig-acts">
        {g.done ? <button type="button" className="sys-btn" onClick={back}>Done</button>
          : g.inapp || g.which === 'other' ? <button type="button" className="sys-btn" onClick={g.copy}>{g.copied ? 'Copied' : 'Copy the link'}</button>
          : g.oneTap ? <button type="button" className="sys-btn" onClick={() => void g.install()} disabled={g.busy}>Install Mylo</button>
          : <button type="button" className="sys-btn" onClick={back}>Got it</button>}
        {!g.done && !g.inapp && <button type="button" className="ig-later" onClick={g.flip}>{g.which === 'ios' ? 'Show me Android' : 'Show me iPhone'}</button>}
      </div>
    </main>
  );
}

/* A small card on Today for people still using Mylo in the browser on a
   phone: one tap to the install steps, or put away for a week. */
const NUDGE = 'mylo.install.nudge.until';
export function InstallNudge() {
  const platform = useSyncExternalStore(noop, detectPlatform, () => 'other' as Platform);
  const standalone = useSyncExternalStore(noop, isStandalone, () => true);
  const [hidden, setHidden] = useState(true);
  useEffect(() => { const t = setTimeout(() => { try { setHidden(Number(localStorage.getItem(NUDGE) || 0) > Date.now()); } catch { setHidden(false); } }, 0); return () => clearTimeout(t); }, []);
  if (hidden || standalone || platform === 'other') return null;
  const away = () => { setHidden(true); try { localStorage.setItem(NUDGE, String(Date.now() + 7 * 864e5)); } catch { /* blocked */ } };
  return (
    <div className="sys-nudge" role="note">
      <img src="/brand/mylo-logo-96.webp?v=20261214" alt="" width={40} height={40} />
      <span className="sys-nudge-text"><span className="sys-nudge-title">Get Mylo on your home screen</span><span className="sys-nudge-sub">Opens like an app{platform === 'ios' ? ', and turns on nudges' : ''}</span></span>
      <a className="sys-nudge-btn" href="/install">Add</a>
      <button type="button" className="sys-nudge-x" aria-label="Not now" onClick={away}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </div>
  );
}
