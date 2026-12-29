'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/account/supabase';

/* Talk and it types (like Claude's mic): the words land in the text box
   while you are still speaking, and you send when ready. Nothing is sent as
   a voice note.

   Two ways to hear, one behaviour:
   1. The browser listens itself (Chrome, Safari, Edge). It gets the mic to
      itself: opening a second mic stream for a level meter is what kept
      phones silent, so the meter only runs on a computer, and only once words
      are arriving.
   2. Where the browser can't (Firefox, Brave, some home-screen apps), or says
      it can and then hears nothing, we record, and every few seconds the
      recording so far is written down and put in the box. */

type SRAlt = { transcript: string };
type SRResult = { isFinal: boolean; 0: SRAlt; length: number };
type SREvent = { resultIndex: number; results: { length: number; [i: number]: SRResult } };
type SR = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  onaudiostart?: (() => void) | null; onspeechstart?: (() => void) | null;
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
const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/* This browser said it could listen and could not: go straight to recording. */
const DEAF = 'mylo.voice.record.v1';
let deaf = typeof window !== 'undefined' && (() => {
  try { if (localStorage.getItem(DEAF)) return true; } catch { /* blocked */ }
  // Added to the iPhone home screen, Safari offers listening that never hears.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
})();
const goDeaf = () => { deaf = true; try { localStorage.setItem(DEAF, '1'); } catch { /* blocked */ } };

export type DictFail = 'blocked' | 'nomic' | 'network' | 'empty';
const join = (a: string, b: string) => (!a ? b : !b ? a : /\s$/.test(a) ? a + b.trimStart() : `${a} ${b.trimStart()}`);

/* Everything heard so far in one listening spell. Android repeats the whole
   sentence in each result ("I", "I want", "I want to"): a result that begins
   with the one before it replaces it. */
export function heard(results: SREvent['results']) {
  const parts: { t: string; final: boolean }[] = [];
  for (let i = 0; i < results.length; i++) {
    const t = results[i][0].transcript.trim(); if (!t) continue;
    const last = parts[parts.length - 1];
    if (last && t.toLowerCase().startsWith(last.t.toLowerCase())) parts[parts.length - 1] = { t, final: results[i].isFinal };
    else parts.push({ t, final: results[i].isFinal });
  }
  return { final: parts.filter(p => p.final).map(p => p.t).join(' '), interim: parts.filter(p => !p.final).map(p => p.t).join(' ') };
}

/* When the recording so far is written down: quickly at first, then less
   often, so a long talk stays inside the day's voice allowance. */
const LIVE_AT = [1, 2, 3, 4.2, 5.6, 7.2, 9, 11, 13.5, 16.5, 20, 24, 29, 35, 42, 50, 60, 72, 85];
const within = <T,>(p: Promise<T>, ms: number): Promise<T> => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

export function useDictation({ text, setText, onFail }: { text: string | (() => string); setText: (t: string) => void; onFail: (f: DictFail) => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'writing'>('idle');
  const [level, setLevel] = useState(0);
  // The words still being worked out, shown lighter than the settled ones.
  const [interim, setInterim] = useState('');
  const s = useRef({
    on: false, base: '', rec: null as SR | null, lang: '', got: false, spells: 0, watch: 0 as ReturnType<typeof setTimeout> | 0,
    stream: null as MediaStream | null, ctx: null as AudioContext | null, raf: 0, mr: null as MediaRecorder | null, chunks: [] as Blob[],
    live: 0 as ReturnType<typeof setTimeout> | 0, turn: 0, wrote: '', wroteAt: 0, began: 0
  });
  const cb = useRef({ text, setText, onFail });
  useEffect(() => { cb.current = { text, setText, onFail }; });

  const meter = useCallback((stream: MediaStream) => {
    try {
      const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an); s.current.ctx = ctx;
      void ctx.resume?.().catch(() => {});
      const buf = new Uint8Array(an.fftSize); let last = 0;
      const loop = (t: number) => {
        if (t - last > 80) { last = t; an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2; setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 6)); }
        s.current.raf = requestAnimationFrame(loop);
      };
      s.current.raf = requestAnimationFrame(loop);
    } catch { /* no meter */ }
  }, []);

  const release = useCallback(() => {
    const r = s.current;
    if (r.watch) clearTimeout(r.watch); if (r.live) clearTimeout(r.live); r.watch = 0; r.live = 0;
    cancelAnimationFrame(r.raf); r.stream?.getTracks().forEach(t => t.stop()); r.ctx?.close().catch(() => {});
    r.stream = null; r.ctx = null; setLevel(0); setInterim('');
  }, []);

  const writeDown = useCallback(async (blob: Blob, live: boolean) => {
    const b64 = await new Promise<string>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] ?? ''); fr.onerror = no; fr.readAsDataURL(blob); });
    const { data, error } = await supabase().functions.invoke('mylo', { body: { mode: 'transcribe', audio: b64, mime: blob.type, live } });
    const d = data as { text?: string; error?: string } | null;
    return { text: (d?.text ?? '').trim(), bad: !!error || !!d?.error };
  }, []);

  const startRecorder = useCallback(async () => {
    const r = s.current;
    if (r.watch) { clearTimeout(r.watch); r.watch = 0; }
    if (!canRecord()) { r.on = false; release(); setState('idle'); cb.current.onFail('blocked'); return; }
    try {
      const stream = r.stream ?? await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!r.on) { stream.getTracks().forEach(t => t.stop()); return; }
      if (!r.stream) { r.stream = stream; meter(stream); }
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t));
      const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24000 });
      r.chunks = []; r.wrote = ''; r.wroteAt = 0; const turn = ++r.turn;
      mr.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
      mr.start(200); r.mr = mr; r.began = Date.now();
      // Words while you talk: the recording so far, written down again and again.
      let i = 0; const t0 = Date.now();
      const next = () => {
        if (i >= LIVE_AT.length) return;
        r.live = setTimeout(async () => {
          i++;
          if (!r.on || r.turn !== turn || !r.chunks.length) return;
          try {
            const upTo = Date.now();
            const got = await within(writeDown(new Blob(r.chunks, { type: mr.mimeType || 'audio/webm' }), true), 6000);
            if (!r.on || r.turn !== turn) return;
            if (got.text) { r.wrote = got.text; r.wroteAt = upTo; setInterim(got.text); cb.current.setText(join(r.base, got.text)); }
          } catch { /* the last pass writes it all */ }
          next();
        }, Math.max(120, LIVE_AT[i] * 1000 - (Date.now() - t0)));
      };
      next();
    } catch (e) {
      r.on = false; release(); setState('idle');
      const n = (e as { name?: string })?.name; cb.current.onFail(n === 'NotAllowedError' || n === 'SecurityError' ? 'blocked' : 'nomic');
    }
  }, [meter, release, writeDown]);

  const listenRef = useRef<() => void>(() => {});
  const listen = useCallback(() => {
    const r = s.current; const C = deaf ? null : ctor();
    if (!C) { void startRecorder(); return; }
    const rec = new C();
    rec.lang = r.lang; rec.continuous = true; rec.interimResults = true;
    let spell = '';
    const giveUp = () => { if (r.rec !== rec) return; r.rec = null; if (canRecord()) goDeaf(); try { rec.abort(); } catch { /* */ } if (r.on) void startRecorder(); };
    // Says it is listening and never hears a thing: record instead.
    if (r.watch) clearTimeout(r.watch);
    if (!r.got) r.watch = setTimeout(() => { if (r.on && !r.got) giveUp(); }, 3200);
    rec.onspeechstart = () => { if (r.got) return; if (r.watch) clearTimeout(r.watch); r.watch = setTimeout(() => { if (r.on && !r.got) giveUp(); }, 1800); };
    rec.onresult = e => {
      if (r.rec !== rec && r.on) return;
      const h = heard(e.results);
      if (!h.final && !h.interim) return;
      if (!r.got) {
        r.got = true; if (r.watch) { clearTimeout(r.watch); r.watch = 0; }
        // A computer can share its mic, so the wave can follow the real voice.
        if (!isTouch() && !r.stream && navigator.mediaDevices?.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: true }).then(st => { if (!r.on || r.stream) { st.getTracks().forEach(t => t.stop()); return; } r.stream = st; meter(st); }).catch(() => {});
      }
      if (!r.stream) setLevel(0.35 + Math.random() * 0.5);
      r.spells = 0; spell = join(h.final, h.interim);
      setInterim(h.interim);
      cb.current.setText(join(r.base, spell));
    };
    rec.onerror = e => {
      if (r.rec !== rec) return;
      if (e.error === 'language-not-supported' && r.lang !== 'en-US') { r.lang = 'en-US'; return; }
      if (e.error === 'audio-capture') { r.rec = null; r.on = false; release(); setState('idle'); cb.current.onFail('nomic'); return; }
      // Refused, or its listening service can't be reached: record instead.
      if (['not-allowed', 'service-not-allowed', 'network', 'language-not-supported'].includes(e.error)) giveUp();
    };
    rec.onend = () => {
      if (r.rec !== rec) return;
      if (!r.on) return;
      // A pause ended it: keep what was said and carry on listening.
      r.base = join(r.base, spell); spell = ''; setInterim('');
      if (++r.spells > 4 && !r.got) { giveUp(); return; }
      setTimeout(() => { if (r.on && r.rec === rec) listenRef.current(); }, 60);
    };
    r.rec = rec;
    try { rec.start(); } catch { giveUp(); }
  }, [release, startRecorder, meter]);
  useEffect(() => { listenRef.current = listen; }, [listen]);

  const start = useCallback(() => {
    const r = s.current;
    if (r.on) return;
    Object.assign(r, { on: true, base: typeof cb.current.text === 'function' ? cb.current.text() : cb.current.text, got: false, spells: 0, lang: navigator.language || 'en-US', mr: null, wrote: '' });
    setInterim(''); setState('listening');
    listen();
  }, [listen]);

  const stop = useCallback(async () => {
    const r = s.current;
    if (!r.on) return;
    r.on = false;
    const rec = r.rec; r.rec = null;
    if (rec) { rec.onresult = null; rec.onend = null; rec.onerror = null; }
    try { rec?.stop(); } catch { /* stopped */ }
    const mr = r.mr; r.mr = null; r.turn++;
    if (!mr) { release(); setState('idle'); return; }
    if (r.live) { clearTimeout(r.live); r.live = 0; }
    // The words on screen already cover what was said: nothing left to wait for.
    if (r.wrote && Date.now() - r.wroteAt < 900) { try { if (mr.state === 'recording') mr.stop(); } catch { /* */ } release(); setState('idle'); return; }
    setState('writing');
    const blob = await new Promise<Blob | null>(res => {
      const done = () => res(r.chunks.length ? new Blob(r.chunks, { type: mr.mimeType || 'audio/webm' }) : null);
      if (mr.state !== 'recording') return done();
      mr.onstop = done; try { mr.stop(); } catch { done(); } setTimeout(done, 900);
    });
    release();
    if (!blob || blob.size < 1500) { setState('idle'); if (!r.wrote) cb.current.onFail('empty'); return; }
    try {
      const got = await within(writeDown(blob, false), r.wrote ? 3500 : 15000);
      if (got.text) cb.current.setText(join(r.base, got.text));
      // Already written while you spoke: what is in the box stays.
      else if (!r.wrote) cb.current.onFail(got.bad ? 'network' : 'empty');
    } catch { if (!r.wrote) cb.current.onFail('network'); }
    setState('idle');
  }, [release, writeDown]);

  useEffect(() => () => { const r = s.current; r.on = false; try { r.rec?.abort(); } catch { /* */ } try { if (r.mr?.state === 'recording') r.mr.stop(); } catch { /* */ } release(); }, [release]);

  return { state, level, interim, start, stop, listening: state === 'listening' };
}
