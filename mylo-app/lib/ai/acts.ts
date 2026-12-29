'use client';

import { addDays, fromIso, iso, todayIso } from '@/lib/core/dates';
import { TEMPLATES, dayThings, goalsOf, makeSteps, merge, rhythm, uid, useCategories, useJournal, useMeta, type Goal, type Meta, type Mood } from '@/lib/goals';
import { useMilestones } from '@/lib/apps';
import { useStore, type Item } from '@/lib/goals/store';
import { APP_STYLES, useTheme, type Mode, type StyleId } from '@/lib/mylo';

/* Everything Mylo AI can do in the app. The model answers with a list of
   these; each one is checked here before anything is shown, and nothing
   happens until the person taps. */
export type Act =
  | { do: 'add'; kind: 'task' | 'todo' | 'goal' | 'system'; title: string; date?: string; time?: string; minutes?: number; repeat?: 'daily' | 'days'; days?: number[]; category?: string; steps?: string[]; room?: boolean; remind?: boolean }
  | { do: 'edit'; id: string; title?: string; date?: string; time?: string | null; minutes?: number; repeat?: 'daily' | 'days' | 'once'; days?: number[]; category?: string; steps?: string[]; room?: boolean; remind?: boolean; note?: string }
  | { do: 'delete'; id: string }
  | { do: 'done'; id: string }
  | { do: 'open'; to: string }
  | { do: 'look'; mode?: Mode; theme?: StyleId }
  | { do: 'journal'; line: string; mood?: Mood }
  | { do: 'milestone'; id: string; title: string; date?: string; reward?: string };

const PLACES: Record<string, string> = {
  '/today': 'Today', '/calendar': 'Calendar', '/goals': 'Goals', '/goals/new': 'New goal', '/journal': 'Journal', '/focus': 'Focus timer', '/milestones': 'Milestones', '/chats': 'Chats', '/rooms': 'Rooms',
  '/friends/add': 'Find friends', '/leaderboard': 'Leaderboard', '/apps': 'Apps', '/games': 'Games', '/challenges': 'Challenges and dares', '/feed': 'Vibe', '/stories/new': 'New story', '/style': 'Dress your Mylo',
  '/themes': 'Themes', '/pets': 'Pets', '/rewards': 'Rewards', '/badges': 'Badges', '/chest': 'Sunday chest', '/receipts': 'Receipts', '/profile': 'Profile', '/profile/edit': 'Edit profile', '/streak': 'Streak', '/levels': 'Levels',
  '/notifications': 'Notifications', '/settings': 'Settings', '/settings/notifications': 'Notification settings', '/settings/privacy': 'Privacy', '/settings/password': 'Change password', '/install': 'Add to home screen', '/ai/week': 'Your week', '/report-a-bug': 'Report a bug'
};

/* What the model is told. Kept short: the server passes on 3,500 characters
   of context, and the person's own list needs most of them. */
export const GUIDE = `You control this app. Do exactly what the user asks, in their words and order. Never swap their idea for yours. If they correct you, redo it their way. To change anything put ONE item in notion_actions, always allowed: {"op":"create","title":"mylo","content":"[...]"} where content is a JSON array string of: {"do":"add","kind":"system|goal|task|todo","title","date":"YYYY-MM-DD","time":"HH:MM","minutes","repeat":"daily|days","days":[0-6, 0=Mon],"category","steps":["..."],"room":bool} {"do":"edit","id",+changed fields,"steps":[full new list]} {"do":"delete","id"} {"do":"done","id"} {"do":"open","to":path} {"do":"look","mode":"light|dark|system","theme"} {"do":"journal","line","mood":"rough|tired|okay|good|great"} {"do":"milestone","id":goalId,"title","date","reward"}. Any routine is kind system and MUST have steps: every step they said, one each. If they gave none, suggest 3 to 6. If a plan is open and they change it, send the whole plan again as add. Do not ask for a time: leave it out. Leave goals and calendar_actions empty. Reply in one or two short sentences saying what is ready to tap.`;

const str = (v: unknown, n = 80) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : undefined);
const day = (v: unknown) => { const s = str(v, 10); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(fromIso(s).getTime()) ? s : undefined; };
const time = (v: unknown) => { const m = str(v, 5)?.match(/^(\d{1,2}):(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined; };
const mins = (v: unknown) => { const n = Math.round(Number(v)); return n > 0 && n <= 1440 ? n : undefined; };
const daysOf = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : undefined);
const stepsOf = (v: unknown) => (Array.isArray(v) ? v.map(x => str(typeof x === 'string' ? x : (x as { title?: string })?.title)).filter((x): x is string => !!x).slice(0, 20) : undefined);
const oneOf = <T extends string>(v: unknown, xs: readonly T[]) => (xs as readonly string[]).includes(String(v)) ? (v as T) : undefined;
const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function readActs(raw: unknown): Act[] {
  let list = raw;
  if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const out: Act[] = [];
  for (const x of list.slice(0, 12) as Record<string, unknown>[]) {
    if (!x || typeof x !== 'object') continue;
    const id = str(x.id, 60), title = str(x.title);
    const shared = { date: day(x.date), minutes: mins(x.minutes), days: daysOf(x.days), category: str(x.category, 24), steps: stepsOf(x.steps), room: bool(x.room), remind: bool(x.remind) };
    switch (x.do) {
      case 'add': {
        if (!title) break;
        const repeat = oneOf(x.repeat, ['daily', 'days'] as const);
        const kind = oneOf(x.kind, ['task', 'todo', 'goal', 'system'] as const) ?? (repeat ? 'system' : 'task');
        out.push(clean({ do: 'add', kind, title, time: time(x.time), repeat: kind === 'system' ? repeat ?? (shared.days?.length ? 'days' : 'daily') : undefined, ...shared })); break;
      }
      case 'edit': if (id) out.push(clean({ do: 'edit', id, title, time: x.time === null || x.time === '' ? null : time(x.time), repeat: oneOf(x.repeat, ['daily', 'days', 'once'] as const), note: str(x.note, 500), ...shared })); break;
      case 'delete': case 'done': if (id) out.push({ do: x.do, id }); break;
      case 'open': { const to = str(x.to); if (to && PLACES[to]) out.push({ do: 'open', to }); break; }
      case 'look': { const mode = oneOf(x.mode, ['light', 'dark', 'system'] as const), theme = oneOf(x.theme, APP_STYLES); if (mode || theme) out.push(clean({ do: 'look', mode, theme })); break; }
      case 'journal': { const line = str(x.line, 500); if (line) out.push(clean({ do: 'journal', line, mood: oneOf(x.mood, ['rough', 'tired', 'okay', 'good', 'great'] as const) })); break; }
      case 'milestone': if (id && title) out.push(clean({ do: 'milestone', id, title, date: shared.date, reward: str(x.reward) })); break;
    }
  }
  return out;
}

/* What is in the app, said small: a short id, then the thing. */
export function useAppState() {
  const { items } = useStore();
  const { all } = useMeta();
  const { style, mode } = useTheme();
  return () => {
    const today = todayIso(), soon = iso(addDays(new Date(), 14));
    const goals = goalsOf(items, all).filter(g => !g.done).slice(-14);
    const rest = items.filter(i => (i.kind === 'task' || i.kind === 'todo') && !all[i.id]?.hidden && (i.date >= today || !i.done) && i.date <= soon).slice(-16).map(i => merge(i, all[i.id]));
    const ids: Record<string, string> = {};
    const lines = [...goals, ...rest].map((g, n) => {
      const ref = `a${n + 1}`; ids[ref] = g.id;
      const steps = g.steps.length ? ` steps: ${g.steps.map(s => s.title).join('; ')}` : '';
      return `${ref} ${g.kind} "${g.title}" ${g.repeat === 'once' ? g.date : rhythm(g)}${g.repeat === 'once' && g.time ? ` ${g.time}` : ''}${g.done || g.log.includes(today) ? ' done today' : ''}${steps}`.slice(0, 170);
    });
    let n = 0; const list = lines.filter(l => (n += l.length + 3) < 1150);
    return { ids, context: { weekday: new Date().toLocaleDateString('en-GB', { weekday: 'long' }), done: dayThings(items, all, today).filter(t => t.done).length, items: list, look: `${style} ${mode}`, places: Object.keys(PLACES).join(' '), themes: 'classic winter summer beach forest spring web blush' } };
  };
}
/* The model speaks in short ids; the app keeps the real ones. */
export const realIds = (acts: Act[], ids: Record<string, string>) =>
  acts.flatMap<Act>(a => ('id' in a ? (ids[a.id] ? [{ ...a, id: ids[a.id] }] : []) : [a]));

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const said = (d: string) => (d === todayIso() ? 'today' : d === iso(addDays(new Date(), 1)) ? 'tomorrow' : fromIso(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }));

/* One line for each change, before it happens. */
export function useSay() {
  const { items } = useStore();
  const { all } = useMeta();
  const find = (id: string): Goal | null => { const i = items.find(x => x.id === id); return i ? merge(i, all[i.id]) : null; };
  const line = (verb: string, name: string, past: string, sub?: string, steps?: string[]) => ({ title: `${verb} ${name}`, verb, name, past: `${past} ${name}`, sub, steps });
  return (a: Act) => {
    if (a.do === 'open') return line('Open', PLACES[a.to], 'Opened');
    if (a.do === 'look') { const n = [a.theme && `${a.theme === 'web' ? 'Spider web' : a.theme[0].toUpperCase() + a.theme.slice(1)} theme`, a.mode && (a.mode === 'system' ? 'Light or dark like my phone' : `${a.mode === 'dark' ? 'Dark' : 'Light'} mode`)].filter(Boolean).join(', '); return line('Switch to', n, 'Switched to'); }
    if (a.do === 'journal') return line('Write in', 'my journal', 'Wrote in', a.line);
    if (a.do === 'add') return line('Add', a.title, 'Added');
    const g = find(a.id); if (!g) return null;
    if (a.do === 'delete') return line('Delete', g.title, 'Deleted', g.repeat === 'once' ? undefined : rhythm(g) || undefined);
    if (a.do === 'done') return line('Tick', g.title, 'Ticked');
    if (a.do === 'milestone') return line('Add milestone', a.title, 'Added', [g.title, a.date && said(a.date), a.reward].filter(Boolean).join(' \u00b7 '));
    const bits = [
      a.title && a.title !== g.title && `Rename to ${a.title}`, a.date && said(a.date), a.time ? `at ${a.time}` : a.time === null ? 'any time' : null, a.minutes && `${a.minutes} min`,
      a.repeat === 'daily' ? 'every day' : a.repeat === 'once' ? 'just once' : a.days?.length ? a.days.map(d => DAY[d]).join(', ') : null, a.category, a.room === true ? 'shared with my room' : a.room === false ? 'private' : null, a.remind && 'with a reminder', a.note && 'new note'
    ].filter(Boolean).join(' \u00b7 ');
    return line('Change', g.title, 'Changed', bits || undefined, a.steps);
  };
}

/* Does them. "add" goes through the drafts, "open" and "done" are the
   screen's to do, so they are handed back. */
export function useAct() {
  const { items, update } = useStore();
  const { all, patch } = useMeta();
  const cats = useCategories();
  const { setStyle, setMode } = useTheme();
  const [, setJournal] = useJournal();
  const [, setMiles] = useMilestones();
  const one = (a: Act) => {
    if (a.do === 'look') { if (a.theme) setStyle(a.theme); if (a.mode) setMode(a.mode); return; }
    if (a.do === 'journal') { const d = todayIso(); setJournal(j => ({ ...j, [d]: { ...j[d], tags: j[d]?.tags ?? [], line: [j[d]?.line, a.line].filter(Boolean).join('\n'), mood: a.mood ?? j[d]?.mood, at: new Date().toISOString() } })); return; }
    if (!('id' in a)) return;
    const item = items.find(i => i.id === a.id); if (!item) return;
    if (a.do === 'delete') { patch(a.id, { hidden: true }); return; }
    if (a.do === 'milestone') { setMiles(m => [...m, { id: uid(), goalId: a.id, title: a.title, date: a.date, reward: a.reward, done: false }]); return; }
    if (a.do !== 'edit') return;
    const tag = a.category ? cats.list.find(c => c.label.toLowerCase() === a.category!.toLowerCase()) : undefined;
    const old = merge(item, all[item.id]);
    const m: Meta = {}; const base: Partial<Omit<Item, 'id'>> = {};
    if (a.title) { m.title = a.title; base.title = a.title; }
    if (a.date) { m.date = a.date; base.date = a.date; }
    if (a.time !== undefined) { m.time = a.time ?? undefined; base.time = a.time ?? undefined; }
    if (a.minutes) { m.minutes = a.minutes; base.minutes = a.minutes; }
    if (a.repeat) m.repeat = a.repeat; else if (a.days?.length) m.repeat = 'days';
    if (a.days) m.days = a.days;
    if (tag) { m.tag = tag; base.tag = tag; }
    // Steps they kept hold on to their ticks.
    if (a.steps) m.steps = a.steps.map(t => old.steps.find(s => s.title.toLowerCase() === t.toLowerCase()) ?? makeSteps([t])[0]);
    if (a.room !== undefined) m.room = a.room;
    if (a.remind !== undefined) m.remind = a.remind;
    if (a.note) m.note = a.note;
    if (m.repeat && m.repeat !== 'once' && item.kind !== 'system') base.kind = 'system';
    patch(a.id, m); if (Object.keys(base).length) update(a.id, base);
  };
  return (acts: Act[]) => acts.forEach(one);
}

export const templateSteps = (title: string) => TEMPLATES.find(t => t.title.toLowerCase() === title.toLowerCase())?.steps
  ?? TEMPLATES.find(t => t.title.split(' ')[0].toLowerCase() === title.split(' ')[0].toLowerCase())?.steps;
