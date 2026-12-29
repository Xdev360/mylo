'use client';

import '@/styles/store.css';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ME, errText, firstName, isAdmin, type Room, type Sub } from '@/lib/rooms';
import { Avatar } from '@/components/rooms/ui';
import Sheet from '@/components/ui/Sheet';
import Orbit from '@/components/motion/Orbit';
import Flip from '@/components/motion/Flip';
import Count from '@/components/motion/Count';
import { tap } from '@/lib/core/spring';
import { gate, useKnown, useTester } from '@/lib/apps';
import { useUnlocks } from '@/lib/apps/unlocks';
import AppPage from '@/components/apps/AppPage';
import { useFriends } from '@/lib/social';
import { joinLink } from '@/lib/rooms/core';
import { CHECKED, SERVICES, inNaira, priceText, shareText } from '@/lib/apps/resub-plans';
import { CURRENCIES, homeCurrency, mine, money, nextDue, paidIn, saidPaid, shareOf, signOf, splitOf, subs as act, useSubs } from '@/lib/apps/subs';
import { Btn, I, P, Pill, Row, Screen, Tile, Top, Round, useStack } from './kit';

/* Resub: split one subscription with your room. The admin picks a service off
   the drum, a plan, how many share it and where to pay; everyone else gets an
   invite in the chat, asks to join, is let in by the admin, then pays them. It is all kept in the
   room (lib/apps/subs.ts), so every phone sees the same thing. Money never passes
   through Mylo. */
type S = 'home' | 'pick' | 'plan' | 'split' | 'pay' | 'one';
const OTHER = { id: 'other', name: 'Something else', bg: '#6D4AE0', about: 'Name it yourself', mark: 0.5, plans: [], note: undefined };
const svcOf = (id: string) => SERVICES.find(s => s.id === id) ?? OTHER;
const DAY = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const short = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const SvcTile = ({ id, size = 44, name }: { id: string; size?: number; name?: string }) => {
  const v = svcOf(id);
  return <span className="sv-svc" style={{ width: size, height: size, background: v.bg, fontSize: size * 0.42 }}>{v.id === 'other' ? (name?.trim()[0]?.toUpperCase() ?? '+') : <img src={`/brands/${v.id}.svg`} alt="" style={{ width: size * v.mark, height: size * v.mark }} />}</span>;
};

/* The plan as a card you can turn over: what it is, and where to pay. */
function PlanCard({ s, room, flipped, onFlip }: { s: Sub; room?: Room; flipped: boolean; onFlip?: () => void }) {
  const paid = paidIn(s), v = svcOf(s.svc);
  const who = room?.members.find(m => m.id === s.by);
  return (
    <Flip on={flipped} onTap={onFlip} label={`${s.name}. Tap to ${flipped ? 'see the plan' : 'see where to pay'}`} className="rsb-card"
      front={<div className="rsb-face" style={{ ['--c' as string]: v.bg }}>
        <div className="rsb-row"><SvcTile id={s.svc} name={s.name} size={46} /><span className="rsb-grow"><b>{s.name}</b><small>{room?.name}</small></span><span className="rsb-chip">Due {short(nextDue(s.due))}</span></div>
        <div className="rsb-mid"><small>Each pays</small><b><Count to={shareOf(s)} fmt={n => money(n, s.cur)} /></b></div>
        <div className="rsb-row"><span className="rsb-faces">{s.in.slice(0, 6).map(id => { const m = room?.members.find(x => x.id === id); return <span key={id} className={paid.includes(id) ? 'is-paid' : ''}><Avatar name={m?.name ?? '?'} size={30} id={id === ME ? undefined : id} me={id === ME} /></span>; })}</span><small className="rsb-end">{paid.length} of {s.people} paid</small></div>
      </div>}
      back={!s.in.includes(ME) ? <div className="rsb-face is-back" style={{ ['--c' as string]: v.bg }}><small>Where to pay</small><b className="rsb-hid">Shows once you&rsquo;re in</b><small className="rsb-foot">{firstName(who?.name ?? 'The admin')} says yes first</small></div> : <div className="rsb-face is-back" style={{ ['--c' as string]: v.bg }}>
        <small>Pay {s.by === ME ? 'you' : firstName(who?.name ?? 'the admin')}</small>
        <b className="rsb-acct">{s.acct || 'No account yet'}</b>
        <span>{s.bank}{s.holder ? ` · ${s.holder}` : ''}</span>
        <small className="rsb-foot">{money(shareOf(s), s.cur)} by the {DAY(s.due)} of each month</small>
      </div>} />
  );
}

export default function Resub() {
  const [tester] = useTester();
  const known = useKnown();
  const { has, known: told } = useUnlocks();
  const q = useSearchParams();
  const { subs } = useSubs();
  const open = gate('resub', 0, tester || has('resub')) === 'open' || subs.some(s => s.in.includes(ME) || s.id === q.get('plan'));
  if (!open && (!known || !told)) return <Screen tone="resub"><div className="rsb-wait" aria-busy="true" /></Screen>;
  return open ? <Plans /> : <AppPage id="resub" />;
}

function Plans() {
  const q = useSearchParams();
  const nav = useStack<S>('home');
  const { rooms, subs, ready, signedOut } = useSubs();
  const runs = rooms.filter(r => isAdmin(r));
  const [open, setOpen] = useState<string | null>(q.get('plan'));
  const [roomId, setRoomId] = useState<string | null>(q.get('room'));
  const room = runs.find(r => r.id === roomId) ?? runs.find(r => r.members.length > 1) ?? runs[0];
  const [svc, setSvc] = useState(0);
  const [other, setOther] = useState('');
  const [planId, setPlanId] = useState('');
  const [price, setPrice] = useState(''); const [coin, setCoin] = useState(homeCurrency);
  const [count, setCount] = useState(0);
  const [due, setDue] = useState(5);
  const [bank, setBank] = useState(''); const [acct, setAcct] = useState(''); const [holder, setHolder] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const [flip, setFlip] = useState(false); const [ask, setAsk] = useState<'leave' | 'end' | null>(null);
  const [friends] = useFriends(); const [asking, setAsking] = useState(false); const [sentTo, setSentTo] = useState<string[]>([]);
  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2200); };
  const go = async (f: () => Promise<unknown>, ok?: string) => { if (busy) return; setBusy(true); tap(12); try { await f(); if (ok) say(ok); } catch (e) { say(errText(e)); } finally { setBusy(false); } };

  const all = [...SERVICES, OTHER], v = all[svc];
  const plan = v.plans.find(p => p.id === planId) ?? null;
  const most = Math.max(2, plan?.max ?? 12);
  const n = Math.min(most, count || Math.max(2, Math.min(most, room?.members.length ?? 2)));
  const bill = Number(price) || 0;
  const name = v.id === 'other' ? other.trim() : `${v.name}${plan && plan.name !== v.name ? ` ${plan.name}` : ''}`;
  const toast = msg && <p className="sv-toast" role="status">{msg}</p>;
  const cur = subs.find(s => s.id === open) ?? null;

  if (nav.top === 'pick') return (
    <Screen tone="resub">
      <Top title="New plan" sub="What are you sharing?" onBack={nav.back} />
      <Orbit index={svc} onIndex={i => { setSvc(i); setPlanId(''); setPrice(''); }} height={0.72} itemSize={0.4}
             onPick={() => nav.go(v.id === 'other' ? 'split' : 'plan')} items={all.map(s => ({ id: s.id, label: s.name, node: <span className="rsb-tile" style={{ background: s.bg }}>{s.id === 'other' ? <i>+</i> : <img src={`/brands/${s.id}.svg`} alt="" style={{ width: `${s.mark * 100}%` }} />}</span> }))} />
      <div key={v.id} className="bst-words rsb-words"><h2>{v.name}</h2><p>{v.about}</p></div>
      {v.id === 'other' && <label className="sv-field"><span>What is it called?</span><input value={other} onChange={e => setOther(e.target.value)} maxLength={30} placeholder="Gym, data bundle, Canva" /></label>}
      <div className="rsb-cta"><Btn onClick={() => nav.go(v.id === 'other' ? 'split' : 'plan')} disabled={v.id === 'other' && !other.trim()}>{v.id === 'other' ? 'Continue' : `Choose ${v.name}`}</Btn></div>
    </Screen>
  );
  if (nav.top === 'plan') return (
    <Screen tone="resub">
      <Top title={v.name} sub="Pick the plan you pay for" onBack={nav.back} />
      <div className="sv-plans" role="radiogroup" aria-label={`${v.name} plans`}>{v.plans.map(p => (
        <button key={p.id} type="button" role="radio" aria-checked={planId === p.id} className={`sv-plan${planId === p.id ? ' is-on' : ''}`} onClick={() => { setPlanId(p.id); setPrice(p.cur === coin ? String(p.price) : coin === 'NGN' ? String(inNaira(p)) : ''); setCount(0); nav.go('split'); }}>
          <span className="sv-plan-top"><b>{p.name}</b>{(coin === 'NGN' || p.cur === coin) && <span className="sv-plan-price"><b>{priceText(p)}</b><small>a month</small></span>}</span>
          {coin === 'NGN' && p.cur === 'USD' && <small className="sv-plan-about">about {money(inNaira(p))}</small>}
          <ul>{p.gives.map(g => <li key={g}><I d={P.check} size={14} />{g}</li>)}</ul>
          <span className="sv-plan-share"><I d={P.users} size={14} />{shareText(p)}</span>
        </button>
      ))}</div>
      <p className="sv-note">{coin === 'NGN' && v.note ? `${v.note} ` : ''}{coin === 'NGN' ? `Prices checked ${CHECKED}.` : 'Prices change by country, so type what you pay next.'} Each service has its own rules on sharing.</p>
    </Screen>
  );
  if (nav.top === 'split') return (
    <Screen tone="resub">
      <Top title={name || 'Split it'} sub="How you split it" onBack={nav.back} />
      <div className="rsb-split" style={{ ['--c' as string]: v.bg }}>
        <small>Each person pays</small><b className="sv-num-xl"><Count to={bill ? splitOf(bill, n, coin) : 0} fmt={x => money(x, coin)} /></b><small>a month, {n} people</small>
        <span className="rsb-seats" aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
      </div>
      {runs.length > 1 && <div className="sv-chips" role="radiogroup" aria-label="Room">{runs.map(r => <button key={r.id} type="button" role="radio" aria-checked={r.id === room?.id} className={r.id === room?.id ? 'is-on' : ''} onClick={() => { setRoomId(r.id); setCount(0); }}>{r.name}</button>)}</div>}
      <div className="sv-card">
        <div className="rsb-line"><b>The whole bill</b><span className="rsb-in"><em>{signOf(coin)}</em><input inputMode={coin === 'NGN' || coin === 'JPY' ? 'numeric' : 'decimal'} value={/^\d+$/.test(price) ? Number(price).toLocaleString('en') : price} onChange={e => { const t = e.target.value.replace(/[^\d.]/g, ''); if (/^\d{0,8}(\.\d{0,2})?$/.test(t)) setPrice(t); }} placeholder="0" aria-label="Monthly bill" /></span></div>
        <label className="rsb-line"><b>Paid in</b><select className="rsb-cur" value={coin} onChange={e => setCoin(e.target.value)}>{CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
        <div className="rsb-line"><b>People</b><span className="rsb-step"><button type="button" aria-label="Fewer people" onClick={() => { tap(); setCount(Math.max(2, n - 1)); }}><I d={P.minus} size={18} /></button><strong>{n}</strong><button type="button" aria-label="More people" onClick={() => { tap(); setCount(Math.min(most, n + 1)); }}><I d={P.plus} size={18} /></button></span></div>
        <div className="rsb-line"><b>Due each month</b><span className="rsb-step"><button type="button" aria-label="Earlier" onClick={() => setDue(d => Math.max(1, d - 1))}><I d={P.minus} size={18} /></button><strong>{DAY(due)}</strong><button type="button" aria-label="Later" onClick={() => setDue(d => Math.min(28, d + 1))}><I d={P.plus} size={18} /></button></span></div>
      </div>
      <div className="rsb-cta"><Btn onClick={() => nav.go('pay')} disabled={!bill || !name}>Continue</Btn></div>
    </Screen>
  );
  if (nav.top === 'pay') return (
    <Screen tone="resub">
      <Top title="Where they pay you" sub="Straight to your bank" onBack={nav.back} />
      <PlanCard flipped room={room} s={{ id: 'x', roomId: room?.id ?? '', by: ME, at: '', svc: v.id, name, price: bill, cur: coin, people: n, due, bank, acct, holder, in: [ME], asked: [], sent: {}, got: {}, access: false, ended: false }} />
      <label className="sv-field"><span>{coin === 'NGN' ? 'Bank' : 'Bank or payment app'}</span><input value={bank} onChange={e => setBank(e.target.value)} maxLength={40} autoComplete="off" /></label>
      <label className="sv-field"><span>{coin === 'NGN' ? 'Account number' : 'Account number, IBAN or username'}</span><input inputMode={coin === 'NGN' ? 'numeric' : 'text'} value={acct} onChange={e => setAcct(coin === 'NGN' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value.slice(0, 40))} autoComplete="off" /></label>
      <label className="sv-field"><span>Name on the account</span><input value={holder} onChange={e => setHolder(e.target.value)} maxLength={50} autoComplete="off" /></label>
      <p className="sv-note">People you let in see this, so they know where to send it. Never put a PIN or password here.</p>
      {toast}
      <div className="rsb-cta"><Btn disabled={busy || !room || !bank.trim() || acct.trim().length < (coin === 'NGN' ? 10 : 3)} onClick={() => go(async () => {
        const id = await act.create(room!.id, { svc: v.id, name, price: bill, cur: coin, people: n, due, bank: bank.trim(), acct, holder: holder.trim() });
        await act.invite(room!.id, { id, name, each: money(splitOf(bill, n, coin), coin) });
        setOpen(id); setFlip(false); nav.tab('one');
      })}>{busy ? 'Sending' : `Invite ${room?.name ?? 'the room'}`}</Btn></div>
    </Screen>
  );

  // One plan, for whoever is looking: the admin, someone in it, or someone invited.
  const showOne = (nav.top === 'one' || (nav.depth === 1 && !!q.get('plan') && open === q.get('plan'))) && cur;
  if (showOne) {
    const s = cur, r = rooms.find(x => x.id === s.roomId), boss = mine(s), amIn = s.in.includes(ME), paid = paidIn(s), full = s.in.length >= s.people;
    const back = () => { setOpen(null); nav.tab('home'); };
    return (
      <Screen tone="resub">
        <Top title={s.name} sub={boss ? 'You run this' : `Run by ${firstName(r?.members.find(m => m.id === s.by)?.name ?? 'the admin')}`} onBack={back} />
        <PlanCard s={s} room={r} flipped={flip} onFlip={() => { tap(); setFlip(f => !f); }} />
        <p className="sv-note is-c">Tap the card to turn it over</p>
        {boss && s.asked.length > 0 && <><div className="sv-rowsb"><h2 className="sv-h3">Asking to join</h2><small className="c-2">{full ? 'Plan is full' : `${s.people - s.in.length} left`}</small></div>
          <div className="sv-card sv-list">{s.asked.map(id => { const m = r?.members.find(x => x.id === id); return (
            <Row key={id} lead={<Avatar name={m?.name ?? '?'} size={40} id={id} />} title={m?.name ?? 'Someone'} sub={m?.username ? `@${m.username}` : 'In your room'}
              right={<span className="rsb-yn"><button type="button" className="sv-pill" disabled={busy} onClick={() => go(() => act.turnDown(s, id))}>No</button><button type="button" className="sv-pill is-solid" disabled={busy || full} onClick={() => go(() => act.letIn(s, id), `${firstName(m?.name ?? 'They')} is in`)}>Let in</button></span>} />); })}</div></>}
        <div className="sv-rowsb"><h2 className="sv-h3">People</h2><small className="c-2">{s.in.length} of {s.people} in</small></div>
        <div className="sv-card sv-list">{s.in.map(id => { const m = r?.members.find(x => x.id === id), done = paid.includes(id), said = saidPaid(s, id); return (
          <Row key={id} lead={<Avatar name={m?.name ?? '?'} size={40} id={id === ME ? undefined : id} me={id === ME} />} title={id === ME ? 'You' : m?.name ?? 'Someone'} sub={id === s.by ? 'Pays the service' : done ? 'Paid this month' : said ? 'Says they paid' : 'Not paid yet'}
            right={id === s.by ? <Pill>Admin</Pill> : boss ? <button type="button" className={`sv-pill ${done ? 'is-green' : 'is-solid'}`} disabled={busy} onClick={() => go(() => act.got(s, id, !done))}>{done ? <><I d={P.check} size={13} />Got it</> : 'I got it'}</button> : done ? <Pill kind="green" d={P.check}>Paid</Pill> : undefined} />); })}
          {!full && <Row lead={<Tile d={P.plus} kind="white" />} title={`${s.people - s.in.length} ${s.people - s.in.length === 1 ? 'space' : 'spaces'} left`} sub={boss ? 'Send the invite again' : 'Anyone in the room can ask'} onClick={boss ? () => go(() => act.invite(s.roomId, { id: s.id, name: s.name, each: money(shareOf(s), s.cur) }), 'Invite sent to the room') : undefined} right={boss ? <I d={P.chev} size={18} /> : undefined} />}
        </div>
        {(boss || amIn) && !full && <Btn kind="soft" d={P.plus} onClick={() => { setSentTo([]); setAsking(true); }}>Invite friends</Btn>}
        {(boss || amIn) && <div className="sv-card"><Row lead={<Tile d={s.access ? P.unlock : P.lock} kind="white" />} title={s.access ? 'Everyone is set up' : 'Getting set up'} sub={boss ? 'Invite them inside the service, then tick this' : s.access ? 'Check your email or the service itself' : 'Your admin adds you on the service'} right={boss ? <button type="button" className={`sv-pill ${s.access ? 'is-green' : ''}`} disabled={busy} onClick={() => go(() => act.access(s, !s.access))}>{s.access ? 'Done' : 'Tick'}</button> : undefined} /></div>}
        {toast}
        <div className="rsb-cta">
          {!amIn && (s.asked.includes(ME) ? <><Btn kind="soft" disabled>Waiting for {firstName(r?.members.find(m => m.id === s.by)?.name ?? 'the admin')} to say yes</Btn><button type="button" className="sv-link" disabled={busy} onClick={() => go(() => act.unask(s))}>Take back my request</button></>
            : <><Btn kind="tone" disabled={busy || full} onClick={() => go(() => act.ask(s), 'Request sent')}>{full ? 'This plan is full' : `Ask to join, ${money(shareOf(s), s.cur)} a month`}</Btn>{!full && <p className="sv-note is-c">{firstName(r?.members.find(m => m.id === s.by)?.name ?? 'The admin')} says yes before you&rsquo;re in. You pay after that.</p>}</>)}
          {amIn && !boss && !paid.includes(ME) && (saidPaid(s, ME) ? <Btn kind="soft" disabled>Waiting for them to confirm</Btn> : <Btn kind="tone" disabled={busy} onClick={() => { if (!flip) { setFlip(true); return; } void go(() => act.sent(s), 'They\u2019ll confirm it'); }}>{flip ? 'I\u2019ve sent it' : `Pay ${money(shareOf(s), s.cur)}`}</Btn>)}
          {(boss || amIn) && <button type="button" className="sv-link is-red" onClick={() => setAsk(boss ? 'end' : 'leave')}>{boss ? 'End this plan' : 'Leave plan'}</button>}
        </div>
        <Sheet open={asking} onClose={() => setAsking(false)} title="Invite friends" sub={`They join ${r?.name ?? 'your room'} first, then the plan is there waiting.`}>
          <div className="sv-list">{friends.filter(f => f.id && !r?.members.some(m => m.id === f.id)).map(f => { const done = sentTo.includes(f.id!); return (
            <Row key={f.handle} lead={<Avatar name={f.name} size={40} id={f.id} />} title={f.name} sub={`@${f.handle}`} right={<button type="button" className={`sv-pill ${done ? 'is-green' : 'is-solid'}`} disabled={busy || done} onClick={() => go(async () => { await act.inviteFriend(f.id!, { name: r?.name ?? 'my room', link: r ? joinLink(r) : '' }, { name: s.name, each: money(shareOf(s), s.cur) }); setSentTo(x => [...x, f.id!]); })}>{done ? <><I d={P.check} size={13} />Sent</> : 'Invite'}</button>} />); })}
            {!friends.some(f => f.id && !r?.members.some(m => m.id === f.id)) && <p className="sv-note">Everyone you know here is already in the room. Send the link to someone new.</p>}</div>
          <Btn d={P.share} onClick={() => { const text = `Share ${s.name} with me, ${money(shareOf(s), s.cur)} a month each. Join here: ${r ? joinLink(r) : ''}`; if (navigator.share) void navigator.share({ text }).catch(() => {}); else void navigator.clipboard?.writeText(text).then(() => say('Link copied')); }}>Send a link</Btn>
        </Sheet>
        <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask === 'end' ? `End ${s.name}?` : `Leave ${s.name}?`} sub={ask === 'end' ? 'It goes away for everyone in it. Cancel it with the service too.' : 'Your space opens up for someone else.'}>
          <Btn onClick={() => { const k = ask; setAsk(null); void go(async () => { await (k === 'end' ? act.end(s) : act.leave(s)); back(); }); }}>{ask === 'end' ? 'End it' : 'Leave'}</Btn><Btn kind="soft" onClick={() => setAsk(null)}>Keep it</Btn>
        </Sheet>
      </Screen>
    );
  }

  const inIt = subs.filter(s => s.in.includes(ME)), asked = subs.filter(s => !s.in.includes(ME) && s.in.length < s.people);
  const main = inIt[0]?.cur ?? 'NGN', same = inIt.filter(s => s.cur === main);   // sums stay in one currency
  const owe = same.filter(s => !paidIn(s).includes(ME)).reduce((t, s) => t + shareOf(s), 0);
  const save = same.reduce((t, s) => t + s.price - shareOf(s), 0);
  const openIt = (s: Sub) => { setOpen(s.id); setFlip(false); nav.go('one'); };
  return (
    <Screen tone="resub">
      <Top big title="Resub" right={<span className="rsb-acts">{runs.length > 0 && <Round d={P.plus} label="New plan" onClick={() => nav.go('pick')} />}<Round d={P.x} label="Close Resub" href="/apps" /></span>} />
      {!ready && !signedOut ? <div className="rsb-wait" aria-busy="true" /> : subs.length ? <>
        <div className="rsb-sum"><div><small>You save each month</small><b><Count to={save} fmt={n => money(n, main)} /></b></div><div><small>To pay now</small><b><Count to={owe} fmt={n => money(n, main)} /></b></div></div>
        {subs.filter(s => mine(s) && s.asked.length > 0).map(s => <button key={s.id} type="button" className="rsb-ask" onClick={() => openIt(s)}><SvcTile id={s.svc} name={s.name} size={40} /><span><b>{s.asked.length === 1 ? '1 person wants in' : `${s.asked.length} people want in`}</b><small>{s.name}</small></span><I d={P.chev} size={20} /></button>)}
        {asked.length > 0 && <><h2 className="sv-h3">Invites</h2><div className="sv-card sv-list">{asked.map(s => <Row key={s.id} lead={<SvcTile id={s.svc} name={s.name} />} title={s.name} sub={`${rooms.find(r => r.id === s.roomId)?.name ?? 'Your room'} · ${money(shareOf(s), s.cur)} a month`} right={s.asked.includes(ME) ? <Pill>Asked</Pill> : <Pill kind="solid">See it</Pill>} onClick={() => openIt(s)} />)}</div></>}
        {inIt.length > 0 && <><h2 className="sv-h3">Your plans</h2><div className="rsb-stack">{inIt.map(s => <PlanCard key={s.id} s={s} room={rooms.find(r => r.id === s.roomId)} flipped={false} onFlip={() => openIt(s)} />)}</div></>}
      </> : (
        <div className="rsb-hero">
          <Orbit index={svc} onIndex={setSvc} height={0.66} itemSize={0.36} onPick={() => runs.length && nav.go('plan')} items={SERVICES.map(s => ({ id: s.id, label: s.name, node: <span className="rsb-tile" style={{ background: s.bg }}><img src={`/brands/${s.id}.svg`} alt="" style={{ width: `${s.mark * 100}%` }} /></span> }))} />
          <h2 className="sv-h1">One bill, split fair</h2>
          <p>{signedOut ? 'Sign in to share a plan with your room.' : runs.length ? 'Pick a service and invite your room. Everyone pays you their share.' : rooms.length ? 'Your room\u2019s admin starts a plan. The invite lands in your chat.' : 'Start a room first. You\u2019ll be its admin, so you can share plans in it.'}</p>
          {signedOut ? <Link href="/signin" className="sv-btn is-tone">Sign in</Link> : runs.length ? <Btn kind="tone" d={P.plus} onClick={() => nav.go('pick')}>New plan</Btn> : <Link href="/rooms/new" className="sv-btn is-tone">{rooms.length ? 'Start my own room' : 'Start a room'}</Link>}
        </div>
      )}
      {toast}
    </Screen>
  );
}
