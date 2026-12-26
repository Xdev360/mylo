'use client';

import { useState } from 'react';
import { useRooms, ME } from '@/lib/rooms';
import { Avatar } from '@/components/rooms/ui';
import { Btn, Dock, Footer, I, MyloMove, P, Pill, Ring, Row, Screen, Seg, Soon, Stats, Tile, Toggle, Top, Round, useStack } from './kit';

/* Stride (v3, 39:435): runs and walks from Strava, in Mylo's look. Connect,
   your week, activities, a run, a walk, goals and the room. Strava isn't
   connected yet, so the screens show your goals and stay empty of runs until
   it opens. */
type S = 'connect' | 'home' | 'list' | 'run' | 'walk' | 'goals' | 'room';
const TABS: [string, string][] = [[P.home, 'Home'], [P.list, 'Activities'], [P.chart, 'Goals'], [P.users, 'Room']];
const TAB_S: S[] = ['home', 'list', 'goals', 'room'];
const Powered = () => <p className="sv-strava-by">Powered by Strava</p>;
const MapArt = ({ h = 200 }: { h?: number }) => (
  <svg className="sv-map" viewBox={`0 0 350 ${h}`} preserveAspectRatio="none" aria-hidden>
    <rect width="350" height={h} rx="24" fill="#EEF2EA" />
    <path d={`M0 ${h * .2} L350 ${h * .32} M0 ${h * .62} L350 ${h * .78} M60 0 L95 ${h} M205 0 L175 ${h} M290 0 L315 ${h}`} stroke="#fff" strokeWidth="9" />
    <path d={`M0 ${h * .45} L350 ${h * .52}`} stroke="#fff" strokeWidth="15" />
    <rect x="225" y={h * .08} width="62" height={h * .17} rx="9" fill="#D7E8CF" />
  </svg>
);

export default function Stride() {
  const nav = useStack<S>('connect');
  const { rooms } = useRooms();
  const room = rooms.find(r => r.members.length > 1) ?? rooms[0];
  const [km, setKm] = useState(15);
  const [steps, setSteps] = useState(8000);
  const [tick, setTick] = useState(true);
  const [filter, setFilter] = useState(0);
  const dock = <Dock items={TABS} on={Math.max(0, TAB_S.indexOf(nav.top))} onTab={i => nav.tab(TAB_S[i])} />;
  const close = <Round d={P.x} label="Close Stride" href="/apps" />;

  if (nav.top === 'connect') return (
    <Screen tone="stride">
      <Top title="" close onBack={nav.back} />
      <div className="sv-illo"><MyloMove move="wave" size={170} /></div>
      <div className="sv-titleblock is-c"><h1 className="sv-h1">Connect Strava</h1><p className="c-3">Your runs and walks land here</p></div>
      <div className="sv-card sv-list">
        <Row lead={<Tile d={P.run} kind="white" />} title="Runs" sub="Distance, pace, splits" />
        <Row lead={<Tile d={P.walk} kind="white" />} title="Walks" sub="Steps and distance" />
        <Row lead={<Tile d={P.lock} kind="white" />} title="Only ticks are shared" sub="Never your route" />
      </div>
      <Footer>
        <button type="button" className="sv-btn is-strava" disabled aria-label="Connect with Strava, coming soon"><I d={P.link} size={18} />Connect with Strava · soon</button>
        <Btn kind="soft" onClick={() => nav.tab('home')}>Look around first</Btn>
        <Powered />
      </Footer>
    </Screen>
  );
  if (nav.top === 'list') return (
    <Screen tone="stride" dock={dock}>
      <Top big title="Activities" right={close} />
      <Seg items={['All', 'Runs', 'Walks']} on={filter} onPick={setFilter} />
      <div className="sv-empty"><span className="sv-minimap"><svg viewBox="0 0 64 64" width="64" height="64"><path d="M2 22 L62 30 M20 2 L28 62" stroke="#fff" strokeWidth="4" /><path d="M12 48 C20 36 28 38 34 30 C40 22 46 26 52 14" stroke="var(--sv-tone)" strokeWidth="3.5" fill="none" strokeLinecap="round" /></svg></span>
        <p>Your {['runs and walks', 'runs', 'walks'][filter]} from Strava show here, day by day.</p>
        <Btn kind="soft" onClick={() => nav.go(filter === 2 ? 'walk' : 'run')}>See how {filter === 2 ? 'a walk' : 'a run'} looks</Btn></div>
    </Screen>
  );
  if (nav.top === 'run') return (
    <Screen tone="stride">
      <Top title="A run" sub="How it will look" onBack={nav.back} right={<Round d={P.share} label="Share" />} />
      <div className="sv-mapwrap"><MapArt h={220} /><div className="sv-mapstrip"><Stats dark items={[['Distance', '--', 'km'], ['Pace', '--', '/km'], ['Time', '--']]} /></div></div>
      <div className="sv-card sv-col"><Stats items={[['Elevation', '--', 'm'], ['Heart rate', '--', 'bpm'], ['Burned', '--', 'kcal']]} /></div>
      <div className="sv-card is-white"><b>Splits</b><p className="sv-note">Each kilometre and your pace, from Strava.</p></div>
      <Powered />
    </Screen>
  );
  if (nav.top === 'walk') return (
    <Screen tone="stride">
      <Top title="A walk" sub="How it will look" onBack={nav.back} />
      <div className="sv-center"><Ring pct={0} size={210} stroke={16} track="#E8F6F4"><I d={P.walk} size={26} className="sv-walk-t" /><b className="sv-num-xl">0</b><small className="c-3">of {steps.toLocaleString()} steps today</small></Ring></div>
      <div className="sv-card"><Stats items={[['Distance', '--', 'km'], ['Time', '--', 'min'], ['Burned', '--', 'kcal']]} /></div>
      <Powered />
    </Screen>
  );
  if (nav.top === 'goals') return (
    <Screen tone="stride" dock={dock}>
      <Top big title="Goals" right={close} />
      {[[P.run, 'Runs each week', km, 'km', () => setKm(k => Math.max(1, k - 1)), () => setKm(k => k + 1)], [P.walk, 'Steps each day', steps, '', () => setSteps(s => Math.max(1000, s - 500)), () => setSteps(s => s + 500)]].map(([d, t, v, u, dn, up]) => (
        <div key={t as string} className="sv-card is-white sv-goal"><Row lead={<Tile d={d as string} />} title={t as string} sub="Set by you" />
          <div className="sv-stepper is-big"><button type="button" className="sv-round" aria-label="Less" onClick={dn as () => void}><I d={P.minus} /></button><b className="sv-num-l">{(v as number).toLocaleString()}<em>{u as string}</em></b><button type="button" className="sv-round" aria-label="More" onClick={up as () => void}><I d={P.plus} /></button></div></div>
      ))}
      <div className="sv-card"><Row lead={<Tile d={P.users} kind="white" />} title="Tick my rooms" sub="When I run or walk" right={<Toggle on={tick} onChange={setTick} label="Tick my rooms" />} /></div>
    </Screen>
  );
  if (nav.top === 'room') return (
    <Screen tone="stride" dock={dock}>
      <Top big kicker="Room" title={room?.name ?? 'Your room'} right={close} />
      {room ? <>
        <div className="sv-dark is-row"><Ring pct={0} size={76} stroke={8} track="#2E2E36"><b className="c-w">0/{room.members.length}</b></Ring><div><b className="c-w">Moved today</b><small>Only ticks are shared</small></div></div>
        <h2 className="sv-h3">Today</h2>
        <div className="sv-card is-white sv-list">{room.members.map(p => <Row key={p.id} lead={<Avatar name={p.name} size={40} id={p.id === ME ? undefined : p.id} me={p.id === ME} />} title={p.id === ME ? 'You' : p.name} right={<Pill>Not yet</Pill>} />)}</div>
      </> : <div className="sv-empty"><p>Join a room with friends to see who moved today.</p></div>}
    </Screen>
  );
  // Home
  return (
    <Screen tone="stride" dock={dock}>
      <Top big kicker="This week" title="Stride" right={close} />
      <div className="sv-dark is-row"><Ring pct={0} size={96} stroke={10} track="#2E2E36"><b className="c-w">0</b><small>of {km} km</small></Ring>
        <div className="sv-col"><span className="sv-hl"><I d={P.run} size={18} />0 runs</span><span className="sv-hl is-walk"><I d={P.walk} size={18} />0 of {steps.toLocaleString()} steps</span></div></div>
      <div className="sv-card is-white">
        <Row lead={<Tile d={P.run} />} title="No activities yet" sub="Runs and walks from Strava land here" />
        <MapArt h={140} />
        <Btn kind="soft" onClick={() => nav.go('run')}>See how a run looks</Btn>
      </div>
      <Footer><button type="button" className="sv-btn is-strava" onClick={() => nav.tab('connect')}><I d={P.link} size={18} />Connect Strava</button></Footer>
      <Soon />
    </Screen>
  );
}
