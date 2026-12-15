'use client';

import MyloFace from '@/components/world/MyloFace';
import type { Look } from '@/lib/world';

const TONES = ['#E8A23A', '#2B3150', '#D9644E', '#5B8DEF', '#3FA66B', '#8E6BE8', '#E0679A'];
const tone = (s: string) => TONES[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];

/* A person's picture: their photo, their Mylo, or their initial on a colour. */
export default function Face({ name, photo, look, size = 32, className = '' }: { name: string; photo: string | null; look?: Record<string, unknown> | null; size?: number; className?: string }) {
  const style = { width: size, height: size };
  // No photo but a Mylo: their Mylo is the picture.
  if (photo === 'mylo' || (!photo && look)) return <span className={`face is-mylo ${className}`} style={style}><MyloFace look={look as Partial<Look> | null} /></span>;
  if (photo) return <span className={`face ${className}`} style={style}><img src={photo} alt="" /></span>;
  return <span className={`face is-initial ${className}`} style={{ ...style, background: tone(name), fontSize: Math.round(size * 0.42) }}>{(name.trim()[0] ?? '?').toUpperCase()}</span>;
}
