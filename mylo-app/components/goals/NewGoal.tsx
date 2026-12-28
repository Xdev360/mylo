'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import Icon from '../Icon';
import Sheet from '../Sheet';
import { useStore } from '@/lib/store';
import { useHydrated } from '@/lib/local';
import { todayIso } from '@/lib/dates';
import { StepsEditor } from './Steps';
import { TEMPLATES, TONE, goalsOf, makeSteps, merge, templateOf, useCategories, useMeta, type Meta, type Repeat, type Step, type Tag, type Template } from '@/lib/goals';
import type { Tone } from '@/lib/parse';
import { canGoBack, goBack, stampNav } from '@/components/NavMotion';
import { SlidePill, useSlidePill } from '../SlidePill';

/* D3 · New goal, repeat built in (878:114556). First pick a goal (done once)
   or a system (a routine that repeats); a system can start from a template.
   ?repeat=daily opens on System, ?template=<id> fills one in, ?edit=<id>
   opens a goal filled in. Categories are yours to add to. */
const SYSTEM_REPEATS: { id: Repeat; label: string }[] = [{ id: 'daily', label: 'Every day' }, { id: 'days', label: 'Some days' }];
const TONES: Tone[] = ['green', 'amber', 'blue', 'red', 'purple', 'pink', 'teal', 'orange', 'grey'];
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function NewGoal() {
  const ready = useHydrated();
  return ready ? <Form /> : <main className="screen on-desk" aria-busy="true" />;
}

function Form() {
  const router = useRouter();
  const q = useSearchParams();
  const { items, add } = useStore();
  const { all, patch } = useMeta();
  const editId = q.get('edit');
  const editing = editId ? items.find(i => i.id === editId) : undefined;
  const start = editing ? merge(editing, all[editing.id]) : null;

  const cats = useCategories();
  const tpl = templateOf(q.get('template'));
  const tagFor = (label: string) => cats.list.find(c => c.label === label);
  const [title, setTitle] = useState(start?.title ?? tpl?.title ?? q.get('title') ?? '');
  const [tag, setTag] = useState<Tag | undefined>(start?.tag ?? (tpl ? tagFor(tpl.tag) : undefined));
  const [kind, setKind] = useState<'goal' | 'system'>(start ? (start.repeat === 'once' ? 'goal' : 'system') : tpl || q.get('repeat') ? 'system' : 'goal');
  const [repeat, setRepeat] = useState<Repeat>(start?.repeat && start.repeat !== 'once' ? start.repeat : tpl?.repeat ?? 'daily');
  const [days, setDays] = useState<number[]>(start?.days.length ? start.days : tpl?.days ?? []);
  const [time, setTime] = useState(start?.time ?? tpl?.time ?? '');
  const [steps, setSteps] = useState<Step[]>(() => start?.steps ?? makeSteps(tpl?.steps ?? []));
  const [newCat, setNewCat] = useState(false);
  const [catName, setCatName] = useState('');
  const [catTone, setCatTone] = useState<Tone>('blue');
  const kindSeg = useSlidePill<HTMLDivElement>(kind);
  const [room, setRoom] = useState(!!start?.room);
  const [parent, setParent] = useState(start?.parent);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const seg = useSlidePill<HTMLDivElement>(`${repeat}|${kind}`);
  const applyTemplate = (t: Template) => {
    setTitle(t.title); setRepeat(t.repeat); setDays(t.days); setTime(t.time ?? ''); setSteps(makeSteps(t.steps));
    const c = tagFor(t.tag); if (c) setTag(c);
  };

  const parents = goalsOf(items, all).filter(g => g.id !== editId && !g.done);
  const parentGoal = parents.find(g => g.id === parent);

  function save() {
    const t = title.trim();
    if (!t) { input.current?.focus(); return; }
    const rep: Repeat = kind === 'goal' ? 'once' : repeat === 'days' && !days.length ? 'daily' : repeat;
    const meta: Meta = { repeat: rep, days: rep === 'days' ? days : [], room, parent, time: time || undefined, tag, steps: steps.filter(s => s.title.trim()) };
    if (editing) {
      patch(editing.id, { ...meta, title: t });
      if (canGoBack()) goBack(router); else router.replace(`/goals/${editing.id}`);
      return;
    }
    setSaving(true);
    const id = add({ kind: rep === 'once' ? 'goal' : 'system', title: t, date: q.get('date') ?? todayIso(), time: time || undefined, tag });
    patch(id, meta);
    // The form gives way to the goal it made: back from there skips the form.
    stampNav('push');
    router.replace(`/goals/${id}`);
  }

  const close = () => (canGoBack() ? goBack(router) : router.replace('/goals'));

  return (
    <main className="screen on-desk g-form">
      <header className="screen-header">
        <button type="button" className="back-btn" aria-label="Close" onClick={close}><Icon name="goals/nav-close" size={20} /></button>
        <h1 className="screen-header-title">{editing ? 'Edit' : kind === 'system' ? 'New system' : 'New goal'}</h1>
        <div className="screen-header-actions" />
      </header>

      <div ref={kindSeg} className="g-seg g-seg-40 slide-track" role="radiogroup" aria-label="Goal or system">
        <SlidePill />
        <button type="button" role="radio" aria-checked={kind === 'goal'} className="g-seg-btn" onClick={() => setKind('goal')}>Goal</button>
        <button type="button" role="radio" aria-checked={kind === 'system'} className="g-seg-btn" onClick={() => setKind('system')}>System</button>
      </div>
      <p className="g-kind-help t-body-s c-2">{kind === 'goal' ? 'Something you finish once, like run a 10k or launch the site.' : 'A routine made of steps, on the days you pick. Tick each step as you go.'}</p>

      {kind === 'system' && !editing && (
        <div className="g-field">
          <span className="t-body-s c-2" id="g-tpl">Start from a template</span>
          <div className="g-tpls" role="list" aria-labelledby="g-tpl">
            {TEMPLATES.map(t => {
              const c = tagFor(t.tag); const on = title === t.title;
              return (
                <button key={t.id} type="button" role="listitem" className={`g-tpl${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => applyTemplate(t)}>
                  <span className="g-tpl-dot" style={{ background: c ? TONE[c.tone].ink : 'var(--ink)' }} />
                  <span className="g-tpl-title">{t.title}</span>
                  <span className="g-tpl-note">{t.note}</span>
                  <span className="g-tpl-steps">{t.steps.length} steps</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <label className="g-field">
        <span className="t-body-s c-2">{kind === 'system' ? 'Name your routine' : 'What do you want to do?'}</span>
        <input ref={input} className="g-input" value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'system' ? 'Morning routine' : 'Run a 10k'} enterKeyHint="done" />
      </label>

      <div className="g-field">
        <span className="t-body-s c-2">{kind === 'system' ? 'Steps, in order' : 'Steps to get there'}</span>
        <StepsEditor id="g-new-step" steps={steps} onChange={setSteps} hint={!steps.length && kind === 'goal' ? 'First step, like sign up for the race' : undefined} />
      </div>

      <div className="g-field">
        <span className="t-body-s c-2" id="g-type">Category</span>
        <div className="g-types" role="radiogroup" aria-labelledby="g-type">
          {cats.list.map(t => {
            const on = tag?.label === t.label;
            return (
              <button key={t.label} type="button" role="radio" aria-checked={on} className={`g-type${on ? ' is-on' : ''}`}
                      style={on ? { background: TONE[t.tone].tint } : undefined} onClick={() => setTag(on ? undefined : t)}>
                <span className="g-type-dot" style={{ background: TONE[t.tone].ink }} />{t.label}
              </button>
            );
          })}
          <button type="button" className="g-type is-add" onClick={() => setNewCat(true)}><Icon name="plus-18" size={16} />New</button>
        </div>
      </div>

      {kind === 'system' && <div className="g-field">
        <span className="t-body-s c-2" id="g-repeat">How often</span>
        <div ref={seg} className="g-seg g-seg-40 slide-track" role="radiogroup" aria-labelledby="g-repeat">
          <SlidePill />
          {SYSTEM_REPEATS.map(r => (
            <button key={r.id} type="button" role="radio" aria-checked={repeat === r.id} className="g-seg-btn" onClick={() => setRepeat(r.id)}>{r.label}</button>
          ))}
        </div>
        {repeat === 'days' && (
          <div className="g-days" role="group" aria-label="Days">
            {LETTERS.map((l, i) => (
              <button key={i} type="button" className="g-day" aria-pressed={days.includes(i)} aria-label={DAY_NAMES[i]}
                      onClick={() => setDays(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i].sort())}>{l}</button>
            ))}
          </div>
        )}
      </div>}

      <div className="g-rows">
        <label className="g-set">
          <span className="g-set-icon"><Icon name="goals/time" size={24} /></span>
          <span className="g-set-text"><span className="g-set-title">Time</span></span>
          <span className="g-set-value">{time || 'Any time'}</span>
          <input ref={timeRef} type="time" className="g-time-input" value={time} onChange={e => setTime(e.target.value)} aria-label="Time" />
        </label>
        {/* Private or shared, said plainly as the goal is made. */}
        <div className="g-set g-who">
          <span className="g-set-icon"><Icon name="goals/room" size={24} /></span>
          <span className="g-set-text"><span className="g-set-title">Who sees it</span><span className="t-body-s c-2">{room ? 'Your room sees it and how it\u2019s going' : 'Only you'}</span></span>
          <span className="g-seg g-seg-40 g-who-seg" role="radiogroup" aria-label="Who sees it">
            <button type="button" role="radio" aria-checked={!room} className="g-seg-btn" onClick={() => setRoom(false)}>Private</button>
            <button type="button" role="radio" aria-checked={room} className="g-seg-btn" onClick={() => setRoom(true)}>Room</button>
          </span>
        </div>
        <button type="button" className="g-set is-tall" onClick={() => setPicking(true)}>
          <span className="g-set-icon"><Icon name="goals/goal-target" size={24} /></span>
          <span className="g-set-text"><span className="g-set-title">Part of a bigger goal</span>{parentGoal && <span className="t-body-s c-2">{parentGoal.title}</span>}</span>
          <Icon name="chevron-right" size={22} className="c-3" />
        </button>
      </div>


      <div className="g-form-foot">
        <button type="button" className={`g-btn-ink${title.trim() ? '' : ' is-off'}`} onClick={save} disabled={saving} aria-disabled={!title.trim() || undefined}>{kind === 'system' ? 'Save system' : 'Save goal'}</button>
      </div>

      <Sheet open={newCat} onClose={() => setNewCat(false)} title="New category">
        <label className="g-field">
          <span className="t-body-s c-2">Name</span>
          <input className="g-input" value={catName} maxLength={18} onChange={e => setCatName(e.target.value)} placeholder="Family" autoFocus />
        </label>
        <div className="g-field">
          <span className="t-body-s c-2" id="g-cat-tone">Colour</span>
          <div className="g-tones" role="radiogroup" aria-labelledby="g-cat-tone">
            {TONES.map(t => (
              <button key={t} type="button" role="radio" aria-checked={catTone === t} aria-label={t} className="g-tone"
                      style={{ background: TONE[t].tint, color: TONE[t].ink }} onClick={() => setCatTone(t)}><span /></button>
            ))}
          </div>
        </div>
        {cats.list.length > 4 && (
          <div className="g-field">
            <span className="t-body-s c-2">Your categories</span>
            <div className="g-types">
              {cats.list.slice(4).map(c => (
                <button key={c.label} type="button" className="g-type" onClick={() => { cats.remove(c.label); if (tag?.label === c.label) setTag(undefined); }} aria-label={`Remove ${c.label}`}>
                  <span className="g-type-dot" style={{ background: TONE[c.tone].ink }} />{c.label}<Icon name="goals/nav-close" size={14} />
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className={`g-btn-ink${catName.trim() ? '' : ' is-off'}`} disabled={!catName.trim()}
                onClick={() => { const t = cats.add({ label: catName, tone: catTone }); if (t) setTag(t); setCatName(''); setNewCat(false); }}>Add category</button>
      </Sheet>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Part of a bigger goal">
        <div className="g-steps" role="radiogroup" aria-label="Part of a bigger goal">
          {parents.map(g => (
            <button key={g.id} type="button" role="radio" aria-checked={parent === g.id} className="g-step"
                    onClick={() => { setParent(parent === g.id ? undefined : g.id); setPicking(false); }}>
              <span className={`g-check${parent === g.id ? ' is-done' : ''}`} style={{ '--c': '22px' } as React.CSSProperties}>{parent === g.id && <Icon name="goals/check-bold-16" size={13} />}</span>
              <span className="t-body">{g.title}</span>
            </button>
          ))}
          {parents.length === 0 && <p className="g-step t-body c-2">No goals yet.</p>}
        </div>
      </Sheet>
    </main>
  );
}
