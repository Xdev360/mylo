'use client';

import { useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react';
import Icon from './Icon';
import { useStore } from '@/lib/store';
import { dayThings, useMeta } from '@/lib/goals';
import { Roll, XpPill, useBurst } from './goals/Tick';
import { useToggleThing } from './goals/DayItems';
import { todayIso } from '@/lib/dates';

/* "Quick to-do" in C2 (877:108665 and 877:108668): an add row with its Return
   hint, then today's to-dos; ticking strikes one through. A tick plays C3's
   moment (877:109660): the row goes green with its "+20 XP" pill and the
   glass toast rises over the tab bar. A new to-do slides in under the field,
   which keeps the focus so the next one can follow straight away. */
type Hold = { id: string; y: number; x: number; t: number; lifted: boolean; moved: boolean; h: number; from: number };

export default function QuickTodo() {
  const { items, add, update, remove, replace } = useStore();
  const { all } = useMeta();
  const [burst, fire] = useBurst();
  const tick = useToggleThing(todayIso());
  const [draft, setDraft] = useState('');
  const todos = dayThings(items, all, todayIso()).filter(i => i.kind === 'todo');
  const [seen] = useState(() => new Set(todos.map(t => t.id)));
  const done = todos.filter(t => t.done).length;

  /* Hold a to-do: let go without moving to edit it, or drag it up or down to
     move it. A quick tap still ticks it. */
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [drag, setDrag] = useState<{ id: string; dy: number; to: number; h: number } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold | null>(null);
  const skipClick = useRef(false);

  // While a row is lifted the page must not scroll under the finger.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (hold.current?.lifted) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, []);

  const down = (e: RPointerEvent, id: string, index: number) => {
    if (editing) return;
    const row = e.currentTarget as HTMLElement;
    const h: Hold = { id, y: e.clientY, x: e.clientX, t: 0, lifted: false, moved: false, h: row.offsetHeight, from: index };
    hold.current = h;
    h.t = window.setTimeout(() => {
      if (hold.current !== h) return;
      h.lifted = true;
      navigator.vibrate?.(10);
      setDrag({ id, dy: 0, to: index, h: h.h });
    }, 420);
  };
  const move = (e: RPointerEvent) => {
    const h = hold.current;
    if (!h) return;
    const dy = e.clientY - h.y;
    if (!h.lifted) {
      if (Math.abs(dy) > 8 || Math.abs(e.clientX - h.x) > 8) { window.clearTimeout(h.t); hold.current = null; }
      return;
    }
    if (Math.abs(dy) > 6) h.moved = true;
    const to = Math.max(0, Math.min(todos.length - 1, h.from + Math.round(dy / h.h)));
    setDrag({ id: h.id, dy, to, h: h.h });
  };
  const up = () => {
    const h = hold.current;
    hold.current = null;
    if (!h) return;
    window.clearTimeout(h.t);
    if (!h.lifted) return;
    skipClick.current = true;
    window.setTimeout(() => { skipClick.current = false; }, 50);
    const target = drag?.to ?? h.from;
    setDrag(null);
    if (!h.moved) { const t = todos.find(x => x.id === h.id); setText(t?.title ?? ''); setEditing(h.id); return; }
    if (target === h.from) return;
    // New order of today's to-dos, written back into the full list in their old slots.
    const ids = todos.map(t => t.id);
    ids.splice(target, 0, ids.splice(h.from, 1)[0]);
    const slots = items.map((it, i) => ids.includes(it.id) ? i : -1).filter(i => i >= 0);
    const next = items.slice();
    slots.forEach((slot, k) => { next[slot] = items.find(it => it.id === ids[k])!; });
    replace(next);
  };
  const save = (e?: FormEvent) => {
    e?.preventDefault();
    if (!editing) return;
    const title = text.trim();
    if (title) update(editing, { title });
    setEditing(null);
  };
  const shift = (i: number) => {
    if (!drag) return 0;
    const from = todos.findIndex(t => t.id === drag.id);
    if (i === from) return drag.dy;
    const h = drag.h;
    if (from < drag.to && i > from && i <= drag.to) return -h;
    if (from > drag.to && i < from && i >= drag.to) return h;
    return 0;
  };

  // The + opens the field; Return or Add saves it and keeps the field open
  // for the next one. An empty field closes when you leave it.
  const [adding, setAdding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  function submit(e?: FormEvent) {
    e?.preventDefault();
    const title = draft.trim();
    if (!title) return;
    add({ kind: 'todo', title, date: todayIso() });
    setDraft('');
    field.current?.focus();
  }

  return (
    <>
      <div className="section-head">
        <h2 className="t-title-m">Quick to-do</h2>
        <span className="todo-head-right">
          {todos.length > 0 && <span className="t-body-s c-2"><Roll value={done} /> of {todos.length}</span>}
          <button type="button" className={`todo-new${adding ? ' is-open' : ''}`} aria-label={adding ? 'Close' : 'Add a quick to-do'} aria-expanded={adding}
                  onClick={() => { setAdding(a => !a); setDraft(''); setTimeout(() => field.current?.focus(), 30); }}>
            <Icon name="plus-sm" size={18} />
          </button>
        </span>
      </div>
      {(adding || todos.length > 0) && <div className="card list todo">
        {adding && <form className="todo-row todo-add is-open" onSubmit={submit}>
          <label className="sr-only" htmlFor="quick-todo">Add a quick to-do</label>
          <input ref={field} id="quick-todo" className="t-body todo-input" placeholder="What needs doing?" autoComplete="off" maxLength={120}
                 value={draft} onChange={e => setDraft(e.target.value)} enterKeyHint="enter"
                 onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } if (e.key === 'Escape') setAdding(false); }}
                 onBlur={() => { if (!draft.trim()) setTimeout(() => setAdding(false), 150); }} />
          <button type="submit" className="todo-add-btn" disabled={!draft.trim()} onMouseDown={e => e.preventDefault()}>Add</button>
        </form>}
        <div ref={list} className="todo-items">
        {todos.map((t, i) => editing === t.id ? (
          <form key={t.id} className="todo-row todo-edit" onSubmit={save}>
            <span className="todo-check" />
            <input className="t-body todo-input" value={text} autoFocus maxLength={120} enterKeyHint="done" aria-label="Edit to-do"
                   onChange={e => setText(e.target.value)} onBlur={() => save()} />
            <button type="button" className="todo-del t-body-s" onMouseDown={e => e.preventDefault()} onClick={() => { remove(t.id); setEditing(null); }}>Delete</button>
          </form>
        ) : (
          <div key={t.id} className={`row-wrap${seen.has(t.id) ? '' : ' is-new'}${drag?.id === t.id ? ' is-lifted' : ''}`}
               style={drag ? { transform: `translateY(${shift(i)}px)`, transition: drag.id === t.id ? 'none' : undefined } : undefined}>
            <div>
              <button type="button" className={`todo-row${t.done ? ' is-done' : ''}${burst === t.id ? ' is-burst' : ''}`}
                      aria-pressed={t.done}
                      onPointerDown={e => down(e, t.id, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                      onContextMenu={e => e.preventDefault()}
                      onClick={() => { if (skipClick.current) return; tick(t); if (!t.done) fire(t.id); }}>
                <span className="todo-check">{t.done && <Icon name="check" size={16} />}</span>
                <span className="t-body todo-text">{t.title}</span>
                <XpPill on={burst === t.id} />
              </button>
            </div>
          </div>
        ))}
        </div>
      </div>}
    </>
  );
}
