'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { useSession } from '@/lib/account/session';
import { USERNAME_RULE, cleanUsername, usernameProblem, usernameTaken, useProfile } from '@/lib/account/profile';
import { useFoot, type StepProps } from '../OnboardingFlow';
import { Notice } from '../ui';

/* Pick a username, right after the account is made. Sign-up gives everyone
   a stand-in made from their email; nothing is filled in here, so the name
   is one they chose. Used as an onboarding step and on /setup/username for
   accounts that never picked one. */
export function useUsernameForm() {
  const { user } = useSession();
  const { save, profile } = useProfile();
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const u = cleanUsername(value);
  const problem = usernameProblem(value);

  useEffect(() => {
    if (!u || problem) { const t = setTimeout(() => setState('idle'), 0); return () => clearTimeout(t); }
    let live = true;
    const t = setTimeout(async () => {
      setState('checking');
      const taken = await usernameTaken(u, user?.id ?? null);
      if (live) setState(taken ? 'taken' : 'free');
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [u, problem, user?.id]);

  const ok = !!u && !problem && state !== 'taken' && state !== 'checking';
  const submit = async () => {
    if (!ok || busy) return false;
    setBusy(true); setError('');
    try {
      await save({ username: u, ...(name.trim() ? { name: name.trim() } : {}) });
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save that. Try again.'); return false; }
    finally { setBusy(false); }
  };
  const hint = problem || (state === 'taken' ? 'Someone already has that one' : state === 'free' ? `@${u} is yours` : state === 'checking' ? 'Checking…' : USERNAME_RULE);
  const fields = (
    <div className="si-uname">
      <label className="si-field">
        <span>Your name</span>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={40} autoComplete="name" placeholder={profile.name || 'What friends call you'} enterKeyHint="next" />
      </label>
      <label className={`si-field${state === 'taken' || problem ? ' is-bad' : state === 'free' ? ' is-good' : ''}`}>
        <span>Username</span>
        <span className="si-uname-row">
          <span className="si-uname-at">@</span>
          <input value={value} onChange={e => setValue(e.target.value.replace(/\s/g, '').toLowerCase())} maxLength={20} autoFocus
                 autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" placeholder="yourname" enterKeyHint="done"
                 onKeyDown={e => { if (e.key === 'Enter') void submit(); }} />
          {state === 'free' && <Icon name="signin/i-circle-check" size={20} className="si-uname-ok" />}
        </span>
      </label>
      <p className={`si-uname-hint${state === 'taken' || problem ? ' is-bad' : state === 'free' ? ' is-good' : ''}`} role="status">{hint}</p>
      <Notice text={error} />
    </div>
  );
  return { fields, ok, busy, submit };
}

export function Username({ next }: StepProps) {
  const f = useUsernameForm();
  useFoot({ label: 'Continue', disabled: !f.ok, busy: f.busy, onClick: async () => { if (await f.submit()) next(); } });
  return (
    <>
      <h1 className="si-title si-title-top">Pick your username</h1>
      <p className="t-body c-2 si-sub">Friends find you and add you with it</p>
      {f.fields}
    </>
  );
}
