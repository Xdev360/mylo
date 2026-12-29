import { useLocal } from '@/lib/core/local';

/* Breathe: the breaths you can pick, the buzz under your thumb and the sound. */
export type Breath = { id: string; name: string; for: string; in: number; hold: number; out: number; rest: number };
export const BREATHS: Breath[] = [
  { id: 'calm', name: 'Calm', for: 'When your day is loud', in: 4, hold: 0, out: 6, rest: 0 },
  { id: 'sleep', name: 'Sleep', for: 'In bed, lights off', in: 4, hold: 7, out: 8, rest: 0 },
  { id: 'focus', name: 'Focus', for: 'Before you lock in', in: 4, hold: 4, out: 4, rest: 4 },
  { id: 'slow', name: 'Slow', for: 'Nothing special, just slow down', in: 5, hold: 0, out: 5, rest: 0 }
];
export const MINS = [1, 2, 3, 5];
export const lengthOf = (b: Breath) => b.in + b.hold + b.out + b.rest;
export const roundsOf = (b: Breath, mins: number) => Math.max(2, Math.round((mins * 60) / lengthOf(b)));
export const useBreaths = () => useLocal<{ rounds: number; days: string[] }>('mylo.breathe.v1', { rounds: 0, days: [] });

/* Android buzzes a web page; an iPhone does not let one, so there the same
   swell is played as a deep hum instead. */
export const canBuzz = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && /Android/i.test(navigator.userAgent);
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not on this phone */ } };
/* Breathing in: ticks that get longer and closer until it is one steady buzz. */
export function buzzIn(secs: number) { const p: number[] = []; let t = 0; while (t < secs * 1000) { const k = t / (secs * 1000), on = Math.round(10 + k * k * 62), off = Math.round(130 - k * 108); p.push(on, off); t += on + off; } buzz(p); }
/* Holding: a slow heartbeat. */
export function buzzHold(secs: number) { const p: number[] = []; for (let i = 0; i < Math.floor(secs); i++) p.push(26, 110, 18, 846); buzz(p); }
/* Letting go: one soft bump, then nothing. */
export const buzzOut = () => buzz([45, 70, 18]); export const buzzStop = () => buzz(0);

export class Hum {
  private a: AudioContext | null = null; private g: GainNode | null = null; private o: OscillatorNode[] = []; private air: GainNode | null = null; private low: BiquadFilterNode | null = null;
  start() {
    if (this.a) { void this.a.resume(); return; } const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return;
    const a = this.a = new C(), g = this.g = a.createGain(), low = this.low = a.createBiquadFilter(); g.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 260; low.connect(g); g.connect(a.destination);
    for (const [f, v] of [[110, 0.5], [110.7, 0.4], [165, 0.22], [220, 0.12]]) { const o = a.createOscillator(), q = a.createGain(); o.type = 'sine'; o.frequency.value = f; q.gain.value = v; o.connect(q); q.connect(low); o.start(); this.o.push(o); }
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
    const n = a.createBufferSource(), air = this.air = a.createGain(), f = a.createBiquadFilter(); n.buffer = buf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; air.gain.value = 0; n.connect(f); f.connect(air); air.connect(a.destination); n.start();
  }
  /* k: how full, 0 to 1. out: letting go. */
  to(k: number, out: boolean) { const a = this.a; if (!a || !this.g || !this.air || !this.low) return; const t = a.currentTime; this.g.gain.setTargetAtTime(0.02 + k * 0.2, t, 0.12); this.low.frequency.setTargetAtTime(200 + k * 700, t, 0.15); this.o.forEach((o, i) => o.frequency.setTargetAtTime([110, 110.7, 165, 220][i] * (1 + k * 0.122), t, 0.2)); this.air.gain.setTargetAtTime(out ? k * 0.16 : 0.012 + k * 0.03, t, 0.1); }
  quiet() { const a = this.a; if (a) { this.g?.gain.setTargetAtTime(0, a.currentTime, 0.2); this.air?.gain.setTargetAtTime(0, a.currentTime, 0.2); } }
  end() { void this.a?.close().catch(() => {}); this.a = null; }
}
