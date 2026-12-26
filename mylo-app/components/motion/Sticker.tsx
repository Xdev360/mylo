'use client';

import { useId } from 'react';
import { ARM_PATHS, BODY_PATH } from '@/lib/mylo-shape';

/* Badges as stickers: a stitched patch with a Mylo on it, holding what the
   badge is for. Not earned yet: the same patch in grey, asleep. */
type Prop = 'flame' | 'crown' | 'flag' | 'heart' | 'bolt' | 'medal' | 'star' | 'sun' | 'moon' | 'shoe' | 'peak' | 'drop';
type Art = { shape: keyof typeof SHAPES; tone: string; deep: string; body: string; prop: Prop; text?: string };
const SHAPES = {
  scallop: 'M100 6c12 0 17 12 28 15s23-4 32 4 6 21 14 29 21 10 24 22-8 20-8 31 11 20 7 32-18 14-24 24-3 23-14 30-22 1-33 5-16 16-28 16-17-12-28-16-23 2-33-5-7-20-14-30-20-12-24-24 7-21 7-32S3 88 6 76s16-14 24-22 5-21 14-29 21-1 32-4S88 6 100 6Z',
  drop: 'M100 4c8 0 13 8 22 22 22 32 64 62 64 104 0 38-38 62-86 62S14 168 14 130c0-42 42-72 64-104 9-14 14-22 22-22Z',
  shield: 'M100 8c24 14 50 18 78 18 8 0 12 5 12 13 0 74-18 120-82 152-5 2-11 2-16 0C28 159 10 113 10 39c0-8 4-13 12-13 28 0 54-4 78-18Z',
  pebble: 'M112 8c44 2 78 38 80 86 2 52-36 96-92 98-54 2-92-34-92-86C8 50 58 6 112 8Z',
  round: 'M100 8a92 92 0 1 1 0 184 92 92 0 0 1 0-184Z',
  arch: 'M100 8c52 0 84 36 84 88v72c0 14-8 22-22 22H38c-14 0-22-8-22-22V96C16 44 48 8 100 8Z',
  hex: 'M86 10c9-5 19-5 28 0l58 33c9 5 14 14 14 24v66c0 10-5 19-14 24l-58 33c-9 5-19 5-28 0l-58-33c-9-5-14-14-14-24V67c0-10 5-19 14-24Z',
  star: 'M100 6c9 0 13 10 20 24s12 17 28 19 30 4 33 13-7 17-18 28-12 16-9 32 6 29-2 35-17 0-31-7-28-7-42 0-23 13-31 7-5-19-2-35-1-21-12-32S16 71 19 62s17-11 33-13 21-5 28-19S91 6 100 6Z'
};
export const STICKER_ART: Record<string, Art> = {
  streak_3: { shape: 'drop', tone: '#FFB020', deep: '#E07A00', body: '#FFF3D6', prop: 'flame' },
  streak_7: { shape: 'scallop', tone: '#FF6FA5', deep: '#D93677', body: '#FFE3EE', prop: 'crown' },
  first_goal: { shape: 'shield', tone: '#21C7A8', deep: '#0C8F78', body: '#DBFBF3', prop: 'flag' },
  room_duo: { shape: 'pebble', tone: '#FF7B6B', deep: '#D6432F', body: '#FFE6E1', prop: 'heart' },
  streak_14: { shape: 'hex', tone: '#FF8A3D', deep: '#D2560A', body: '#FFE9D9', prop: 'bolt' },
  goals_25: { shape: 'round', tone: '#4C8DFF', deep: '#1F5BD0', body: '#E1ECFF', prop: 'medal', text: '25' },
  streak_21: { shape: 'arch', tone: '#9B7BFF', deep: '#6A43DE', body: '#EFE8FF', prop: 'flame' },
  streak_30: { shape: 'star', tone: '#5B5CF0', deep: '#3432B8', body: '#E6E6FF', prop: 'star' },
  // Stride
  st_first: { shape: 'pebble', tone: '#7BD13C', deep: '#4A9A12', body: '#EEFBDD', prop: 'shoe' },
  st_early: { shape: 'scallop', tone: '#FFC02E', deep: '#E08A00', body: '#FFF4D2', prop: 'sun' },
  st_five: { shape: 'shield', tone: '#2FA8FF', deep: '#0B74C6', body: '#DFF1FF', prop: 'medal', text: '5K' },
  st_night: { shape: 'arch', tone: '#5463D6', deep: '#2F3BA0', body: '#E3E6FF', prop: 'moon' },
  st_three: { shape: 'hex', tone: '#FF7A4D', deep: '#D3481A', body: '#FFE7DE', prop: 'bolt' },
  st_ten: { shape: 'round', tone: '#FF5C8A', deep: '#CC2458', body: '#FFE1EA', prop: 'medal', text: '10K' },
  st_far: { shape: 'drop', tone: '#1EC4B6', deep: '#0A8B80', body: '#DAF8F5', prop: 'peak' },
  st_streak: { shape: 'star', tone: '#A46BFF', deep: '#7338D6', body: '#F0E6FF', prop: 'flame' }
};
const PROPS: Record<Prop, (c: string) => React.ReactNode> = {
  flame: () => <><path d="M150 146c0-16 12-20 10-38 16 8 28 24 28 42 0 16-11 26-24 26s-24-10-24-24c0-8 4-12 6-18 1 6 2 9 4 12Z" fill="#FF7A1A" /><path d="M164 172c-8 0-13-6-13-13 0-9 9-12 10-22 9 6 15 14 15 23 0 7-5 12-12 12Z" fill="#FFD25A" /></>,
  crown: () => <path d="m68 46-8-32 22 12 18-22 18 22 22-12-8 32c-18 6-46 6-64 0Z" fill="#FFC93C" stroke="#E29A00" strokeWidth="3" strokeLinejoin="round" />,
  flag: () => <><path d="M156 178V92" stroke="#7A4A20" strokeWidth="6" strokeLinecap="round" /><path d="M159 94c14-8 22 6 36-2v32c-14 8-22-6-36 2Z" fill="#FF5470" /></>,
  heart: () => <path d="M162 178c-20-14-30-24-30-38 0-11 8-18 17-18 6 0 10 3 13 8 3-5 7-8 13-8 9 0 17 7 17 18 0 14-10 24-30 38Z" fill="#FF3F6C" />,
  bolt: () => <path d="m170 98-30 44h18l-8 36 34-48h-19l9-32Z" fill="#FFD43B" stroke="#E0A100" strokeWidth="3" strokeLinejoin="round" />,
  medal: () => <><path d="m142 112 14 28M182 112l-14 28" stroke="#fff" strokeWidth="11" /><circle cx="162" cy="156" r="25" fill="#FFCE45" stroke="#E29A00" strokeWidth="4" /></>,
  star: () => <path d="m162 112 10 21 23 3-17 16 4 23-20-11-20 11 4-23-17-16 23-3Z" fill="#FFD43B" stroke="#E0A100" strokeWidth="3" strokeLinejoin="round" />,
  sun: () => <><g stroke="#FF9F1C" strokeWidth="6" strokeLinecap="round"><path d="M162 114v-9M162 197v-9M121 151h9M194 151h9M134 122l6 6M184 174l6 6M190 122l-6 6M140 174l-6 6" /></g><circle cx="162" cy="151" r="22" fill="#FFD23F" /></>,
  moon: () => <path d="M176 176a32 32 0 1 1-6-62 26 26 0 0 0 6 62Z" fill="#FFE38A" />,
  shoe: () => <><path d="M126 160c10 0 14-8 16-18l14 4c6 14 18 16 32 18 8 1 10 6 10 14h-72Z" fill="#FF4D5E" /><path d="M124 178h76v5a5 5 0 0 1-5 5h-66a5 5 0 0 1-5-5Z" fill="#fff" /><path d="m152 152 8-4M160 160l8-4" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>,
  peak: () => <><path d="m120 184 30-52c4-6 10-6 14 0l32 52Z" fill="#5B6B8C" /><path d="m143 144 7-12c4-6 10-6 14 0l7 11-8 6-6-6-7 7Z" fill="#fff" /></>,
  drop: () => <path d="M162 108c4 14 24 26 24 44a24 24 0 0 1-48 0c0-18 20-30 24-44Z" fill="#4CB8FF" />
};

export default function Sticker({ id, earned = true, className = '' }: { id: string; earned?: boolean; className?: string }) {
  const u = useId().replace(/:/g, '');
  const a = STICKER_ART[id] ?? STICKER_ART.streak_3;
  const c = earned ? a : { ...a, tone: '#DDDDE4', deep: '#B4B4BF', body: '#F7F7FA' };
  return (
    <svg className={`stk${earned ? '' : ' is-off'} ${className}`} viewBox="-6 -6 212 212" aria-hidden style={{ ['--bl' as string]: `${(id.length * 7 + id.charCodeAt(id.length - 1)) % 30 / 10}s` }}>
      <defs><linearGradient id={`t${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.tone} stopOpacity=".82" /><stop offset="1" stopColor={c.tone} /></linearGradient>
        <linearGradient id={`b${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor={c.body} /></linearGradient><clipPath id={`c${u}`}><path d={SHAPES[a.shape]} /></clipPath></defs>
      <path d={SHAPES[a.shape]} fill="#fff" stroke="#fff" strokeWidth="13" strokeLinejoin="round" />
      <path d={SHAPES[a.shape]} fill={c.deep} transform="translate(0 4)" />
      <path d={SHAPES[a.shape]} fill="#fff" /><path d={SHAPES[a.shape]} fill={`url(#t${u})`} />
      <path d={SHAPES[a.shape]} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2.6" strokeDasharray="8 7" strokeLinecap="round" transform="translate(9 9) scale(.91)" />
      <g className="stk-mylo"><g transform="translate(34 32) scale(.44)">
        <g transform="scale(3)" fill={c.body}>{ARM_PATHS.map((d, i) => <path key={i} d={d} />)}</g>
        <path d={BODY_PATH} fill={`url(#b${u})`} />
        {earned
          ? <><g className="stk-eyes" fill="#17171A"><ellipse cx="110" cy="166" rx="12" ry="16" /><ellipse cx="190" cy="166" rx="12" ry="16" /><g fill="#fff"><circle cx="114" cy="160" r="4.500" /><circle cx="194" cy="160" r="4.500" /></g></g><path d="M126 196c10 20 38 20 48 0Z" fill="#17171A" strokeLinejoin="round" stroke="#17171A" strokeWidth="4" /><ellipse cx="84" cy="196" rx="14" ry="9" fill="#FF9FB0" /><ellipse cx="216" cy="196" rx="14" ry="9" fill="#FF9FB0" /></>
          : <g fill="none" stroke="#8E8E9B" strokeWidth="8" strokeLinecap="round"><path d="M96 168c8 10 20 10 28 0M176 168c8 10 20 10 28 0M138 200c7 6 17 6 24 0" /></g>}
      </g></g>
      <g className="stk-prop" style={earned ? undefined : { filter: 'grayscale(1)', opacity: .55 }}>{PROPS[a.prop](c.deep)}{a.text && <text x="162" y={a.text.length > 2 ? 162 : 164} textAnchor="middle" fontSize={a.text.length > 2 ? 17 : 21} fontWeight="600" fill="#7A4A00" fontFamily="inherit">{a.text}</text>}</g>
      <g clipPath={`url(#c${u})`}><rect className="stk-shine" x="-90" y="-20" width="46" height="260" fill="#fff" opacity=".5" transform="rotate(22 100 100)" /></g>
    </svg>
  );
}
