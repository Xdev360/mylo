'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';

/* The pieces of a voice note: its bars, the bubble that plays it back (AI3),
   the recording bar (AI2) and Mylo listening in the middle of the chat. */
const fmtSecs = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Waveform({ levels, played = 1, className = '' }: { levels: number[]; played?: number; className?: string }) {
  return (
    <span className={`ai-wave ${className}`} aria-hidden>
      {levels.map((v, i) => (
        <span key={i} className={i / levels.length < played ? 'is-on' : ''} style={{ height: `${Math.round(6 + v * 22)}px` }} />
      ))}
    </span>
  );
}

/* Playback lives only as long as this visit: the recording is never sent or
   saved, so after a reload the bubble keeps its bars and length alone. */
const audioFor = new Map<string, string>();

export function VoiceNote({ id, secs, bars, dim = false, audio }: { id: string; secs: number; bars: number[]; dim?: boolean; audio?: string }) {
  const src = audio ?? audioFor.get(id);
  const el = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  useEffect(() => () => { el.current?.pause(); }, []);
  function toggle() {
    if (!src) return;
    if (!el.current) {
      const a = new Audio(src);
      a.ontimeupdate = () => setAt(a.duration && isFinite(a.duration) ? a.currentTime / a.duration : a.currentTime / Math.max(1, secs));
      a.onended = () => { setPlaying(false); setAt(0); };
      el.current = a;
    }
    if (playing) { el.current.pause(); setPlaying(false); }
    else { el.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
  }
  return (
    <div className={`ai-voice${dim ? ' is-dim' : ''}`}>
      {src && (
        <button type="button" className="ai-voice-play" onClick={toggle} aria-label={playing ? 'Pause voice note' : 'Play voice note'}>
          {playing ? <span className="ai-pause" aria-hidden /> : <Icon name="ai/play" size={20} />}
        </button>
      )}
      <Waveform levels={bars} played={playing || at ? at : 1} className={src ? '' : 'is-flat'} />
      <span className="ai-voice-len">{fmtSecs(secs)}</span>
    </div>
  );
}
