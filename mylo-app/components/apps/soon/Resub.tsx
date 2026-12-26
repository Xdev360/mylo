'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRooms, ME, isAdmin, type Room } from '@/lib/rooms';
import { Avatar } from '@/components/rooms/ui';
import { CHECKED, SERVICES, inNaira, priceText, shareText } from '@/lib/resub-plans';
import { Btn, Dock, Footer, I, MyloMove, P, Pill, Ring, Row, Screen, Seg, Soon, Stats, Tile, Toggle, Top, Round, naira, useStack } from './kit';

/* Resub (v3, 38:413): the admin side (plans, pick a service, pick its plan with
   the real price, the split, invite,
   the plan with who paid, get paid, activity) and the member side (the
   invite, paying your share, you're in, your plans, the plan, due soon).
   Both sides run on the same plan you set up here, with your own room. Only a
   room's admin can set a plan up; everyone else sees the member side. */
type S = 'home' | 'new' | 'pick' | 'setup' | 'invite' | 'plan' | 'payout' | 'activity' | 'm-invite' | 'm-pay' | 'm-in' | 'm-home' | 'm-plan' | 'm-due';
/* Services by index, as the screens keep it; -1 is something you named. */
const Svc = ({ i, size = 44 }: { i: number; size?: number }) => {
  const v = SERVICES[i];
  return <span className="sv-svc" style={{ width: size, height: size, background: v?.bg ?? '#6D4AE0', fontSize: size * 0.42 }}>{v ? <img src={`/brands/${v.id}.svg`} alt="" style={{ width: size * v.mark, height: size * v.mark }} /> : '+'}</span>;
};
const DAY = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

export default function Resub() {
  const nav = useStack<S>('home');
  const { rooms } = useRooms();
  const all = rooms.filter(r => r.members.length > 1);
  // Plans can only be set up in rooms you run.
  const groups = all.filter(isAdmin);
  const runs = groups.length > 0;
  const [roomId, setRoomId] = useState<string | null>(null);
  const room: Room | undefined = groups.find(r => r.id === roomId) ?? groups[0] ?? all[0];
  const people = room?.members ?? [];
  const adminName = room ? ((isAdmin(room) ? room.members.find(m => m.id === ME) : room.members.find(m => m.role !== 'member'))?.name ?? 'Your admin') : 'Your admin';
  // The plan made in this preview, shared by both sides.
  const [svc, setSvc] = useState(0);
  const [other, setOther] = useState('');
  const [planId, setPlanId] = useState('');
  const [price, setPrice] = useState('');
  const [editing, setEditing] = useState(false);
  const [custom, setCustom] = useState(false);
  const [count, setCount] = useState(0);
  const [dueDay, setDueDay] = useState(5);
  const [made, setMade] = useState(false);
  const [paid, setPaid] = useState<Set<string>>(new Set());
  const [joined, setJoined] = useState<Set<string>>(new Set([ME]));
  const [events, setEvents] = useState<{ t: string; s: string; who: string }[]>([]);
  const [bank, setBank] = useState(''); const [acct, setAcct] = useState(''); const [auto, setAuto] = useState(true); const [ping, setPing] = useState(true);
  const [method, setMethod] = useState(0); const [payAuto, setPayAuto] = useState(true);
  const [copied, setCopied] = useState(false);
  const [flash, setFlash] = useState('');
  const service = svc >= 0 ? SERVICES[svc] : null;
  const plan = service?.plans.find(p => p.id === planId) ?? null;
  const most = Math.max(2, plan?.max ?? 12);
  const n = Math.min(most, count || Math.max(2, people.length));
  // What one bill costs; a plan with one account per person is a bill each.
  const bill = Number(price.replace(/[^\d.]/g, '')) || 0;
  const each = plan?.share === 'each';
  const total = each ? bill * n : bill;
  const share = total / n;
  const name = service ? `${service.name}${plan && plan.name !== service.name ? ` ${plan.name}` : ''}` : other.trim() || 'Your plan';
  const log = (t: string, who = 'Y') => setEvents(e => [{ t, s: name, who }, ...e]);
  const note = (t: string) => { setFlash(t); setTimeout(() => setFlash(''), 1800); };
  const link = `app.staymylo.com/r/${(room?.id ?? 'room').slice(0, 6)}`;
  const role = nav.top.startsWith('m-') ? 1 : 0;
  const switchRole = (i: number) => nav.tab(i ? (made && !paid.has(ME) ? 'm-invite' : 'm-home') : 'home');
  const dockA = <Dock items={[[P.home, 'Plans'], [P.bell, 'Activity'], [P.users, 'Me']]} on={nav.top === 'activity' ? 1 : nav.top === 'payout' ? 2 : 0} onTab={i => nav.tab(i === 0 ? 'home' : i === 1 ? 'activity' : 'payout')} />;
  const dockM = <Dock items={[[P.home, 'Plans'], [P.bell, 'Due'], [P.users, 'Me']]} on={nav.top === 'm-due' ? 1 : 0} onTab={i => nav.tab(i === 1 ? 'm-due' : 'm-home')} />;
  const roleSeg = <Seg items={['I run it', 'I\u2019m in it']} on={role} onPick={switchRole} />;
  const close = <Round d={P.x} label="Close Resub" href="/apps" />;

  // ── Admin side ──
  if (nav.top === 'new') return (
    <Screen tone="resub">
      <Top title="New plan" sub="Step 1 of 4" close onBack={nav.back} />
      <h2 className="sv-h2">What are you sharing?</h2>
      <div className="sv-grid2">{SERVICES.map((v, i) => (
        <button key={v.id} type="button" className={`sv-pick is-svc${svc === i ? ' is-on' : ''}`} onClick={() => { setSvc(i); setPlanId(''); setPrice(''); nav.go('pick'); }}><Svc i={i} size={44} /><span><b>{v.name}</b><small>{v.about}</small></span></button>
      ))}</div>
      <button type="button" className={`sv-card sv-rowbtn${svc === -1 ? ' is-on' : ''}`} onClick={() => { setSvc(-1); setPlanId(''); setPrice(''); }}><Tile d={P.plus} kind="white" /><b>Something else</b></button>
      {svc === -1 && <label className="sv-field"><span>Name it</span><input value={other} onChange={e => setOther(e.target.value)} maxLength={30} placeholder="What is it called?" /></label>}
      {svc === -1 && <Footer><Btn onClick={() => nav.go('setup')} disabled={!other.trim()}>Continue</Btn></Footer>}
    </Screen>
  );
  if (nav.top === 'pick' && service) return (
    <Screen tone="resub">
      <Top title={service.name} sub="Step 2 of 4" onBack={nav.back} />
      <div className="sv-svc-head"><Svc i={svc} size={64} /><div><h2 className="sv-h2">Pick a plan</h2><p>{service.about}</p></div></div>
      <div className="sv-plans" role="radiogroup" aria-label={`${service.name} plans`}>{service.plans.map(p => (
        <button key={p.id} type="button" role="radio" aria-checked={planId === p.id} className={`sv-plan${planId === p.id ? ' is-on' : ''}`} onClick={() => { setPlanId(p.id); setPrice(String(inNaira(p))); setCount(0); }}>
          <span className="sv-plan-top"><b>{p.name}</b><span className="sv-plan-price"><b>{priceText(p)}</b><small>{p.share === 'each' ? 'each / month' : '/ month'}</small></span></span>
          {p.cur === 'USD' && <small className="sv-plan-about">about {naira(inNaira(p))}</small>}
          <ul>{p.gives.map(g => <li key={g}><I d={P.check} size={14} />{g}</li>)}</ul>
          <span className="sv-plan-share"><I d={P.users} size={14} />{shareText(p)}</span>
        </button>
      ))}</div>
      <p className="sv-note">{service.note ? `${service.note} ` : ''}Prices checked {CHECKED}. {service.name} can change them.</p>
      <Footer><Btn onClick={() => nav.go('setup')} disabled={!plan}>Continue</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'setup') return (
    <Screen tone="resub">
      <Top title="Split it" sub="Step 3 of 4" onBack={nav.back} />
      {plan && !editing
        ? <div className="sv-card is-white"><Row lead={<Svc i={svc} />} title={name} sub={`${naira(bill)}${each ? ' each' : ''} a month`} right={<button type="button" className="sv-pill" onClick={() => setEditing(true)}>Edit price</button>} /></div>
        : <label className="sv-price"><small>{each ? 'Monthly price for one person' : 'Monthly price'}</small><span><em>{'\u20a6'}</em><input inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/[^\d]/g, '').slice(0, 8))} placeholder="0" aria-label="Monthly price" /></span></label>}
      <Seg items={['Split evenly', 'Custom']} on={custom ? 1 : 0} onPick={i => setCustom(i === 1)} />
      {groups.length > 1 && <div className="sv-chips">{groups.map(r => <button key={r.id} type="button" className={r.id === room?.id ? 'is-on' : ''} onClick={() => { setRoomId(r.id); setCount(0); }}>{r.name}</button>)}</div>}
      <div className="sv-card sv-stepper"><div><b>People</b><small>{plan && plan.max < 12 ? `Up to ${most} on this plan` : 'Including you'}</small></div>
        <button type="button" className="sv-round is-white" aria-label="Fewer people" onClick={() => setCount(Math.max(2, n - 1))}><I d={P.minus} /></button><b className="sv-num-m">{n}</b>
        <button type="button" className="sv-round is-white" aria-label="More people" onClick={() => setCount(Math.min(most, n + 1))}><I d={P.plus} /></button></div>
      <div className="sv-dark is-row"><div className="sv-grow"><small>Each pays</small><b className="c-w sv-num-m">{total ? `${naira(share)} / month` : 'Add a price'}</b></div>{total > 0 && <div className="sv-dark-side"><small>In total</small><b className="c-w">{naira(total)}</b></div>}</div>
      {plan && <p className="sv-note">{shareText(plan)}</p>}
      <div className="sv-card"><Row lead={<Tile d={P.bell} kind="white" />} title={`Due every ${DAY(dueDay)}`} sub="We remind them 2 days before" right={<span className="sv-mini-step"><button type="button" aria-label="Earlier" onClick={() => setDueDay(d => Math.max(1, d - 1))}><I d={P.minus} size={14} /></button><button type="button" aria-label="Later" onClick={() => setDueDay(d => Math.min(28, d + 1))}><I d={P.plus} size={14} /></button></span>} /></div>
      {custom && <p className="sv-note">Custom shares let each person pay a different amount. Coming with the app.</p>}
      <Footer><Btn onClick={() => { setMade(true); log('You made the plan'); nav.go('invite'); }} disabled={!total}>Continue</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'invite') return (
    <Screen tone="resub">
      <Top title="Invite people" sub="Step 4 of 4" onBack={nav.back} />
      <div className="sv-illo"><MyloMove move="wave" size={150} /></div>
      <div className="sv-card is-white"><Row lead={<Tile d={P.link} />} title={link} sub="People in your room can join" right={<button type="button" className="sv-round" aria-label="Copy link" onClick={() => { void navigator.clipboard?.writeText(`https://${link}`).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><I d={copied ? P.check : P.copy} /></button>} /></div>
      <div className="sv-rowsb"><h2 className="sv-h3">Invited</h2><small className="c-3">{joined.size} of {n}</small></div>
      {people.length ? <div className="sv-list">{people.filter(p => p.id !== ME).map(p => (
        <Row key={p.id} lead={<Avatar name={p.name} size={40} id={p.id} />} title={p.name} right={joined.has(p.id) ? <Pill kind="tone">Joined</Pill> : <Pill>Pending</Pill>} />
      ))}</div> : <p className="sv-note">Make or join a room with friends first. Resub lives inside a room.</p>}
      <Footer><Btn kind="tone" d={P.share} onClick={() => nav.go('plan')}>Share invite</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'plan') {
    const inPlan = people.length ? people : [{ id: ME, name: 'You' }];
    const got = paid.size * share;
    const unpaid = inPlan.find(p => !paid.has(p.id) && p.id !== ME);
    return (
      <Screen tone="resub">
        <Top title={name} sub="You manage this plan" onBack={nav.back} right={<Round d={P.bell} label="Activity" onClick={() => nav.go('activity')} />} />
        <div className="sv-dark is-row"><Ring pct={paid.size / n} size={84} stroke={9} track="#2E2E36"><b className="c-w">{paid.size}/{n}</b></Ring>
          <div><b className="c-w sv-num-s">{naira(got)} of {naira(total)}</b><small>Due on the {DAY(dueDay)}</small></div></div>
        <h2 className="sv-h3">Members</h2>
        <div className="sv-card is-white sv-list">{inPlan.map(p => (
          <Row key={p.id} lead={<Avatar name={p.name} size={40} id={p.id === ME ? undefined : p.id} me={p.id === ME} />} title={p.id === ME ? 'You' : p.name} sub={p.id === ME ? 'Admin' : undefined}
               right={paid.has(p.id) ? <Pill kind="green" d={P.check}>Paid</Pill> : <button type="button" className="sv-pill is-solid" onClick={() => { log(`Reminder sent to ${p.id === ME ? 'you' : p.name}`); note('Reminder sent'); }}><I d={P.bell} size={13} />Remind</button>} />
        ))}</div>
        <div className="sv-card"><Row lead={<Tile d={paid.size >= n ? P.unlock : P.lock} kind="white" />} title="Login details" sub={paid.size >= n ? 'Shared with everyone' : 'Shared once everyone pays'} /></div>
        {flash && <p className="sv-toast">{flash}</p>}
        <Footer>{unpaid ? <Btn kind="tone" d={P.bell} onClick={() => { log(`Reminder sent to ${unpaid.name}`); note(`Reminded ${unpaid.name}`); }}>Remind {unpaid.name.split(' ')[0]}</Btn> : <Btn kind="tone" onClick={() => nav.go('payout')}>Get paid</Btn>}</Footer>
      </Screen>
    );
  }
  if (nav.top === 'payout') return (
    <Screen tone="resub" dock={dockA}>
      <Top big title="Get paid" right={close} />
      <div className="sv-dark"><div className="sv-rowsb"><small>Payout account</small><I d={P.card} className="c-w" /></div>
        <input className="sv-dark-in" value={bank} onChange={e => setBank(e.target.value)} placeholder="Bank name" aria-label="Bank" />
        <input className="sv-dark-in is-s" inputMode="numeric" value={acct} onChange={e => setAcct(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Account number" aria-label="Account number" /></div>
      <div className="sv-card sv-list"><Row lead={<Tile d={P.check} kind="white" />} title="Pay the service for me" sub={`On the ${DAY(dueDay)}, once all pay`} right={<Toggle on={auto} onChange={setAuto} label="Pay the service for me" />} />
        <Row lead={<Tile d={P.bell} kind="white" />} title="Tell me when someone pays" right={<Toggle on={ping} onChange={setPing} label="Tell me when someone pays" />} /></div>
      <p className="sv-note">Only people in the plan see where to pay.</p>
    </Screen>
  );
  if (nav.top === 'activity') return (
    <Screen tone="resub" dock={dockA}>
      <Top big title="Activity" right={close} />
      {events.length ? <div className="sv-card is-white sv-list">{events.map((e, i) => <Row key={i} lead={<Avatar name="You" size={40} me />} title={e.t} sub={e.s} />)}</div>
        : <div className="sv-empty"><MyloMove move="wave" size={140} /><p>Payments, joins and reminders show here.</p></div>}
    </Screen>
  );

  // ── Member side ──
  if (nav.top === 'm-invite') return (
    <Screen tone="resub">
      <Top title="" close onBack={() => nav.tab('m-home')} />
      {roleSeg}
      <div className="sv-illo"><MyloMove move="wave" size={170} /></div>
      <div className="sv-titleblock is-c"><h1 className="sv-h1">{adminName} invited you</h1><p className="c-3">Join and pay only your share</p></div>
      <div className="sv-card is-white"><Row lead={<Svc i={svc} />} title={name} sub={`${n} people`} />
        <Stats items={[['Your share', total ? naira(share) : '\u20a60', '/mo'], ['Due', DAY(dueDay), 'each month']]} /></div>
      <Footer><Btn kind="tone" onClick={() => nav.go('m-pay')}>Join plan</Btn><Btn kind="soft" onClick={() => nav.tab('m-home')}>Not now</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'm-pay') return (
    <Screen tone="resub">
      <Top title="Pay your share" onBack={nav.back} />
      <div className="sv-center is-col"><Svc i={svc} size={52} /><p className="sv-num-xl">{naira(share)}</p><small className="c-3">{name} · {new Date().toLocaleDateString('en-GB', { month: 'long' })}</small></div>
      <h2 className="sv-h3">Pay with</h2>
      <div className="sv-list">{[[P.card, 'Card', 'Saved in your phone app'], [P.list, 'Bank transfer', bank ? `${bank}${acct ? ` · ${acct}` : ''}` : 'To your admin\u2019s account']].map(([d, t, s], i) => (
        <button key={t} type="button" className={`sv-pick is-row${method === i ? ' is-on' : ''}`} onClick={() => setMethod(i)}><Tile d={d} kind="white" /><span className="sv-row-t"><b>{t}</b><small>{s}</small></span>{method === i && <span className="sv-tick"><I d={P.check} size={14} /></span>}</button>
      ))}</div>
      <div className="sv-card"><Row title="Pay each month on its own" right={<Toggle on={payAuto} onChange={setPayAuto} label="Pay each month" />} /></div>
      <Footer><Btn kind="tone" onClick={() => { setPaid(p => new Set(p).add(ME)); setJoined(j => new Set(j).add(ME)); log('You paid your share'); nav.go('m-in'); }}>Pay {naira(share)}</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'm-in') return (
    <Screen tone="resub">
      <Top title="" close onBack={() => nav.tab('m-home')} />
      <div className="sv-center is-col"><span className="sv-tile is-solid sv-bigtick"><I d={P.check} size={44} /></span><h1 className="sv-h1">You&rsquo;re in</h1><small className="c-3">{name}</small></div>
      <div className="sv-card is-white sv-kv">{[['Paid', naira(share)], ['Next payment', `the ${DAY(dueDay)}`], ['Paid to', `${adminName} (admin)`]].map(([k, v]) => <p key={k}><small>{k}</small><b>{v}</b></p>)}</div>
      <div className="sv-card"><Row lead={<I d={P.lock} />} title={`Login unlocks at ${n} of ${n}`} /><div className="sv-track"><i style={{ width: `${(paid.size / n) * 100}%` }} /></div></div>
      <Footer><Btn onClick={() => nav.tab('m-plan')}>Go to plan</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'm-plan') {
    const all = paid.size >= n;
    return (
      <Screen tone="resub">
        <Top title={name} sub={`Run by ${adminName}`} onBack={() => nav.tab('m-home')} />
        {paid.has(ME) ? <div className="sv-card is-green"><Row lead={<Tile d={P.check} kind="green" />} title={`Paid till the ${DAY(dueDay)}`} sub={`${naira(share)} each month`} /></div>
          : <div className="sv-card"><Row lead={<Tile d={P.bell} kind="white" />} title="Not paid yet" right={<button type="button" className="sv-pill is-solid" onClick={() => nav.go('m-pay')}>Pay</button>} /></div>}
        <div className="sv-dark"><Row lead={<I d={all ? P.unlock : P.lock} className="c-w" />} title={all ? 'Login unlocked' : 'Login locked'} sub={all ? 'From your admin' : `Opens when all ${n} have paid`} />
          {all && ['Email', 'Password'].map(k => <div key={k} className="sv-secret"><small>{k}</small><b>{'\u2022'.repeat(10)}</b><I d={k === 'Email' ? P.copy : P.eye} size={18} /></div>)}</div>
        <div className="sv-rowsb"><h2 className="sv-h3">Members</h2><small className="c-3">{paid.size} of {n} paid</small></div>
        <div className="sv-card is-white sv-faces">{(people.length ? people : [{ id: ME, name: 'You' }]).map(p => <span key={p.id} className={paid.has(p.id) ? 'is-paid' : ''}><Avatar name={p.name} size={46} id={p.id === ME ? undefined : p.id} me={p.id === ME} /><small>{p.id === ME ? 'You' : p.name.split(' ')[0]}</small></span>)}</div>
        <button type="button" className="sv-link is-red" onClick={() => { setPaid(p => { const x = new Set(p); x.delete(ME); return x; }); nav.tab('m-home'); }}>Leave plan</button>
      </Screen>
    );
  }
  if (nav.top === 'm-due') return (
    <Screen tone="resub" dock={dockM}>
      <Top big title="Due soon" right={close} />
      {made && !paid.has(ME) ? <>
        <div className="sv-center is-col"><Svc i={svc} size={72} /><Pill kind="tone" d={P.bell}>Due on the {DAY(dueDay)}</Pill><p className="sv-num-xl">{naira(share)}</p><small className="c-3">{name} · {adminName}&rsquo;s plan</small></div>
        <div className="sv-card is-white"><div className="sv-rowsb"><b>Who paid</b><b className="sv-tone-t">{paid.size} of {n}</b></div><div className="sv-segbar is-paid">{Array.from({ length: n }, (_, i) => <i key={i} className={i < paid.size ? 'is-on' : ''} />)}</div></div>
        <Footer><Btn kind="tone" onClick={() => nav.go('m-pay')}>Pay {naira(share)}</Btn></Footer>
      </> : <div className="sv-empty"><MyloMove move="wave" size={140} /><p>Nothing due. Plans you&rsquo;re in remind you here before they renew.</p></div>}
    </Screen>
  );
  if (nav.top === 'm-home') return (
    <Screen tone="resub" dock={dockM}>
      <Top big kicker="Resub" title="Plans" right={close} />
      {roleSeg}
      {made ? <>
        <div className="sv-dark is-row"><Svc i={svc} size={48} /><div className="sv-grow"><small>Next payment</small><b className="c-w sv-num-s">{naira(share)} · the {DAY(dueDay)}</b></div>{payAuto && <Pill kind="dark" d={P.check}>Auto</Pill>}</div>
        <h2 className="sv-h3">You&rsquo;re in</h2>
        <div className="sv-card is-white sv-list"><Row lead={<Svc i={svc} />} title={name} sub={`${adminName} · ${paid.has(ME) ? 'Paid' : 'Not paid yet'}`} right={paid.has(ME) ? <Pill kind="green">Paid</Pill> : <Pill kind="solid">Pay</Pill>} onClick={() => nav.go(paid.has(ME) ? 'm-plan' : 'm-invite')} /></div>
      </> : <div className="sv-empty"><MyloMove move="wave" size={140} /><p>When someone in your room shares a plan, it shows here. Switch to &ldquo;I run it&rdquo; to make one.</p></div>}
      <Soon />
    </Screen>
  );

  // The admin side, for someone who runs no room: who can, and what you can do.
  if (!runs) return (
    <Screen tone="resub" dock={dockM}>
      <Top big kicker="Resub" title="Plans" right={close} />
      {roleSeg}
      <div className="sv-empty"><MyloMove move="wave" size={150} />
        <h2 className="sv-h3">{all.length ? 'Only the admin sets this up' : 'Start with a room'}</h2>
        <p>{all.length ? `${adminName} runs ${room!.name}, so they pick the service, the plan and where the money goes. You join and pay your share.` : 'Resub lives in a room. Make one and you are its admin, so you can set up plans for everyone in it.'}</p></div>
      <Footer>{all.length ? <Btn kind="tone" onClick={() => switchRole(1)}>See my side</Btn> : <Link href="/chats" className="sv-btn is-tone">Go to rooms</Link>}</Footer>
    </Screen>
  );

  // Admin home
  return (
    <Screen tone="resub" dock={dockA}>
      <Top big kicker="Resub" title="Plans" right={close} />
      {roleSeg}
      <div className="sv-dark"><small>You save each month</small><p className="sv-num-l c-w">{made && total && !each ? naira(total - share) : '\u20a60'}</p>
        <Stats dark items={[['Plans', made ? '1' : '0'], ['People', String(made ? n : 0)], ['Paid', made ? `${paid.size}/${n}` : '0']]} /></div>
      <div className="sv-rowsb"><h2 className="sv-h3">Your plans</h2></div>
      {made ? <div className="sv-card is-white sv-list"><Row lead={<Svc i={svc} />} title={name} sub={`${paid.size} of ${n} paid · Admin`} right={<Ring pct={paid.size / n} size={36} stroke={5} />} onClick={() => nav.go('plan')} /></div>
        : <div className="sv-empty"><p>Split a subscription with your room. Everyone pays their share to you, and you pay for the plan.</p></div>}
      <Footer><Btn kind="tone" d={P.plus} onClick={() => nav.go('new')}>New plan</Btn></Footer>
    </Screen>
  );
}
