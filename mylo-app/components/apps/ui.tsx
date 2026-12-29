'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { initial, tintFor } from '@/lib/apps';
import { backOr, canGoBack, goBack } from '@/components/shell/NavMotion';

/* Small pieces the Apps screens share, drawn from the components page:
   avatars, the toggle, the pill tabs, the centred "moment" sheet (LX2, LX4,
   LX6), confetti, and the close/back header buttons. */

export function Avatar({ name, size = 40, me = false, tint }: { name: string; size?: number; me?: boolean; tint?: string }) {
  return (
    <span className={`ax-avatar${me ? ' is-me' : ''}`} aria-hidden
          style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: me ? undefined : tint ?? tintFor(name) }}>
      {me ? 'Y' : initial(name)}
    </span>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`ax-toggle${on ? ' is-on' : ''}`}
            onClick={() => onChange(!on)}><span /></button>
  );
}

/* Pill tabs. One highlight slides under the picked tab (styles/apps.css). */
export function Seg<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const i = Math.max(0, options.findIndex(o => o.id === value));
  return (
    <div className="ax-seg" role="tablist" aria-label={label} style={{ '--i': i, '--n': options.length } as React.CSSProperties}>
      {options.map(o => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} className={value === o.id ? 'is-on' : ''}
                onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

/* Which way content should slide when a tab changes: towards the tab that
   was picked. Keep the returned class on the panel, keyed by the tab. */
export function useSlideDir<T>(order: readonly T[], value: T, prefix = 'ax') {
  const [state, setState] = useState({ value, dir: 'r' as 'l' | 'r' });
  if (state.value !== value) setState({ value, dir: order.indexOf(value) < order.indexOf(state.value) ? 'l' : 'r' });
  return `${prefix}-slide-${state.dir}`;
}

/* A sheet whose content sits in the middle: grabber, art, title, words,
   buttons. Same rise, dim layer, swipe and Escape as Sheet.tsx. */
export function MomentSheet({ open, onClose, labelId, children }: { open: boolean; onClose: () => void; labelId: string; children: React.ReactNode }) {
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <div className={`sheet-root${open ? ' is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <button type="button" className="scrim ax-scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-labelledby={labelId} className="sheet ax-moment"
           style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : undefined}
           onPointerDown={e => { if ((e.target as Element).closest('button,a,input')) return; start.current = e.clientY; }}
           onPointerMove={e => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); }}
           onPointerUp={() => { if (drag > 110) onClose(); start.current = null; setDrag(0); }}
           onPointerCancel={() => { start.current = null; setDrag(0); }}>
        <span className="ax-grabber" />
        {children}
      </div>
    </div>
  );
}

/* Confetti as drawn on LX3 and G3: small rounded bars, scattered. */
export function Confetti({ pieces, className = '' }: { pieces: [number, number, string, number][]; className?: string }) {
  return (
    <div className={`ax-confetti ${className}`} aria-hidden>
      {pieces.map(([x, y, c, r], i) => (
        <span key={i} style={{ left: x, top: y, background: c, rotate: `${r}deg`, animationDelay: `${(i % 7) * 40}ms` }} />
      ))}
    </div>
  );
}

export function CloseBtn({ onClick, href, label = 'Close' }: { onClick?: () => void; href?: string; label?: string }) {
  const router = useRouter();
  return (
    <button type="button" className="back-btn" aria-label={label}
            onClick={onClick ?? (() => (canGoBack() ? goBack(router) : router.replace(href ?? '/apps')))}>
      <Icon name="close" size={18} />
    </button>
  );
}

function BackBtn({ fallback = '/apps' }: { fallback?: string }) {
  const router = useRouter();
  return (
    <button type="button" className="back-btn" aria-label="Back"
            onClick={() => (canGoBack() ? goBack(router) : router.replace(fallback))}>
      <Icon name="chevron-right" size={20} className="flip" />
    </button>
  );
}

/* A pushed header with a title and an optional right action. */
export function Head({ title, right, fallback = '/apps', close = false }: { title?: string; right?: React.ReactNode; fallback?: string; close?: boolean }) {
  return (
    <header className="screen-header">
      {close ? <CloseBtn href={fallback} /> : <BackBtn fallback={fallback} />}
      {title && <h1 className="screen-header-title">{title}</h1>}
      <div className="screen-header-actions">{right}</div>
    </header>
  );
}

/* A tiny toast for "saved", "sent" and the like. */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => { setMsg(m); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => setMsg(null), 2200); };
  const node = <div className={`ax-toast${msg ? ' is-on' : ''}`} role="status" aria-live="polite">{msg}</div>;
  return [node, show] as const;
}

/* "Back to chat" and the like: goes back to the screen you came from rather
   than opening it again, so the chat's own back never returns to the game. */
export function BackLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return <button type="button" className={className} onClick={() => backOr(router, href)}>{children}</button>;
}
