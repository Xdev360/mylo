'use client';

import Icon from '../Icon';
import type { Act } from '@/lib/acts';

/* What Mylo is about to change, one line each, waiting for a tap. */
export default function ActCard({ acts, say, did, onDo }: { acts: Act[]; say: (a: Act) => { title: string; sub?: string; steps?: string[] } | null; did?: string[]; onDo: (a: Act[]) => void }) {
  if (did) return <ul className="ai-acts is-done">{did.map(t => <li key={t}><Icon name="check-14" size={14} />{t}</li>)}</ul>;
  const live = acts.filter(a => say(a));
  if (!live.length) return null;
  const only = live.length === 1 && live[0].do === 'open' ? say(live[0])!.title : null;
  if (only) return <div className="ai-acts-go"><button type="button" className="ai-btn ai-btn-dark" onClick={() => onDo(live)}>{only}</button></div>;
  const red = live.some(a => a.do === 'delete');
  return (
    <div className="ai-acts-card">
      <ul className="ai-acts">{live.map((a, i) => { const s = say(a)!; return (
        <li key={i} className={a.do === 'delete' ? 'is-red' : ''}><span><b>{s.title}</b>{s.sub && <small>{s.sub}</small>}{!!s.steps?.length && <ol className="ai-steps">{s.steps.map((t, k) => <li key={k}><i>{k + 1}</i>{t}</li>)}</ol>}</span></li>
      ); })}</ul>
      <button type="button" className={`ai-btn ${red ? 'ai-btn-red' : 'ai-btn-dark'}`} onClick={() => onDo(live)}>{red ? (live.length === 1 ? 'Delete it' : 'Yes, do all of it') : live.length === 1 ? 'Do it' : `Do all ${live.length}`}</button>
    </div>
  );
}
