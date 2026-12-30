'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confetti } from '@/components/today/Confetti';
import Icon from '@/components/ui/Icon';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import { authMessage, blobToDataUrl, dataUrlToBlob, setNext, signInWithProvider, squareJpeg, stepPath, uploadAvatar, useProvider } from '@/lib/account/signin';
import { enablePush, markAsked } from '@/lib/account/push';
import { useStore } from '@/lib/goals/store';
import { inviteUrl } from '@/lib/social';
import { useFoot, type StepProps } from '../OnboardingFlow';
import { Art, Notice } from '../ui';
import GoogleButton from '../GoogleButton';
import Live from '../Live';

/* ── O11 Save your Mylo (877:108139) ───────────────────────────────────── */
function AuthChoices({ next, onError, onEmail }: { next: string; onError: (m: string) => void; onEmail: () => void }) {
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const apple = useProvider('apple');
  const oauth = async (p: 'google' | 'apple') => {
    setBusy(p); onError('');
    try { await signInWithProvider(p, next); } catch (e) { setBusy(null); onError(authMessage(e)); }
  };
  return (
    <>
      <GoogleButton className="si-auth is-google" next={next} disabled={busy !== null} onError={onError} onBusy={b => setBusy(b ? 'google' : null)}>
        <img src="/figma/signin/google.svg" alt="" width={20} height={20} />Continue with Google
      </GoogleButton>
      {apple && <button type="button" className="si-auth is-apple" onClick={() => oauth('apple')} disabled={busy !== null} aria-busy={busy === 'apple' || undefined}>
        <Icon name="signin/i-apple" size={20} />Continue with Apple
      </button>}
      <button type="button" className="si-auth is-email" onClick={onEmail} disabled={busy !== null}>
        <Icon name="signin/i-mail" size={22} />Continue with email
      </button>
    </>
  );
}

export function Save({ ob, leave }: StepProps) {
  const [error, setError] = useState('');
  const next = stepPath('username');
  useFoot({ hidden: true });
  return (
    <>
      <span className="si-ring si-save-ring"><Live w={111} wear="beanie" /></span>
      <p className="si-pill"><span>{ob.myloName}</span><span className="c-2">· Spark</span></p>
      <h1 className="si-title">Save your Mylo</h1>
      <p className="t-body c-2 si-sub">Your goal and streak come with you</p>
      <div className="si-auths">
        <AuthChoices next={next} onError={setError} onEmail={() => { setNext(next); leave('/signin/email'); }} />
        <Notice text={error} />
        <p className="t-body-s c-2 si-have">Already have an account? <Link href="/signin" className="c-ink" onClick={() => setNext(next)}>Sign in</Link></p>
      </div>
      <p className="si-legal">
        By continuing you agree to the <a href="https://www.staymylo.com/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="https://www.staymylo.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
      </p>
    </>
  );
}

/* ── O12 Add a photo (877:108172) ──────────────────────────────────────── */
export function Photo({ ob, update, next }: StepProps) {
  const { user } = useSession();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const photo = ob.photo && ob.photo !== 'mylo' ? ob.photo : null;

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    try { update({ photo: await blobToDataUrl(await squareJpeg(file)) }); } catch (e) { setError(authMessage(e)); }
  };
  const finish = async (usePhoto: string | null) => {
    if (usePhoto && user) {
      setBusy(true); setError('');
      try { await uploadAvatar(user.id, await dataUrlToBlob(usePhoto)); } catch (e) { setBusy(false); setError(authMessage(e)); return; }
    }
    next();
  };
  useFoot({
    label: 'Continue', busy, onClick: () => finish(photo),
    note: `Or use ${ob.myloName} as your photo`, onNote: () => { update({ photo: 'mylo' }); if (user) void supabase().from('profiles').update({ avatar_url: 'mylo' }).eq('id', user.id); finish(null); }
  });

  return (
    <>
      <h1 className="si-title si-title-top">Add a face</h1>
      <p className="t-body c-2 si-sub">So your room knows it is you</p>
      <div className="si-photo">
        <button type="button" className={`si-photo-pick${photo ? ' has-photo' : ''}`} onClick={() => library.current?.click()} aria-label={photo ? 'Change photo' : 'Tap to add'}>
          {photo
            ? <img src={photo} alt="Your photo" />
            : <><Icon name="signin/i-camera" size={44} /><span className="t-body-s">Tap to add</span></>}
        </button>
        <span className="si-photo-mylo"><Live w={52} wear="beanie" face="wink" shadow={false} /></span>
      </div>
      <div className="si-photo-btns">
        <button type="button" className="si-tile-btn" onClick={() => camera.current?.click()}><Icon name="signin/i-camera" size={22} />Take photo</button>
        <button type="button" className="si-tile-btn" onClick={() => library.current?.click()}><Icon name="signin/i-photo" size={22} />From library</button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={library} type="file" accept="image/*" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      <Notice text={error} />
    </>
  );
}

/* ── O13 Nudges (877:108200). The preview is what a nudge looks like; the
   button asks the phone for permission. ─────────────────────────────── */
function NudgePreview({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <div className={`si-push${small ? ' is-small' : ''}`} aria-hidden={small || undefined}>
      <span className="si-push-icon"><Art name="mylo-smile-small" w={small ? 32 : 34} h={small ? 38 : 41} /></span>
      <span className="si-push-text">
        <span className="si-push-top"><span className="si-push-name">{name}</span><span className="si-push-now">now</span></span>
        <span className="si-push-body">A friend just finished gym. Your turn?</span>
      </span>
    </div>
  );
}

/* The phone's own question comes up as the step arrives (the tap that brought
   you here still counts as asking); the button asks again if that was missed. */
export const iphoneNeedsHome = () => typeof window !== 'undefined' && !('Notification' in window) && /iPhone|iPad|iPod/i.test(navigator.userAgent);
export function useAskNudges(done: (on: boolean) => void) {
  const [busy, setBusy] = useState(false), [no, setNo] = useState(false), end = useRef(done), asked = useRef(false);
  useEffect(() => { end.current = done; });
  const ask = useCallback(async () => {
    markAsked(); setBusy(true);
    let r: NotificationPermission | 'none' = 'none';
    try { if ('Notification' in window) r = await Notification.requestPermission(); } catch { /* not supported */ }
    setBusy(false);
    if (r === 'granted') { void enablePush().catch(() => {}); end.current(true); return; }
    if (r === 'denied') setNo(true);
    return r;
  }, []);
  useEffect(() => {
    if (asked.current || !('Notification' in window)) return; asked.current = true;
    if (Notification.permission === 'granted') { const t = setTimeout(() => end.current(true), 0); return () => clearTimeout(t); }
    if (Notification.permission === 'default') setTimeout(() => void ask(), 450);
    else setTimeout(() => setNo(true), 0);
  }, [ask]);
  return { busy, no, ask };
}
export function NudgesView({ name, no }: { name: string; no: boolean }) {
  return (
    <>
      <h1 className="si-title si-title-top">Let {name} nudge you</h1>
      <p className="t-body c-2 si-sub">{iphoneNeedsHome() ? 'On iPhone these work from your home screen. Open Mylo there and it will ask you.' : no ? 'They are off for now. You can turn them on in your phone settings, under Mylo.' : 'Tap Allow, so you hear from your friends and never miss your day.'}</p>
      <div className="si-nudge-art">
        <span className="si-disc si-nudge-disc" />
        <Live w={160} face="wow" className="si-nudge-mylo" />
      </div>
      <div className="si-pushes">
        <NudgePreview name={name} />
        <NudgePreview name={name} small />
      </div>
    </>
  );
}
export function Nudges({ ob, update, next }: StepProps) {
  const go = (on: boolean) => { update({ nudges: on ? 'on' : 'off' }); next(); };
  const { busy, no, ask } = useAskNudges(go), plain = no || iphoneNeedsHome();
  useFoot({ label: plain ? 'Continue' : 'Turn on notifications', busy, onClick: () => (plain ? go(false) : void ask()), note: plain ? undefined : 'Not now', onNote: () => go(false) });
  return <NudgesView name={ob.myloName} no={no} />;
}

/* ── O14 Bring your people (877:108309). The link is the person's own page
   (/friends/add?u=username) once they have an account, ready to add them. ── */
export function People({ next, leave }: StepProps) {
  const { profile } = useSession();
  const [copied, setCopied] = useState(false);
  // Only drawn after hydration (OnboardingStep waits), so window is here.
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const url = profile?.username ? inviteUrl(profile.username) : `${origin}/welcome`;
  const shown = url.replace(/^https?:\/\//, '');
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { /* blocked */ }
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Mylo', url }); } catch { /* closed */ } } else copy();
  };
  useFoot({ label: 'Continue', note: 'You can do this later', onClick: () => next() });
  return (
    <>
      <h1 className="si-title si-title-top">Bring your people</h1>
      <p className="t-body c-2 si-sub">Rooms work best with 2 to 5</p>
      <div className="si-people-art" aria-hidden>
        <span className="si-disc si-people-disc" />
        <Art name="people-mint" w={90} h={108} className="si-people-a" />
        <Live w={120} face="laugh" className="si-people-b" />
        <Art name="people-blue" w={90} h={108} className="si-people-c" />
      </div>
      <div className="si-link">
        <Icon name="signin/i-link" size={22} />
        <span className="si-link-text"><span className="t-body si-link-url">{shown}</span><span className="t-caption c-2">Your invite link</span></span>
        <button type="button" className="si-copy" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <div className="si-share-row">
        <a className="si-tile-btn is-short" href={`https://wa.me/?text=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer"><Icon name="signin/i-chat" size={20} />WhatsApp</a>
        <button type="button" className="si-tile-btn is-short" onClick={share}><Icon name="signin/i-share" size={20} />More</button>
      </div>
      <p className="t-body-s c-2 si-join">Got a code? <button type="button" className="c-ink si-join-link" onClick={() => leave('/rooms/join')}>Join a room</button></p>
    </>
  );
}

/* ── O15 All set (877:108345) → O17, the lead's empty Today. ───────────── */
export function Done({ update, leave }: StepProps) {
  const { name } = useSession();
  const { items } = useStore();
  const goals = items.filter(i => i.kind === 'goal').length;
  useEffect(() => { const a = setTimeout(() => confetti(), 420), b = setTimeout(() => confetti({ x: innerWidth * .25, y: innerHeight * .5 }), 900), c = setTimeout(() => confetti({ x: innerWidth * .75, y: innerHeight * .45 }), 1250); return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); }; }, []);
  useFoot({ label: 'Open Today', onClick: () => { update({ done: true, at: null }); leave('/today', 'tab'); } });
  return (
    <>
      <div className="si-done-art">
        <span className="si-disc si-done-disc" />
        <Live w={220} wear="party" face="laugh" className="si-done-mylo" />
      </div>
      <h1 className="si-title si-done-title">{name ? `You're all set, ${name}` : "You're all set"}</h1>
      <div className="si-chips si-done-chips">
        {goals > 0 && <span className="si-chip is-ink"><Icon name="signin/i-goals" size={18} />{goals} {goals === 1 ? 'goal' : 'goals'}</span>}
        <span className="si-chip is-ink"><Icon name="signin/i-streak" size={18} />Day 1</span>
        <span className="si-chip is-ink"><Icon name="signin/i-sparkle" size={18} />Spark</span>
      </div>
    </>
  );
}
