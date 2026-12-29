import test from 'node:test';
import assert from 'node:assert/strict';
import { readRoutine, splitSteps } from '../lib/goals/understand';
import { readActs } from '../lib/ai/acts';
import { GATES, RELEASES, featureOf, gate, isStaff, type Feature } from '../lib/apps/index';
import { stepsOn, tickStep, TEMPLATES, type Goal } from '../lib/goals/index';
import { heard } from '../components/ai/useDictation';
import { detectBrowser } from '../lib/account/system';

test('steps someone lists are kept, in their order', () => {
  const want = ['Wake up', 'Pray nafl', 'Pray fajr', 'Read 2 pages of Baqarah'];
  for (const t of ['Set a morning routine: waking up, praying nafl, praying fajr, reading 2 pages of Baqarah',
    'set a morning routine waking up praying nafl praying fajr reading 2 pages of Baqarah',
    'set a morning routine for me whereby I wake up I pray nafl I pray fajr then I read 2 pages of Baqarah']) {
    assert.deepEqual(readRoutine(t)?.steps, want, t); assert.equal(readRoutine(t)?.title, 'Morning routine');
  }
  const gym = readRoutine('Gym routine on monday, wednesday and friday at 6pm: warm up, squats, stretch');
  assert.deepEqual(gym, { title: 'Gym routine', steps: ['Warm up', 'Squats', 'Stretch'], time: '18:00', repeat: 'days', days: [0, 2, 4] });
  assert.equal(readRoutine('buy milk at 5pm'), null); assert.equal(readRoutine('How does a routine work?'), null);
  assert.ok(splitSteps('1. Clear desk\n2. Read chapter 4').length === 2);
});

test('a time said without am or pm is the time, not a step', () => {
  const at = (t: string) => { const r = readRoutine(t); return [r?.time, r?.steps.length, r?.steps[0]]; };
  assert.deepEqual(at('set my morning routine for 5:30, waking up, praying fajr, reading 2 pages of Quran, stretching'), ['05:30', 4, 'Wake up']);
  assert.deepEqual(at('Set my morning routine for 5:30 a.m. Wake up, pray, drink a glass of water, read 2 pages'), ['05:30', 4, 'Wake up']);
  assert.deepEqual(at('morning routine for 6am: wake up, stretch, pray'), ['06:00', 3, 'Wake up']);
  assert.deepEqual(at('night routine at 10: brush teeth, read, sleep'), ['22:00', 3, 'Brush teeth']);
  assert.deepEqual(at('evening routine by 7 o\'clock, cook, clean, plan tomorrow'), ['19:00', 3, 'Cook']);
  assert.deepEqual(at('morning routine: read for 30 minutes, walk for 20 minutes, stretch'), [undefined, 3, 'Read for 30 minutes']);
  assert.deepEqual(at('morning routine: run for 5 km, shower, pray'), [undefined, 3, 'Run for 5 km']);
});

test('every ready-made routine has steps', () => { for (const t of TEMPLATES) assert.ok(t.steps.length >= 3, t.title); });

test('a routine\'s steps start fresh each day, and unticking one undoes the day', () => {
  const g = { repeat: 'daily', log: [], steps: [{ id: 'a', title: 'A', done: false }, { id: 'b', title: 'B', done: false }] } as unknown as Goal;
  const one = tickStep({}, g, 'a', '2026-12-28'); assert.deepEqual(one.stepLog, { '2026-12-28': ['a'] });
  const g2 = { ...g, ...one, log: ['2026-12-28'] } as Goal;
  assert.ok(stepsOn(g2, '2026-12-28').every(s => s.done)); assert.ok(stepsOn(g2, '2026-12-29').every(s => !s.done));
  assert.deepEqual(tickStep({ log: ['2026-12-28'] }, g2, 'b', '2026-12-28').log, []);
});

test('only known, well-formed changes get through from the model', () => {
  const acts = readActs(JSON.stringify([{ do: 'add', kind: 'system', title: 'X', steps: ['a', '', 'b'], time: '25:00' }, { do: 'open', to: 'https://evil.example' }, { do: 'open', to: '/themes' }, { do: 'wipe' }, { do: 'delete' }, { do: 'look', mode: 'dark', theme: 'nope' }]));
  assert.deepEqual(acts, [{ do: 'add', kind: 'system', title: 'X', repeat: 'daily', steps: ['a', 'b'] }, { do: 'open', to: '/themes' }, { do: 'look', mode: 'dark' }]);
  assert.deepEqual(readActs('not json'), []);
});

test('who can open what at launch', () => {
  const staff = [{ badge: 'founder' }, { badge: 'tester' }, { is_admin: true }], open = [null, undefined, {}, { badge: null }, { badge: 'other' }, { is_admin: false }, { is_admin: 'true' }];
  for (const p of staff) assert.equal(isStaff(p), true); for (const p of open) assert.equal(isStaff(p), false);
  for (const f of Object.keys(GATES) as Feature[]) {
    assert.equal(gate(f, 0, true), 'open', f);
    if (!RELEASES.includes(GATES[f].release)) assert.equal(gate(f, 9, false), 'release', f);
  }
  assert.equal(gate('vibes', 0), 'open'); assert.equal(gate('chest', 0), 'level');
  assert.equal(featureOf('/pets'), 'pets'); assert.equal(featureOf('/petsy'), null); assert.equal(featureOf('/games/chess'), 'games'); assert.equal(featureOf('/today'), null);
});

test('words heard: Android repeats are not doubled', () => {
  const r = (...xs: [string, boolean][]) => Object.assign(xs.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal }))) as never;
  assert.deepEqual(heard(r(['set', true], ['set a', true], ['set a routine', true])), { final: 'set a routine', interim: '' });
  assert.deepEqual(heard(r(['wake up', true], ['then pray', false])), { final: 'wake up', interim: 'then pray' });
});

test('the install guide knows the browser', () => {
  const v = (s: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${s}`;
  assert.equal(detectBrowser(v('Version/26.0 Mobile/15E148 Safari/604.1')), 'safari'); assert.equal(detectBrowser(v('Version/17.5 Mobile/15E148 Safari/604.1')), 'safari-old');
  assert.equal(detectBrowser(v('CriOS/140.0 Mobile/15E148 Safari/604.1')), 'chrome'); assert.equal(detectBrowser(v('Mobile/15E148 Instagram 390.0')), 'inapp');
});
