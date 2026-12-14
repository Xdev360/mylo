'use client';

/* The room on Today's living card. It follows the time of day: a sunrise
   room in the morning, a desk in the afternoon, an armchair at sunset and a
   bed at night. The Mylo inside is the person's own Mylo (LiveMylo reads
   their look), placed in the pose the room calls for. Props in front of
   Mylo (the desk, the seat, the blanket) are drawn on a top layer so it sits
   in the scene, not on it. */

export type Slot = 'morning' | 'afternoon' | 'evening' | 'night';
export type Pose = 'stand' | 'sit' | 'chair' | 'bed';

export function slotOf(hour: number): Slot {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}
export const POSE: Record<Slot, Pose> = { morning: 'stand', afternoon: 'sit', evening: 'chair', night: 'bed' };
export const GREETING: Record<Slot, string> = { morning: 'Good morning', afternoon: 'Afternoon', evening: 'Good evening', night: 'Good night' };

const V = '0 0 152 152';

/* Wall and floor of the tile, rounded like the tile itself. */
function Room({ wall, floor }: { wall: string; floor: string; id?: string }) {
  return <>
    <rect width="152" height="152" rx="18" fill={wall} />
    <path d="M0 116h152v18a18 18 0 0 1-18 18H18A18 18 0 0 1 0 134z" fill={floor} />
    <rect y="116" width="152" height="2" fill="#000" opacity=".04" />
  </>;
}

export function SceneBack({ slot }: { slot: Slot }) {
  if (slot === 'morning') return (
    <svg className="sc-layer" viewBox={V} aria-hidden>
      <defs>
        <linearGradient id="sc-m-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A5D8FF" /><stop offset="1" stopColor="#FFE3BF" /></linearGradient>
        <clipPath id="sc-m-win"><rect x="70" y="16" width="66" height="48" rx="9" /></clipPath>
      </defs>
      <Room wall="#FFF6E9" floor="#F3E2C9" id="m" />
      <rect x="66" y="12" width="74" height="56" rx="12" fill="#fff" />
      <rect x="70" y="16" width="66" height="48" rx="9" fill="url(#sc-m-sky)" />
      <circle className="sc-sun is-rise" cx="103" cy="56" r="11" fill="#FFD43B" clipPath="url(#sc-m-win)" />
      <rect x="60" y="10" width="8" height="62" rx="4" fill="#FFC9C9" />
      <rect x="140" y="10" width="8" height="62" rx="4" fill="#FFC9C9" />
      <ellipse cx="53" cy="134" rx="45" ry="6" fill="#E9D2B0" />
      <g transform="translate(117 104) scale(.87)"><path d="M9 26h12l-2 13H11z" fill="#C8956C" /><path d="M15 26C15 15 6 12 3 14c3 2 8 6 12 12zM15 26c0-12 8-16 12-14-3 3-8 7-12 14z" fill="#51CF66" /></g>
    </svg>
  );
  if (slot === 'afternoon') return (
    <svg className="sc-layer" viewBox={V} aria-hidden>
      <defs><linearGradient id="sc-a-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4DABF7" /><stop offset="1" stopColor="#A5D8FF" /></linearGradient></defs>
      <Room wall="#EEF4FF" floor="#D9E4F5" id="a" />
      <rect x="72" y="12" width="70" height="52" rx="12" fill="#fff" />
      <rect x="76" y="16" width="62" height="44" rx="9" fill="url(#sc-a-sky)" />
      <circle cx="125" cy="29" r="7" fill="#FFD43B" />
      <g className="sc-cloud"><ellipse cx="97" cy="35" rx="13" ry="5" fill="#fff" /><ellipse cx="104" cy="30.5" rx="8" ry="4.5" fill="#fff" /></g>
      <rect x="38" y="44" width="26" height="56" rx="9" fill="#B197FC" />
    </svg>
  );
  if (slot === 'evening') return (
    <svg className="sc-layer" viewBox={V} aria-hidden>
      <defs>
        <linearGradient id="sc-e-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#845EF7" /><stop offset=".35" stopColor="#F06595" /><stop offset=".7" stopColor="#FF922B" /><stop offset="1" stopColor="#FFD43B" /></linearGradient>
        <clipPath id="sc-e-win"><rect x="80" y="14" width="58" height="46" rx="9" /></clipPath>
      </defs>
      <Room wall="#FFEDE3" floor="#F1D3C3" id="e" />
      <rect x="76" y="10" width="66" height="54" rx="12" fill="#fff" />
      <rect x="80" y="14" width="58" height="46" rx="9" fill="url(#sc-e-sky)" />
      <circle className="sc-sun is-set" cx="109" cy="53" r="11" fill="#FFE066" clipPath="url(#sc-e-win)" />
      <path d="M16 88a22 22 0 0 1 22-22h52a22 22 0 0 1 22 22v28H16z" fill="#F783AC" />
      <rect x="10" y="92" width="16" height="32" rx="8" fill="#E64980" />
      <rect x="106" y="92" width="16" height="32" rx="8" fill="#E64980" />
    </svg>
  );
  return (
    <svg className="sc-layer" viewBox={V} aria-hidden>
      <Room wall="#1E1B3A" floor="#2A2650" id="n" />
      <rect x="82" y="12" width="62" height="50" rx="12" fill="#3B3670" />
      <rect x="86" y="16" width="54" height="42" rx="9" fill="#0B1026" />
      {[[93, 23, 1], [105, 45, 1], [131, 51, 1.3], [97, 53, .8], [118, 44, .9]].map(([x, y, r], i) => <circle key={i} className={`sc-star is-${i}`} cx={x} cy={y} r={r} fill="#fff" />)}
      <circle cx="125" cy="31" r="9" fill="#FFF3BF" /><circle cx="129" cy="28" r="7.5" fill="#0B1026" />
      <rect x="4" y="66" width="12" height="70" rx="6" fill="#5F3DC4" />
      <rect x="12" y="70" width="64" height="30" rx="15" fill="#fff" />
      <path d="M12 92h64v2a6 6 0 0 1-6 6H27a15 8 0 0 1-15-8z" fill="#EDE7FF" />
    </svg>
  );
}

export function SceneFront({ slot }: { slot: Slot }) {
  if (slot === 'afternoon') return (
    <svg className="sc-layer is-front" viewBox={V} aria-hidden>
      <rect x="3" y="98" width="146" height="8" rx="4" fill="#C8956C" />
      <rect x="12" y="104" width="6" height="44" rx="2" fill="#A9774F" /><rect x="134" y="104" width="6" height="44" rx="2" fill="#A9774F" />
      <rect x="100" y="68" width="40" height="28" rx="5" fill="#343A40" /><rect className="sc-screen" x="103" y="71" width="34" height="22" rx="3" fill="#74C0FC" />
      <rect x="95" y="95" width="50" height="4" rx="2" fill="#868E96" />
    </svg>
  );
  if (slot === 'evening') return (
    <svg className="sc-layer is-front" viewBox={V} aria-hidden>
      <rect x="16" y="108" width="96" height="22" rx="9" fill="#F06595" />
      <g transform="translate(128 92) scale(.82)"><rect x="2" y="6" width="14" height="15" rx="3" fill="#fff" /><path d="M16 9h2a3 3 0 0 1 0 6h-2" stroke="#fff" strokeWidth="2.5" fill="none" /><path className="sc-steam" d="M7 3c-1.5-1.5 1.5-2.5 0-4M11 3c-1.5-1.5 1.5-2.5 0-4" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" /></g>
    </svg>
  );
  if (slot === 'night') return (
    <svg className="sc-layer is-front" viewBox={V} aria-hidden>
      <path d="M12 116a20 20 0 0 1 20-20h102a14 14 0 0 1 14 14v30H12z" fill="#9775FA" />
      <path d="M12 104a8 8 0 0 1 8-8h114a14 14 0 0 1 14 14v-6H12z" fill="#B197FC" />
      {[0, 1, 2, 3, 4].map(k => <circle key={k} cx={38 + k * 22} cy={122 + (k % 2) * 6} r="2" fill="#B197FC" />)}
      <rect x="12" y="140" width="136" height="6" rx="3" fill="#4C3B9A" />
      <rect x="18" y="146" width="6" height="6" rx="2" fill="#4C3B9A" /><rect x="136" y="146" width="6" height="6" rx="2" fill="#4C3B9A" />
    </svg>
  );
  return null;
}

/* December: a pine sprig with three glossy baubles over the card's corner,
   two snowflakes and a star. Light, and only on the card's edge. */
function needles() {
  const out: { d: string; c: string }[] = [];
  for (let i = 0; i < 34; i++) {
    const t = i / 33, x = 6 + t * 112, y = 12 - Math.sin(t * Math.PI) * 4 + t * 4;
    const up = i % 2 === 0, a = (up ? -1 : 1) * (0.6 + ((i * 37) % 10) / 25), L = 9 + ((i * 13) % 5);
    const ex = x + Math.cos(a + (up ? -0.4 : 0.4)) * L * 0.6, ey = y + Math.sin(a) * L;
    out.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`, c: i % 3 ? '#2F9E44' : '#40C057' });
  }
  return out;
}
const NEEDLES = needles();
function Ball({ id, cx, cy, r, top }: { id: string; cx: number; cy: number; r: number; top: number }) {
  return <g className="xm-ball" style={{ transformOrigin: `${cx}px ${top}px` }}>
    <path d={`M${cx} ${top}V${cy - r - 3}`} stroke="#ADB5BD" strokeWidth="1.2" />
    <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
    <rect x={cx - 3.5} y={cy - r - 4} width="7" height="5" rx="1.5" fill="#DEE2E6" />
    <ellipse cx={cx - r * .35} cy={cy - r * .4} rx={r * .28} ry={r * .18} transform={`rotate(-30 ${cx - r * .35} ${cy - r * .4})`} fill="#fff" opacity=".75" />
  </g>;
}
const GRAD = (id: string, a: string, b: string, c: string) => (
  <radialGradient id={id} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} /></radialGradient>
);
export function Christmas() {
  return <>
    <svg className="xm-garland" viewBox="0 0 124 66" width="124" height="66" aria-hidden>
      <defs>{GRAD('xm-r', '#FFA8A8', '#F03E3E', '#A61E1E')}{GRAD('xm-g', '#FFF3BF', '#FCC419', '#E67700')}{GRAD('xm-p', '#E5DBFF', '#7C5CFF', '#4C2DB0')}</defs>
      <path d="M4 12C40 6 84 6 120 16" stroke="#7B5A43" strokeWidth="3" strokeLinecap="round" fill="none" />
      {NEEDLES.map((n, i) => <path key={i} d={n.d} stroke={n.c} strokeWidth="2.6" strokeLinecap="round" />)}
      <Ball id="xm-r" cx={32} cy={40} r={11} top={16} /><Ball id="xm-g" cx={64} cy={30} r={8} top={14} /><Ball id="xm-p" cx={94} cy={46} r={10} top={18} />
      <circle cx="48" cy="16" r="3.2" fill="#E03131" /><circle cx="52" cy="19" r="3.2" fill="#C92A2A" /><circle cx="80" cy="17" r="3" fill="#E03131" />
    </svg>
    <svg className="xm-flake is-1" viewBox="0 0 24 24" aria-hidden><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" stroke="#A5D8FF" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    <svg className="xm-flake is-2" viewBox="0 0 24 24" aria-hidden><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" stroke="#D0EBFF" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    <svg className="xm-star" viewBox="0 0 24 24" aria-hidden><path d="M12 1.5l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 8.7l7.1-.6z" fill="#FCC419" /></svg>
  </>;
}
