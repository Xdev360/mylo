'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';

/* Talk and it types (like Claude's mic): the words land in the text box
   as you speak, for as long as you keep talking, and you send when ready.
   Nothing is sent as a voice note.

   Where the browser can listen (Chrome, Safari, Edge) the words appear live.
   Browsers stop listening after a pause, so we start again until you tap
   stop. Where it can't, we record and Mylo's server writes it down when
   you tap stop, into the same box. */

type SRAlt = { transcript: string };
type SRResult = { isFinal: boolean; 0: SRAlt; length: number };
type SREvent = { resultIndex: number; results: { length: number; [i: number]: SRResult } };
type SR = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SRCtor = new () => SR;
const ctor = (): SRCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
const noop = () => () => {};
export const useDictationSupported = () => useSyncExternalStore(noop, () => !!ctor() || canRecord(), () => false);

export type DictFail = 'blocked' | 'nomic' | 'network' | 'empty';
const join = (a: string, b: string) => (!a ? b : !b ? a : /\s$/.test(a) ? a + b.trimStart() : `${a} ${b.trimStart()}`);

export function useDictation({ text, setText, onFail }: { text: string | (() => string); setText: (t: string) => void; onFail: (f: DictFail) => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'writing'>('idle');
  const [level, setLevel] = useState(0);
  const s = useRef({
    on: false, base: '', finals: '', rec: null as SR | null, live: true,
    stream: null as MediaStream | null, ctx: null as AudioContext | null, raf: 0, mr: null as MediaRecorder | null, chunks: [] as Blob[]
  });
  const cb = useRef({ text, setText, onFail });
  useEffect(() => { cb.current = { text, setText, onFail }; });

  const meter = useCallback((stream: MediaStream) => {
    try {
      const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an); s.current.ctx = ctx;
      const buf = new Uint8Array(an.fftSize); let last = 0;
      const loop = (t: number) => {
        if (t - last > 90) { last = t; an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2; setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 6)); }
        s.current.raf = requestAnimationFrame(loop);
      };
      s.current.raf = requestAnimationFrame(loop);
    } catch { /* no meter */ }
  }, []);

  const release = useCallback(() => {
    const r = s.current;
    cancelAnimationFrame(r.raf); r.stream?.getTracks().forEach(t => t.stop()); r.ctx?.close().catch(() => {});
    r.stream = null; r.ctx = null; setLevel(0);
  }, []);

  const startRecorder = useCallback(async () => {
    const r = s.current;
    r.live = false;
    try {
      const stream = r.stream ?? await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!r.on) { stream.getTracks().forEach(t => t.stop()); return; }
      if (!r.stream) { r.stream = stream; meter(stream); }
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t));
      const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24000 });
      r.chunks = []; mr.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
      mr.start(250); r.mr = mr;
    } catch (e) {
      r.on = false; release(); setState('idle');
      const n = (e as { name?: string })?.name; cb.current.onFail(n === 'NotAllowedError' || n === 'SecurityError' ? 'blocked' : 'nomic');
    }
  }, [meter, release]);

  const listen = useCallback(() => {
    const r = s.current; const C = ctor();
    if (!C) { void startRecorder(); return; }
    const rec = new C();
    rec.lang = navigator.language || 'en-US'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) r.finals = join(r.finals, res[0].transcript); else interim = join(interim, res[0].transcript);
      }
      cb.current.setText(join(join(r.base, r.finals), interim));
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        // Some home-screen apps refuse live listening: record instead.
        r.rec = null; if (r.on) void startRecorder();
      } else if (e.error === 'audio-capture') { r.on = false; release(); setState('idle'); cb.current.onFail('nomic'); }
    };
    rec.onend = () => {
      if (!r.on || r.rec !== rec) return;
      // A pause ended it: keep what was said and carry on listening.
      r.base = join(r.base, r.finals); r.finals = '';
      try { rec.start(); } catch { /* restarting */ }
    };
    r.rec = rec;
    try { rec.start(); } catch { void startRecorder(); }
  }, [release, startRecorder]);

  const start = useCallback(() => {
    const r = s.current;
    if (r.on) return;
    Object.assign(r, { on: true, base: typeof cb.current.text === 'function' ? cb.current.text() : cb.current.text, finals: '', live: true });
    setState('listening');
    // The level meter needs its own mic stream; listening works without it.
    if (ctor() && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(st => { if (!r.on) { st.getTracks().forEach(t => t.stop()); return; } r.stream = st; meter(st); }).catch(() => {});
    }
    listen();
  }, [listen, meter]);

  const stop = useCallback(async () => {
    const r = s.current;
    if (!r.on) return;
    r.on = false;
    const rec = r.rec; r.rec = null;
    try { rec?.stop(); } catch { /* stopped */ }
    const mr = r.mr; r.mr = null;
    if (!mr) { release(); setState('idle'); return; }
    setState('writing');
    const blob = await new Promise<Blob | null>(res => {
      const done = () => res(r.chunks.length ? new Blob(r.chunks, { type: mr.mimeType || 'audio/webm' }) : null);
      if (mr.state !== 'recording') return done();
      mr.onstop = done; try { mr.stop(); } catch { done(); } setTimeout(done, 2500);
    });
    release();
    if (!blob || blob.size < 1500) { setState('idle'); cb.current.onFail('empty'); return; }
    try {
      const b64 = await new Promise<string>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] ?? ''); fr.onerror = no; fr.readAsDataURL(blob); });
      const { data, error } = await supabase().functions.invoke('mylo', { body: { mode: 'transcribe', audio: b64, mime: blob.type } });
      const t = ((data as { text?: string } | null)?.text ?? '').trim();
      if (error || !t) cb.current.onFail(error ? 'network' : 'empty');
      else cb.current.setText(join(r.base, t));
    } catch { cb.current.onFail('network'); }
    setState('idle');
  }, [release]);

  useEffect(() => () => { const r = s.current; r.on = false; try { r.rec?.abort(); } catch { /* */ } try { if (r.mr?.state === 'recording') r.mr.stop(); } catch { /* */ } release(); }, [release]);

  return { state, level, start, stop, listening: state === 'listening' };
}
