'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/* Voice for Mylo AI (AI2 to AI4): the phone records what the person says and
   Mylo's server writes it down (Gemini listens to the audio), so it works the
   same on iPhone, Android and desktop, and copes with accents and Pidgin. The
   recording is kept only for playback in this visit; the bars are the real
   mic level. */
import { supabase } from '@/lib/supabase';

type SRAlt = { transcript: string };
type SRResult = { isFinal: boolean; 0: SRAlt; length: number };
type SREvent = { resultIndex: number; results: { length: number; [i: number]: SRResult } };
type SRErr = { error: string };
type SR = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: SRErr) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SRCtor = new () => SR;
const ctor = (): SRCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const noop = () => () => {};
const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
export const useVoiceSupported = () => useSyncExternalStore(noop, () => canRecord() || !!ctor(), () => false);

export type VoiceResult = { text: string; secs: number; bars: number[]; audio?: string };
export type VoiceFail = 'blocked' | 'nomic' | 'network' | 'empty' | 'limit';
type Phase = 'idle' | 'recording' | 'stopping';

/* 24 bars for the voice note, from every level heard. */
export function bars(levels: number[], n = 24) {
  if (!levels.length) return Array.from({ length: n }, () => 0.25);
  return Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i * levels.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    const slice = levels.slice(a, b);
    return Math.max(0.2, Math.min(1, slice.reduce((s, v) => s + v, 0) / slice.length));
  });
}

export function useVoice({ onDone, onFail }: { onDone: (r: VoiceResult) => void; onFail: (f: VoiceFail) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [secs, setSecs] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const r = useRef({
    phase: 'idle' as Phase, started: 0, levels: [] as number[], timer: 0 as ReturnType<typeof setInterval> | 0, raf: 0,
    stream: null as MediaStream | null, ctx: null as AudioContext | null, recorder: null as MediaRecorder | null, chunks: [] as Blob[]
  });
  const cb = useRef({ onDone, onFail });
  useEffect(() => { cb.current = { onDone, onFail }; });
  const stopRef = useRef<() => Promise<void>>(async () => {});

  const cleanup = useCallback(() => {
    const s = r.current;
    if (s.timer) clearInterval(s.timer);
    cancelAnimationFrame(s.raf);
    s.timer = 0;
    s.stream?.getTracks().forEach(t => t.stop());
    s.ctx?.close().catch(() => {});
    s.stream = null; s.ctx = null;
  }, []);

  const start = useCallback(() => {
    const s = r.current;
    if (!canRecord() || s.phase !== 'idle') return;
    Object.assign(s, { phase: 'recording', levels: [], chunks: [], started: Date.now(), recorder: null });
    setSecs(0); setLive([]); setState('recording');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(stream => {
      if (s.phase !== 'recording') { stream.getTracks().forEach(t => t.stop()); return; }
      s.stream = stream;
      try {
        const ctx = new AudioContext();
        const an = ctx.createAnalyser(); an.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(an);
        s.ctx = ctx;
        const buf = new Uint8Array(an.fftSize);
        let last = 0;
        const loop = (t: number) => {
          if (t - last > 120) {
            last = t;
            an.getByteTimeDomainData(buf);
            let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
            s.levels.push(Math.min(1, Math.sqrt(sum / buf.length) * 5));
          }
          s.raf = requestAnimationFrame(loop);
        };
        s.raf = requestAnimationFrame(loop);
      } catch { /* no level: flat bars */ }
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported?.(t));
      // A voice-sized bitrate keeps the upload small, so the words come back faster.
      const recorder = type ? new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 24000 }) : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      recorder.ondataavailable = ev => { if (ev.data.size) s.chunks.push(ev.data); };
      recorder.start(250);
      s.recorder = recorder;
      s.timer = setInterval(() => {
        const secs = Math.floor((Date.now() - s.started) / 1000);
        setSecs(secs); setLive(s.levels.slice(-34));
        if (secs >= 120) void stopRef.current(); // two minutes at most
      }, 150);
    }).catch((e: { name?: string }) => {
      s.phase = 'idle'; cleanup(); setState('idle');
      cb.current.onFail(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'blocked' : 'nomic');
    });
  }, [cleanup]);

  const stop = useCallback(async () => {
    const s = r.current;
    if (s.phase !== 'recording') return;
    s.phase = 'stopping';
    const took = Math.max(1, Math.round((Date.now() - s.started) / 1000));
    const heard = bars(s.levels);
    setState('transcribing');
    if (s.timer) clearInterval(s.timer); s.timer = 0;
    cancelAnimationFrame(s.raf);
    const rc = s.recorder;
    const blob = await new Promise<Blob | null>(res => {
      if (!rc || rc.state !== 'recording') return res(s.chunks.length ? new Blob(s.chunks, { type: rc?.mimeType || 'audio/webm' }) : null);
      rc.onstop = () => res(s.chunks.length ? new Blob(s.chunks, { type: rc.mimeType || 'audio/webm' }) : null);
      try { rc.stop(); } catch { res(null); }
      setTimeout(() => res(s.chunks.length ? new Blob(s.chunks, { type: rc.mimeType || 'audio/webm' }) : null), 2500);
    });
    cleanup();
    if (s.phase !== 'stopping') return; // cancelled meanwhile
    if (!blob || blob.size < 1500 || took < 1) { s.phase = 'idle'; setState('idle'); cb.current.onFail('empty'); return; }
    try {
      const b64 = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] ?? ''); fr.onerror = rej; fr.readAsDataURL(blob); });
      const { data, error } = await supabase().functions.invoke('mylo', { body: { mode: 'transcribe', audio: b64, mime: blob.type } });
      if (s.phase !== 'stopping') return;
      s.phase = 'idle'; setState('idle');
      const d = data as { text?: string; error?: string } | null;
      if (d?.error === 'limit') { cb.current.onFail('limit'); return; }
      if (error || !d) { cb.current.onFail('network'); return; }
      const text = (d.text ?? '').trim();
      if (!text) { cb.current.onFail('empty'); return; }
      cb.current.onDone({ text, secs: took, bars: heard, audio: URL.createObjectURL(blob) });
    } catch {
      s.phase = 'idle'; setState('idle'); cb.current.onFail('network');
    }
  }, [cleanup]);
  useEffect(() => { stopRef.current = stop; }, [stop]);

  const cancel = useCallback(() => {
    const s = r.current;
    if (s.phase === 'idle') return;
    s.phase = 'idle';
    try { if (s.recorder?.state === 'recording') s.recorder.stop(); } catch { /* ignore */ }
    cleanup(); setState('idle');
  }, [cleanup]);

  useEffect(() => () => { r.current.phase = 'idle'; try { if (r.current.recorder?.state === 'recording') r.current.recorder.stop(); } catch { /* ignore */ } cleanup(); }, [cleanup]);

  return { state, secs, live, start, stop, cancel };
}
