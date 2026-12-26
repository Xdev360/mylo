'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { useDictation, useDictationSupported, type DictFail } from '@/components/ai/useDictation';

/* Talk and it types, everywhere. MicButton sits in a field's own row (the
   capture sheet, the chat box). FieldMic covers every other text field in the
   app: tap into one and a small mic shows inside it; tap the mic and your
   words land in the field as you say them, tap again to stop. A field that
   should not have it carries data-mic="off" (or is a password, an email, a
   code or a number). */
const FAIL: Record<DictFail, string> = {
  blocked: 'Allow the microphone to talk instead of typing.', nomic: 'No microphone found.',
  network: 'That didn\u2019t come through. Try again.', empty: 'I didn\u2019t catch that. Try again.'
};

function Face({ state, level }: { state: 'idle' | 'listening' | 'writing'; level: number }) {
  if (state === 'writing') return <span className="mic-spin" />;
  if (state === 'listening') return <span className="mic-bars" style={{ '--lv': level } as React.CSSProperties}><i /><i /><i /><i /></span>;
  return <Icon name="ai/mic-s" size={18} />;
}

export default function MicButton({ text, setText, className = '', onListen }: { text: string; setText: (t: string) => void; className?: string; onListen?: (on: boolean) => void }) {
  const ok = useDictationSupported();
  const [hint, setHint] = useState('');
  const d = useDictation({ text, setText, onFail: f => { setHint(FAIL[f]); setTimeout(() => setHint(''), 3200); } });
  const on = d.state === 'listening';
  if (!ok) return null;
  return (
    <span className={`mic-wrap ${className}`}>
      <button type="button" className={`mic${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={on ? 'Stop listening' : 'Talk, and Mylo types it'} disabled={d.state === 'writing'}
              onPointerDown={e => e.preventDefault()}
              onClick={() => { navigator.vibrate?.(8); if (on) { void d.stop(); onListen?.(false); } else { setHint(''); d.start(); onListen?.(true); } }}><Face state={d.state} level={d.level} /></button>
      {hint && <span className="mic-hint" role="status">{hint}</span>}
    </span>
  );
}

type Field = HTMLInputElement | HTMLTextAreaElement;
const takes = (el: EventTarget | null): el is Field => {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (el.closest('[data-mic="off"]') || el.readOnly || el.disabled) return false;
  if (/numeric|decimal|tel|email|url/.test(el.inputMode) || /one-time-code|password|email|username/.test(el.autocomplete)) return false;
  return el instanceof HTMLTextAreaElement || el.type === 'text' || el.type === 'search';
};
/* React keeps its own copy of a field's value: set it the way typing does. */
function type(el: Field, t: string) {
  const v = el.maxLength > 0 ? t.slice(0, el.maxLength) : t;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
  el.dispatchEvent(new InputEvent('input', { bubbles: true, data: null, inputType: 'insertReplacementText' }));
  el.scrollTop = el.scrollHeight; el.scrollLeft = el.scrollWidth;
}

export function FieldMic() {
  const ok = useDictationSupported();
  const [el, setEl] = useState<Field | null>(null);
  const [hint, setHint] = useState('');
  const field = useRef<Field | null>(null);
  const mine = useRef(false);
  const box = useRef<HTMLSpanElement>(null);
  const read = useCallback(() => field.current?.value ?? '', []);
  const write = useCallback((t: string) => { const f = field.current; if (!f?.isConnected) return; mine.current = true; type(f, t); mine.current = false; }, []);
  const d = useDictation({ text: read, setText: write, onFail: f => { setHint(FAIL[f]); setTimeout(() => setHint(''), 3200); } });
  const dRef = useRef(d);
  useEffect(() => { dRef.current = d; });

  useEffect(() => {
    if (!ok) return;
    const into = (e: FocusEvent) => {
      if (!takes(e.target)) return;
      if (field.current && field.current !== e.target && dRef.current.state === 'listening') void dRef.current.stop();
      field.current = e.target; setEl(e.target);
    };
    const out = (e: FocusEvent) => {
      if (e.target !== field.current) return;
      // Still talking when the field lets go (Save was tapped): stop, keep the words.
      setTimeout(() => { if (document.activeElement === field.current) return; if (dRef.current.state === 'listening') void dRef.current.stop(); setEl(null); }, 60);
    };
    // Typing by hand while it listens: your fingers win.
    const typed = (e: Event) => { if (!mine.current && e.target === field.current && dRef.current.state === 'listening') void dRef.current.stop(); };
    // A field that opened already focused.
    const first = setTimeout(() => { const a = document.activeElement; if (!field.current && takes(a)) { field.current = a; setEl(a); } }, 300);
    document.addEventListener('focusin', into); document.addEventListener('focusout', out); document.addEventListener('input', typed);
    return () => { clearTimeout(first); document.removeEventListener('focusin', into); document.removeEventListener('focusout', out); document.removeEventListener('input', typed); };
  }, [ok]);

  // Sit inside the field's right edge, and make room so words don't run under it.
  useEffect(() => {
    const f = field.current;
    if (!el || !f) return;
    const before = f.style.paddingRight;
    const pad = parseFloat(getComputedStyle(f).paddingRight) || 0;
    f.style.paddingRight = `${Math.max(pad, 0) + 36}px`;
    let raf = 0;
    const place = () => {
      const b = box.current;
      if (b) {
        const r = f.getBoundingClientRect();
        const tall = r.height > 60;
        b.style.transform = `translate(${Math.round(r.right - Math.max(pad, 4) - 32)}px, ${Math.round(tall ? r.bottom - 38 : r.top + r.height / 2 - 16)}px)`;
        b.style.visibility = f.isConnected && r.width > 90 ? 'visible' : 'hidden';
      }
      raf = requestAnimationFrame(place);
    };
    place();
    return () => { cancelAnimationFrame(raf); f.style.paddingRight = before; };
  }, [el]);

  if (!ok || !el) return null;
  const on = d.state === 'listening';
  return (
    <span className="mic-float" ref={box}>
      <button type="button" tabIndex={-1} className={`mic${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={on ? 'Stop listening' : 'Talk, and Mylo types it'} disabled={d.state === 'writing'}
              onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()}
              onClick={() => { navigator.vibrate?.(8); if (on) void d.stop(); else { setHint(''); d.start(); } }}><Face state={d.state} level={d.level} /></button>
      {hint && <span className="mic-hint" role="status">{hint}</span>}
    </span>
  );
}
