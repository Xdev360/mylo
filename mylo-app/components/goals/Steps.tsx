'use client';

import { useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { TEMPLATES, stepsOn, tickStep, uid, useMeta, type Goal, type Step } from '@/lib/goals';
import { todayIso } from '@/lib/core/dates';
import { tap } from '@/lib/core/spring';
import { useStore } from '@/lib/goals/store';
import { askProof, dropProof } from '@/lib/goals/proof';
import { useAnnounce, useCelebrate } from './Tick';

/* A routine is its steps. StepsEditor writes them (a new system, an edit, a
   draft from Mylo); StepsList ticks them, fresh each day the routine is on. */

const H = 52;
export function StepsEditor({ steps, onChange, id = 'steps', hint }: { steps: Step[]; onChange: (s: Step[]) => void; id?: string; hint?: string }) {
  const [draft, setDraft] = useState('');
  const [drag, setDrag] = useState<{ i: number; dy: number } | null>(null);
  const from = useRef(0);
  const add = () => { const t = draft.trim(); if (!t) return; onChange([...steps, { id: uid(), title: t.slice(0, 80), done: false }]); setDraft(''); };
  const to = drag ? Math.max(0, Math.min(steps.length - 1, drag.i + Math.round(drag.dy / H))) : 0;
  const shift = (i: number) => {
    if (!drag) return 0;
    if (i === drag.i) return drag.dy;
    if (i > drag.i && i <= to) return -H;
    if (i < drag.i && i >= to) return H;
    return 0;
  };
  const move = (i: number, by: number) => { const j = i + by; if (j < 0 || j >= steps.length) return; const n = [...steps]; const [x] = n.splice(i, 1); n.splice(j, 0, x); onChange(n); tap(8); };
  return (
    <div className="stp" role="group" aria-label="Steps">
      {steps.map((s, i) => (
        <div key={s.id} className={`stp-row${drag?.i === i ? ' is-drag' : ''}`} style={drag ? { transform: `translateY(${shift(i)}px)`, transition: drag.i === i ? 'none' : undefined } : undefined}>
          <span className="stp-n">{i + 1}</span>
          <input className="stp-in" value={s.title} maxLength={80} aria-label={`Step ${i + 1}`} enterKeyHint="done"
                 onChange={e => onChange(steps.map(x => x.id === s.id ? { ...x, title: e.target.value } : x))} onBlur={() => { if (!s.title.trim()) onChange(steps.filter(x => x.id !== s.id)); }} />
          <button type="button" className="stp-x" aria-label={`Remove ${s.title}`} onClick={() => onChange(steps.filter(x => x.id !== s.id))}><Icon name="close" size={16} /></button>
          <button type="button" className="stp-grip" aria-label={`Move ${s.title}. Use the up and down arrow keys`}
                  onKeyDown={e => { if (e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); } if (e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); } }}
                  onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); from.current = e.clientY; setDrag({ i, dy: 0 }); tap(8); }}
                  onPointerMove={e => { if (drag) setDrag({ i: drag.i, dy: e.clientY - from.current }); }}
                  onPointerUp={() => { if (drag && to !== drag.i) move(drag.i, to - drag.i); setDrag(null); }} onPointerCancel={() => setDrag(null)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M5 9h14M5 15h14" /></svg>
          </button>
        </div>
      ))}
      {steps.length < 20 && (
        <div className="stp-row is-add">
          <span className="stp-n"><Icon name="plus-sm" size={16} /></span>
          <label className="sr-only" htmlFor={id}>Add a step</label>
          <input id={id} className="stp-in" value={draft} maxLength={80} placeholder={hint ?? (steps.length ? 'Add another step' : 'First step, like drink water')} enterKeyHint="next"
                 onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} onBlur={add} />
        </div>
      )}
    </div>
  );
}

/* Tick one step: a photo of it first, then it counts. The last one finishes
   the whole routine by itself; there is nothing else to press. */
function useStepTick(day = todayIso()) {
  const { patch } = useMeta();
  const { toggle } = useStore();
  const celebrate = useCelebrate(), announce = useAnnounce();
  return async (g: Goal, stepId: string, onAll?: () => void) => {
    const now = stepsOn(g, day), s = now.find(x => x.id === stepId); if (!s) return;
    const pid = `${g.id}:${stepId}`;
    if (!s.done && !(await askProof({ id: pid, day, title: `${g.title} \u00b7 ${s.title}`, tag: g.tag?.label }))) return;
    if (s.done) void dropProof(pid, day);
    patch(g.id, m => tickStep(m, g, stepId, day)); tap(s.done ? 4 : 10);
    if (s.done) { if (g.repeat === 'once' && g.done) toggle(g.id); return; }
    const n = now.filter(x => x.done).length + 1;
    if (n < now.length) { announce({ line: `${n} of ${now.length} steps done`, sub: g.title }); return; }
    if (g.repeat === 'once') { if (!g.done) toggle(g.id); }
    else patch(g.id, m => ({ log: [...(m.log ?? []).filter(d => d !== day), day] }));
    celebrate({ sub: g.title }); onAll?.();
  };
}

export function StepsList({ g, day = todayIso(), onAll, bare }: { g: Goal; day?: string; onAll?: () => void; bare?: boolean }) {
  const { patch } = useMeta();
  const tick = useStepTick(day);
  const [draft, setDraft] = useState('');
  const [edit, setEdit] = useState(false);
  const list = stepsOn(g, day);
  const n = list.filter(s => s.done).length;
  const add = () => { const t = draft.trim(); if (!t) return; patch(g.id, m => ({ steps: [...(m.steps ?? []), { id: uid(), title: t.slice(0, 80), done: false }] })); setDraft(''); };
  const idea = !list.length && g.repeat !== 'once' ? TEMPLATES.find(t => t.title.toLowerCase() === g.title.trim().toLowerCase()) : undefined;
  if (edit) return (
    <>
      <div className="g-label-row"><span className="t-label c-3">Steps</span><span className="spacer" /><button type="button" className="stp-edit" onClick={() => setEdit(false)}>Done</button></div>
      <StepsEditor id={`se-${g.id}`} steps={g.steps} onChange={steps => patch(g.id, { steps })} />
    </>
  );
  return (
    <>
      {!bare && <div className="g-label-row"><span className="t-label c-3">{g.repeat === 'once' ? 'Steps' : 'Steps today'}</span><span className="spacer" />
        {list.length > 0 && <><span className="g-meta">{n} of {list.length}</span><button type="button" className="stp-edit" onClick={() => setEdit(true)}>Edit</button></>}</div>}
      <div className={bare ? 'stp-list is-bare' : 'g-steps stp-list'}>
        {list.map(s => (
          <button key={s.id} type="button" className={`g-step${s.done ? ' is-done' : ''}`} aria-pressed={s.done} onClick={() => void tick(g, s.id, onAll)}>
            <span className={`g-check${s.done ? ' is-done' : ''}`} style={{ '--c': '22px' } as React.CSSProperties}>{s.done && <Icon name="goals/check-bold-16" size={13} />}</span>
            <span className="t-body">{s.title}</span>
            {!s.done && <Icon name="goals/camera" size={18} className="stp-cam" />}
          </button>
        ))}
        {idea && <button type="button" className="g-step stp-idea" onClick={() => patch(g.id, { steps: idea.steps.map(t => ({ id: uid(), title: t, done: false })) })}><Icon name="sparkles" size={18} /><span className="t-body">Use Mylo&rsquo;s {idea.steps.length} steps</span></button>}
        {!bare && <form className="g-step g-step-add" onSubmit={e => { e.preventDefault(); add(); }}>
          <span className="todo-plus"><Icon name="plus-sm" size={16} /></span>
          <label className="sr-only" htmlFor={`sa-${g.id}`}>Add a step</label>
          <input id={`sa-${g.id}`} className="t-body todo-input" placeholder="Add a step" value={draft} onChange={e => setDraft(e.target.value)} enterKeyHint="done" />
        </form>}
      </div>
    </>
  );
}
