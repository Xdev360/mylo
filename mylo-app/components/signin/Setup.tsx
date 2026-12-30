'use client';
import '@/styles/world.css';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LookEditor } from '@/components/world/Customise';
import { useSession } from '@/lib/account/session';
import { useLook, type Look } from '@/lib/mylo';
import { shouldAsk } from '@/lib/account/push';
import { NudgesView, iphoneNeedsHome, useAskNudges } from './steps/Finish';
import { useUsernameForm } from './steps/Username';
import { Cta, Foot, Screen } from './ui';

/* For accounts made outside onboarding (Google from the sign-in screen, or
   older ones): pick a username, then make your Mylo, then notifications, then on to the app. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/setup') ? n : '/today');

export function SetupUsername() {
  const router = useRouter();
  const q = useSearchParams();
  const { session, loading } = useSession();
  const f = useUsernameForm();
  const then = safeNext(q.get('next'));
  useEffect(() => { if (!loading && !session) router.replace('/signin'); }, [loading, session, router]);
  return (
    <Screen className="si-setup">
      <h1 className="si-title si-title-top">Pick your username</h1>
      <p className="t-body c-2 si-sub">Friends find you and add you with it</p>
      {f.fields}
      <Foot>
        <Cta busy={f.busy} disabled={!f.ok} onClick={async () => { if (await f.submit()) router.replace(`/setup/look?next=${encodeURIComponent(then)}`); }}>Continue</Cta>
      </Foot>
    </Screen>
  );
}

export function SetupLook() {
  const router = useRouter();
  const q = useSearchParams();
  const [saved, setSaved] = useLook();
  const [draft, setDraft] = useState<Look>(saved);
  const then = safeNext(q.get('next'));
  const done = (keep: boolean) => { if (keep) setSaved({ ...draft, name: draft.name.trim() || 'Mylo' }); router.replace(shouldAsk() || iphoneNeedsHome() ? `/setup/nudges?next=${encodeURIComponent(then)}` : then); };
  return (
    <Screen className="si-setup">
      <h1 className="si-title si-title-top">Make your Mylo</h1>
      <p className="t-body c-2 si-sub">Pick how {draft.name || 'Mylo'} looks. You can change it any time.</p>
      <LookEditor draft={draft} setDraft={setDraft} />
      <Foot note="Not now" onNote={() => done(false)}>
        <Cta onClick={() => done(true)}>Save my Mylo</Cta>
      </Foot>
    </Screen>
  );
}

export function SetupNudges() {
  const router = useRouter(), then = safeNext(useSearchParams().get('next')), [look] = useLook();
  const go = () => router.replace(then), { busy, no, ask } = useAskNudges(go), plain = no || iphoneNeedsHome();
  return (
    <Screen className="si-setup">
      <NudgesView name={look.name || 'Mylo'} no={no} />
      <Foot note={plain ? undefined : 'Not now'} onNote={go}>
        <Cta busy={busy} onClick={() => (plain ? go() : void ask())}>{plain ? 'Continue' : 'Turn on notifications'}</Cta>
      </Foot>
    </Screen>
  );
}
