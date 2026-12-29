'use client';

import Icon from '@/components/ui/Icon';
import type { Act } from '@/lib/ai/acts';

export type Said = { title: string; verb: string; name: string; past: string; sub?: string; steps?: string[] };

/* What Mylo is about to change, one line each, waiting for a tap. */
export default function ActCard({ acts, say, did, onDo, onKeep }: { acts: Act[]; say: (a: Act) => Said | null; did?: string[]; onDo: (a: Act[]) => void; onKeep: () => void }) {
  if (did) return did.length ? <ul className="ai-acts is-done">{did.map(t => <li key={t}><Icon name="check-14" size={14} /><span>{t}</span></li>)}</ul> : null;
  const live = acts.map(a => ({ a, s: say(a) })).filter((x): x is { a: Act; s: Said } => !!x.s);
  if (!live.length) return null;
  const all = live.map(x => x.a);
  if (live.length === 1 && live[0].a.do === 'open') return <div className="ai-acts-go"><button type="button" className="ai-btn ai-btn-dark" onClick={() => onDo(all)}>{live[0].s.title}</button></div>;
  const red = live.every(x => x.a.do === 'delete');
  return (
    <section className="pl" aria-label="Changes waiting for you">
      <ul className="pl-list">{live.map(({ a, s }, i) => (
        <li key={i} className="pl-item">
          <div className="pl-head"><span className={`pl-verb${a.do === 'delete' ? ' is-red' : ''}`}>{s.verb}</span><span className="pl-title">{s.name}</span>{s.sub && <span className="pl-sub">{s.sub}</span>}</div>
          {!!s.steps?.length && <ol className="ai-steps">{s.steps.map((t, k) => <li key={k}><i>{k + 1}</i><span>{t}</span></li>)}</ol>}
        </li>
      ))}</ul>
      <div className="pl-foot">
        <button type="button" className={`ai-btn ${red ? 'ai-btn-red' : 'ai-btn-dark'}`} onClick={() => onDo(all)}>{red ? (live.length === 1 ? 'Delete' : `Delete all ${live.length}`) : live.length === 1 ? 'Do it' : `Do all ${live.length}`}</button>
        <button type="button" className="ai-btn ai-btn-soft" onClick={onKeep}>{red ? 'Keep it' : 'Not now'}</button>
      </div>
    </section>
  );
}
