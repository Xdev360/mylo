'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Face } from '@/components/home3d/PlayFace';
import { L, buzz, sound } from '@/components/home3d/kit';
import { useSharedLook } from '@/components/home3d/useLook3d';
import Sheet from '@/components/ui/Sheet';
import { todayIso } from '@/lib/core/dates';
import { ranked, useBoard } from '@/lib/goals/day-circle';
import type { Look } from '@/lib/mylo/data';
import { respondDare, useDares } from '@/lib/social/dares';

/* One small card, at most one a day, once the morning hello has gone: a dare
   somebody sent you, or on a Sunday how the week went with your friends. */
const KEY = 'mylo.cards.v1', OVER = '.gb-veil, .tour, .sheet-root.is-open, .mx.is-pop';
type Seen = { day?: string; dares?: string[]; week?: string };
const get = (): Seen => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { return {}; } };
const put = (s: Seen) => { try { localStorage.setItem(KEY, JSON.stringify({ ...get(), ...s })); } catch { /* private mode */ } };

export default function LittleCards() {
  const router = useRouter(), me = L(useSharedLook()), { dares, ready } = useDares(), board = useBoard('week', null), [show, setShow] = useState<'' | 'dare' | 'week'>(''), [open, setOpen] = useState(false), [pick, setPick] = useState<(typeof dares)[number] | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(false);
  const waiting = dares.find(d => d.status === 'offered' && d.from), crew = ranked((board ?? []).filter(p => p.done > 0)).slice(0, 4), sunday = new Date().getDay() === 0, some = crew.length > 1 && crew.some(p => p.me);
  useEffect(() => {
    if (!ready || show) return; let clear = 0;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || document.querySelector(OVER)) { clear = 0; return; } if (++clear < 5) return; clearInterval(t);
      const s = get(), today = todayIso(); if (s.day === today) return;
      if (waiting && !s.dares?.includes(waiting.id)) { put({ day: today, dares: [...(s.dares ?? []), waiting.id].slice(-30) }); setPick(waiting); setShow('dare'); }
      else if (sunday && some && s.week !== today) { put({ day: today, week: today }); setShow('week'); } else return;
      setOpen(true); sound.say('paper');
    }, 1000);
    return () => clearInterval(t);
  }, [ready, show, waiting, sunday, some]);
  const answer = async (yes: boolean) => { if (!pick) return; setBusy(true); setBad(false); const r = await respondDare(pick.id, yes ? 'accept' : 'decline'); setBusy(false); if (r === 'error') { setBad(true); return; } if (yes) { sound.say('win'); buzz(14); } setOpen(false); };
  const top = crew[0], won = top?.me;
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={show === 'dare' ? `${pick?.from} dares you` : won ? 'You did the most this week' : `${top?.name.split(' ')[0] ?? ''} did the most this week`} sub={show === 'dare' ? `You have ${pick?.hours ?? 24} hours once you say yes.` : 'Tasks done since Monday.'}>
      {show === 'dare' && pick && <div className="lc"><span className="lc-duo"><Face look={me} face="wow" size={120} /></span><p className="lc-big">{pick.title}</p>{bad && <p role="alert">That did not go through. Try again.</p>}
        <div className="lc-two"><button type="button" className="lc-btn" disabled={busy} onClick={() => void answer(false)}>Not today</button><button type="button" className="lc-btn is-go" disabled={busy} onClick={() => void answer(true)}>I’ll take it</button></div></div>}
      {show === 'week' && <div className="lc"><div className="lc-bars">{crew.map((p, i) => <div key={p.id} style={{ ['--n' as string]: Math.max(.34, p.done / top.done), ['--i' as string]: i }}><Face look={L(p.me ? me : (p.look as Partial<Look>) ?? {})} face={i ? 'smile' : 'laugh'} size={62} /><i><b>{p.done}</b></i><span>{p.me ? 'You' : p.name.split(' ')[0]}</span></div>)}</div>
        <div className="lc-two"><button type="button" className="lc-btn" onClick={() => setOpen(false)}>Done</button><button type="button" className="lc-btn is-go" onClick={() => { setOpen(false); router.push('/leaderboard'); }}>See everyone</button></div></div>}
    </Sheet>
  );
}
