'use client';

import { useMemo, useState } from 'react';
import { useRooms, ME } from '@/lib/rooms';
import { useProfile } from '@/lib/account/profile';
import { Avatar } from '@/components/rooms/ui';
import { Btn, Dock, Footer, I, MyloMove, P, Pill, Ring, Row, Screen, Seg, Soon, Tile, Toggle, Top, Round, stamp, useNow, useStack } from './kit';

/* Wake (v3, 40:446): your alarms, editing one, the mission, the ring with
   Mylo, Type it, Walk, you're up and the room. "Try it now" rings it here so
   you can feel the mission; the real alarm rings in the phone app. */
type S = 'alarms' | 'edit' | 'mission' | 'ring' | 'type' | 'walk' | 'up' | 'room';
type Alarm = { id: number; h: number; m: number; days: number[]; mission: 'type' | 'walk' | 'snap'; on: boolean; snooze: boolean; lock: boolean };
const MISSION: Record<Alarm['mission'], [string, string, string]> = { type: [P.keyboard, 'Type it', 'A line, word for word'], walk: [P.steps, 'Walk', 'Take 20 steps'], snap: [P.camera, 'Snap', 'A photo of your sink'] };
const LINE = 'I am up, and today I keep my word.';
const D = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const ampm = (h: number, m: number) => [`${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`, h < 12 ? 'AM' : 'PM'];
const daysLabel = (d: number[]) => d.length === 7 ? 'Every day' : d.join() === '0,1,2,3,4' ? 'Weekdays' : d.join() === '5,6' ? 'Weekends' : d.length ? d.map(i => D[i]).join(' ') : 'Once';

export default function Wake() {
  const nav = useStack<S>('alarms');
  const { rooms } = useRooms();
  const { profile } = useProfile();
  const room = rooms.find(r => r.members.length > 1) ?? rooms[0];
  const now = useNow(30_000);
  const [alarms, setAlarms] = useState<Alarm[]>([{ id: 1, h: 6, m: 30, days: [0, 1, 2, 3, 4], mission: 'type', on: true, snooze: false, lock: true }]);
  const [editId, setEditId] = useState(1);
  const a = alarms.find(x => x.id === editId) ?? alarms[0];
  const set = (p: Partial<Alarm>) => setAlarms(xs => xs.map(x => (x.id === a.id ? { ...x, ...p } : x)));
  const [level, setLevel] = useState(1);
  const [typed, setTyped] = useState('');
  const [walked, setWalked] = useState(0);
  const [ups, setUps] = useState<number[]>([]);
  const next = useMemo(() => {
    const on = alarms.filter(x => x.on); if (!on.length) return null;
    const t = new Date(now);
    const mins = on.map(x => { const d = new Date(t); d.setHours(x.h, x.m, 0, 0); if (d <= t) d.setDate(d.getDate() + 1); return (d.getTime() - t.getTime()) / 60000; });
    const best = Math.min(...mins); return { h: Math.floor(best / 60), m: Math.round(best % 60), alarm: on[mins.indexOf(best)] };
  }, [alarms, now]);
  const first = (profile?.name ?? '').split(' ')[0];
  const dock = <Dock items={[[P.alarm, 'Alarms'], [P.users, 'Room']]} on={nav.top === 'room' ? 1 : 0} onTab={i => nav.tab(i ? 'room' : 'alarms')} />;
  const close = <Round d={P.x} label="Close Wake" href="/apps" />;
  const wakeUp = () => { setUps(u => [...u, stamp()]); setTyped(''); setWalked(0); nav.tab('up'); };

  if (nav.top === 'edit') return (
    <Screen tone="wake">
      <Top title="Edit alarm" close onBack={nav.back} />
      <label className="sv-card sv-timepick"><span className="sr-only">Time</span>
        <input type="time" value={`${String(a.h).padStart(2, '0')}:${String(a.m).padStart(2, '0')}`} onChange={e => { const [h, m] = e.target.value.split(':').map(Number); if (!Number.isNaN(h)) set({ h, m }); }} /></label>
      <div className="sv-card is-white"><b>Repeat</b><div className="sv-days">{D.map((d, i) => <button key={i} type="button" aria-pressed={a.days.includes(i)} className={a.days.includes(i) ? 'is-on' : ''} onClick={() => set({ days: a.days.includes(i) ? a.days.filter(x => x !== i) : [...a.days, i].sort() })}>{d}</button>)}</div></div>
      <div className="sv-card is-white sv-list">
        <Row lead={<Tile d={MISSION[a.mission][0]} />} title="Mission" sub={MISSION[a.mission][1]} right={<I d={P.chev} className="c-3" />} onClick={() => nav.go('mission')} />
        <Row lead={<Tile d={P.music} />} title="Sound" sub="Sunrise" />
        <Row lead={<Tile d={P.bellOff} />} title="No snooze" right={<Toggle on={!a.snooze} onChange={v => set({ snooze: !v })} label="No snooze" />} />
        <Row lead={<Tile d={P.lock} />} title="Can&rsquo;t turn off tonight" right={<Toggle on={a.lock} onChange={v => set({ lock: v })} label="Can't turn off tonight" />} />
      </div>
      <Footer><Btn onClick={nav.back}>Save alarm</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'mission') return (
    <Screen tone="wake">
      <Top title="Mission" onBack={nav.back} />
      <h2 className="sv-h2">How do you stop it?</h2>
      <div className="sv-list">{(Object.keys(MISSION) as Alarm['mission'][]).map(k => (
        <button key={k} type="button" className={`sv-pick is-row is-big${a.mission === k ? ' is-on' : ''}`} onClick={() => set({ mission: k })}><Tile d={MISSION[k][0]} kind={a.mission === k ? 'solid' : 'white'} size={56} /><span className="sv-row-t"><b>{MISSION[k][1]}</b><small>{MISSION[k][2]}</small></span>{a.mission === k && <span className="sv-tick"><I d={P.check} size={14} /></span>}</button>
      ))}</div>
      <b>How hard</b><Seg items={['Easy', 'Medium', 'Hard']} on={level} onPick={setLevel} />
      <Footer><Btn onClick={nav.back}>Use this mission</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'ring') {
    const [t] = ampm(new Date(now).getHours(), new Date(now).getMinutes());
    return (
      <Screen tone="wake">
        <div className="sv-center is-col sv-ringtime"><small className="c-2">{new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</small><p className="sv-num-xxl">{t}</p></div>
        <div className="sv-illo is-stage"><MyloMove move="wave" size={190} /><span className="sv-bubble"><I d={P.sun} size={15} />Up we get{first ? `, ${first}` : ''}</span></div>
        <p className="sv-note is-c"><I d={P.bellOff} size={15} />{a.snooze ? 'Snooze once' : 'No snooze today'}</p>
        <Footer><Btn kind="tone" d={MISSION[a.mission][0]} onClick={() => nav.go(a.mission === 'walk' ? 'walk' : 'type')}>Start mission</Btn><Btn kind="soft" onClick={() => nav.tab('alarms')}>Stop preview</Btn></Footer>
      </Screen>
    );
  }
  if (nav.top === 'type') {
    const ok = typed === LINE;
    const good = LINE.startsWith(typed);
    return (
      <Screen tone="wake">
        <Top big kicker="Mission" title={a.mission === 'snap' ? 'Snap' : 'Type it'} />
        <div className="sv-track"><i style={{ width: `${(typed.length / LINE.length) * 100}%` }} /></div>
        {a.mission === 'snap' && <p className="sv-note">Snap opens the camera in the phone app. Here, type it instead.</p>}
        <div className="sv-dark"><small className="sv-tone-t">Type this</small><p className="sv-quote">{LINE}</p></div>
        <label className={`sv-input${good ? '' : ' is-bad'}`}><span className="sr-only">Type the line</span><input value={typed} onChange={e => setTyped(e.target.value)} autoFocus autoComplete="off" spellCheck={false} placeholder="Start typing" /></label>
        <Footer><Btn kind="tone" disabled={!ok} onClick={wakeUp}>{ok ? 'Stop alarm' : 'Keep typing'}</Btn></Footer>
      </Screen>
    );
  }
  if (nav.top === 'walk') return (
    <Screen tone="wake">
      <Top big kicker="Mission" title="Walk" />
      <div className="sv-center"><Ring pct={walked / 20} size={250} stroke={18}><I d={P.steps} size={26} className="sv-tone-t" /><b className="sv-num-xxl">{walked}</b><small className="c-3">of 20 steps</small></Ring></div>
      <div className="sv-card is-white"><Row lead={<Tile d={P.steps} />} title="Keep walking" sub="The phone app counts your steps" /></div>
      <p className="sv-note is-c"><I d={P.vol} size={15} />Still ringing</p>
      <Footer>{walked >= 20 ? <Btn kind="tone" onClick={wakeUp}>Stop alarm</Btn> : <Btn kind="soft" onClick={() => setWalked(w => Math.min(20, w + 5))}>Take 5 steps</Btn>}</Footer>
    </Screen>
  );
  if (nav.top === 'up') {
    const last = ups[ups.length - 1] ?? now;
    const d = new Date(last); const [t, ap] = ampm(d.getHours(), d.getMinutes());
    const byDay = [0, 1, 2, 3, 4, 5, 6].map(i => ups.find(u => (new Date(u).getDay() + 6) % 7 === i));
    return (
      <Screen tone="wake">
        <Top title="" close onBack={() => nav.tab('alarms')} right={<Round d={P.share} label="Share" />} />
        <div className="sv-center is-col"><span className="sv-tile is-solid sv-bigtick"><I d={P.sun} size={42} /></span><h1 className="sv-h1">You&rsquo;re up</h1><small className="c-3">{t} {ap}</small></div>
        <div className="sv-dark"><div className="sv-rowsb"><b className="c-w">Wake times</b><Pill kind="dark" d={P.flame}>{ups.length} morning{ups.length === 1 ? '' : 's'}</Pill></div>
          <div className="sv-bars">{byDay.map((u, i) => { const v = u ? 1 - (new Date(u).getHours() * 60 + new Date(u).getMinutes()) / 1440 : 0; return <span key={i}><i className={u ? 'is-on' : ''} style={{ height: `${Math.max(6, v * 90)}px` }} /><small>{D[i]}</small></span>; })}</div></div>
        <Footer><Btn onClick={() => nav.tab('alarms')}>Start my day</Btn></Footer>
      </Screen>
    );
  }
  if (nav.top === 'room') return (
    <Screen tone="wake" dock={dock}>
      <Top big kicker="Room" title={room?.name ?? 'Your room'} right={close} />
      {room ? <>
        <div className="sv-card is-tone is-row"><Ring pct={(ups.length ? 1 : 0) / room.members.length} size={80} stroke={8} track="#fff"><b>{ups.length ? 1 : 0}/{room.members.length}</b></Ring><div><b>Up on time</b><small>Only wake times are shared</small></div></div>
        <h2 className="sv-h3">This morning</h2>
        <div className="sv-card is-white sv-list">{room.members.map(p => { const up = p.id === ME && ups.length; return <Row key={p.id} lead={<Avatar name={p.name} size={40} id={p.id === ME ? undefined : p.id} me={p.id === ME} />} title={p.id === ME ? 'You' : p.name} sub={up ? ampm(new Date(ups[ups.length - 1]).getHours(), new Date(ups[ups.length - 1]).getMinutes()).join(' ') : undefined} right={up ? <Pill kind="tone" d={P.sun}>Up</Pill> : <Pill d={P.moon}>Not yet</Pill>} />; })}</div>
      </> : <div className="sv-empty"><p>Join a room with friends to see who got up on time.</p></div>}
    </Screen>
  );
  // Alarms
  const nx = next?.alarm;
  return (
    <Screen tone="wake" dock={dock}>
      <Top big kicker={next ? `Rings in ${next.h}h ${next.m}m` : 'No alarm on'} title="Wake" right={close} />
      {alarms.map(x => {
        const [t, ap] = ampm(x.h, x.m); const lead = x.id === nx?.id;
        return lead ? (
          <div key={x.id} className="sv-dark sv-alarm">
            <div className="sv-rowsb"><Pill kind="solid" d={P.alarm}>Next</Pill><Toggle on={x.on} onChange={v => setAlarms(xs => xs.map(y => y.id === x.id ? { ...y, on: v } : y))} label="Alarm on" /></div>
            <button type="button" className="sv-alarm-t" onClick={() => { setEditId(x.id); nav.go('edit'); }}><b>{t}</b><em>{ap}</em></button>
            <div className="sv-days is-dark">{D.map((d, i) => <span key={i} className={x.days.includes(i) ? 'is-on' : ''}>{d}</span>)}</div>
            <span className="sv-hl"><I d={MISSION[x.mission][0]} size={16} />{MISSION[x.mission][1]} to stop</span>
          </div>
        ) : (
          <button key={x.id} type="button" className="sv-card is-white sv-alarm-row" onClick={() => { setEditId(x.id); nav.go('edit'); }}>
            <span><b className={x.on ? '' : 'c-3'}>{t}<em>{ap}</em></b><small>{daysLabel(x.days)} · {MISSION[x.mission][1]}</small></span>
            <span onClick={e => e.stopPropagation()}><Toggle on={x.on} onChange={v => setAlarms(xs => xs.map(y => y.id === x.id ? { ...y, on: v } : y))} label="Alarm on" /></span>
          </button>
        );
      })}
      <div className="sv-grid2"><Btn kind="soft" d={P.plus} onClick={() => { const id = stamp(); setAlarms(xs => [...xs, { id, h: 8, m: 0, days: [5, 6], mission: 'walk', on: true, snooze: false, lock: false }]); setEditId(id); nav.go('edit'); }}>New alarm</Btn>
        <Btn kind="tone" d={P.alarm} onClick={() => { if (nx) setEditId(nx.id); nav.go('ring'); }}>Try it now</Btn></div>
      <Soon />
    </Screen>
  );
}
