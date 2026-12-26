'use client';

/* The Mylo app icon family (Figma "Mylo · App icon and home screen", 1471:205):
   an ink base, a colour glow behind, a frosted glass glyph with one bright
   accent. Mylo AI is Mylo himself peeking, in glass. */
export type Glass = 'mylo' | 'focus' | 'vibe' | 'journal' | 'milestones' | 'chest' | 'games' | 'challenges' | 'pets'
  | 'house' | 'visits' | 'eggs' | 'photo' | 'customise' | 'themes' | 'widgets' | 'resub' | 'lift' | 'stride' | 'wake' | 'style' | 'search';

export const TONE: Record<Glass, string> = {
  mylo: '#8B5CF6', focus: '#3E7BFA', vibe: '#F04848', journal: '#22A55B', milestones: '#F0710F', chest: '#F5B302',
  games: '#7C5CFF', challenges: '#EC4F86', pets: '#18B57A', house: '#8B5CF6', visits: '#2F8BF0', eggs: '#F2B705',
  photo: '#9A9AA5', customise: '#E14FB5', themes: '#14B8C4', widgets: '#B4B4BE', resub: '#7C5CFF', lift: '#F0710F',
  stride: '#18A05E', wake: '#2F6BF0', style: '#E14FB5', search: '#9A9AA5'
};
const G = 'rgba(255,255,255,.2)';
const S = 'rgba(255,255,255,.92)';
/* Each glyph: frosted body plus one accent in the app's colour. */
function Glyph({ id, tone }: { id: Glass; tone: string }) {
  const p = { fill: G, stroke: S, strokeWidth: 1.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (id) {
    case 'focus': return <><circle cx="12" cy="13.5" r="7.5" {...p} /><path d="M10 3.5h4" {...p} fill="none" /><path d="M12 13.5l3.4-3.4" stroke={tone} strokeWidth="2.2" strokeLinecap="round" /></>;
    case 'vibe': return <><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" {...p} /><path d="M19 2.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill={tone} /></>;
    case 'journal': return <><path d="M3.5 5.5c3-1 5.5-.6 8.5 1 3-1.6 5.5-2 8.5-1v13c-3-1-5.5-.6-8.5 1-3-1.6-5.5-2-8.5-1z" {...p} /><path d="M12 6.5v13" {...p} fill="none" /><path d="M15.5 4.5v5l1.5-1 1.5 1v-5.4" fill={tone} /></>;
    case 'milestones': return <><path d="M6 21V3.5" {...p} fill="none" /><path d="M6 4.5h12l-2.6 3.8L18 12H6z" {...p} /><circle cx="11" cy="8.2" r="1.6" fill={tone} /></>;
    case 'chest': return <><path d="M4 11h16v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5z" {...p} /><path d="M4 11V9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" {...p} /><rect x="10.5" y="9.5" width="3" height="4.5" rx="1.2" fill={tone} /></>;
    case 'games': return <><path d="M7 7.5h10a5 5 0 0 1 4.9 6l-.6 3a2.4 2.4 0 0 1-4 1.2L15.5 16h-7l-1.8 1.7a2.4 2.4 0 0 1-4-1.2l-.6-3A5 5 0 0 1 7 7.5z" {...p} /><path d="M7.5 11v3M6 12.5h3" stroke={tone} strokeWidth="1.8" strokeLinecap="round" /><circle cx="15.5" cy="11.5" r="1" fill={tone} /><circle cx="17.5" cy="13.3" r="1" fill={tone} /></>;
    case 'challenges': return <><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" {...p} /><circle cx="19" cy="4.5" r="1.6" fill={tone} /></>;
    case 'pets': return <><ellipse cx="12" cy="15.5" rx="4.6" ry="3.6" {...p} /><circle cx="6" cy="10" r="1.9" {...p} /><circle cx="9.4" cy="6.5" r="1.9" {...p} /><circle cx="14.6" cy="6.5" r="1.9" {...p} /><circle cx="18" cy="10" r="1.9" {...p} /><ellipse cx="12" cy="15.6" rx="1.6" ry="1" fill={tone} /></>;
    case 'house': return <><path d="M3.5 11 12 4l8.5 7v9.5h-17z" {...p} /><rect x="10" y="14" width="4" height="6.5" rx="1.2" fill={tone} /></>;
    case 'visits': return <><rect x="6" y="3" width="12" height="17" rx="2" {...p} /><path d="M3.5 21h17" {...p} fill="none" /><circle cx="14.6" cy="12" r="1.1" fill={tone} /></>;
    case 'eggs': return <><path d="M12 3c3.6 0 6.5 5.6 6.5 10a6.5 6.5 0 0 1-13 0C5.5 8.6 8.4 3 12 3z" {...p} /><path d="M6 13l2-1.6 2 1.6 2-1.6 2 1.6 2-1.6 2 1.6" stroke={tone} strokeWidth="1.6" fill="none" strokeLinejoin="round" /></>;
    case 'photo': return <><path d="M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z" {...p} /><circle cx="12" cy="14" r="3.4" fill="rgba(80,80,90,.65)" stroke={S} strokeWidth="1.4" /></>;
    case 'customise': case 'style': return <><path d="M8.5 3.5 4 6l1.8 4H8v10.5h8V10h2.2L20 6l-4.5-2.5a3.5 3.5 0 0 1-7 0z" {...p} /><path d="M8 13h8" stroke={tone} strokeWidth="2.2" strokeLinecap="round" /></>;
    case 'themes': return <><path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.2-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" {...p} /><circle cx="7.5" cy="11" r="1.4" fill={tone} /><circle cx="10" cy="7" r="1.4" fill={tone} /><circle cx="14.5" cy="7" r="1.4" fill={tone} /></>;
    case 'widgets': return <><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" {...p} /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" {...p} /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" {...p} /><rect x="13" y="13" width="7.5" height="7.5" rx="2" fill="rgba(255,255,255,.55)" stroke={S} strokeWidth="1.5" /></>;
    case 'resub': return <><rect x="3" y="5" width="18" height="14" rx="3" {...p} /><path d="M3 9.5h18" {...p} fill="none" /><path d="M7 14.5h4" stroke={tone} strokeWidth="2" strokeLinecap="round" /></>;
    case 'lift': return <><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6" {...p} fill="none" strokeWidth="2.2" /><path d="M6.5 12h11" stroke={tone} strokeWidth="2.2" strokeLinecap="round" /></>;
    case 'stride': return <><path d="M4 16c0-3 2-4 2-7s1.6-5 4-5 2.4 2.2 1.4 5S9 13.5 9 16a2.5 2.5 0 0 1-5 0z" {...p} /><path d="M14 20c0-2.6 1.4-3.4 1.4-6s1.6-4.4 3.6-4.4 2.2 2 1.3 4.6-1.3 3.4-1.3 5.8a2.5 2.5 0 0 1-5 0z" fill={tone} opacity=".9" /></>;
    case 'wake': return <><circle cx="12" cy="13" r="7.5" {...p} /><path d="M5 3 2.5 5.5M19 3l2.5 2.5" {...p} fill="none" /><path d="M12 9.5V13l2.5 2" stroke={tone} strokeWidth="2.2" strokeLinecap="round" /></>;
    case 'search': return <><circle cx="11" cy="11" r="7" {...p} /><path d="m20.5 20.5-4.5-4.5" {...p} fill="none" /></>;
    default: return null;
  }
}

/* Mylo's head peeking up from the bottom, in frosted glass: just the head
   shape and his own eyes (two pills joined by a line), no blush or mouth. */
function GlassMylo() {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden className="gi-mylo">
      <defs>
        <linearGradient id="gi-mylo-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" /><stop offset="1" stopColor="#FFFFFF" stopOpacity=".55" /></linearGradient>
        <radialGradient id="gi-mylo-shine" cx=".3" cy=".25" r=".5"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".9" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M10 64V40C10 25 19 14 32 14c4 0 6-3 9-6 1 3 0 6 2 8 6 4 11 12 11 24v24z" fill="url(#gi-mylo-body)" stroke="rgba(255,255,255,.95)" strokeWidth="1" />
      <ellipse cx="24" cy="27" rx="10" ry="7" fill="url(#gi-mylo-shine)" />
      <rect x="20" y="36" width="7" height="4.4" rx="2.2" fill="#1A1A22" />
      <rect x="37" y="36" width="7" height="4.4" rx="2.2" fill="#1A1A22" />
      <path d="M27 38.2h10" stroke="#1A1A22" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function GlassIcon({ id, size = 62 }: { id: Glass; size?: number }) {
  const tone = TONE[id];
  return (
    <span className={`gi${id === 'mylo' ? ' is-mylo' : ''}`} style={{ width: size, height: size, ['--gi-tone' as string]: tone }} aria-hidden>
      <span className="gi-glow" />
      {id === 'mylo' ? <GlassMylo /> : (
        <svg viewBox="0 0 24 24" width={size * 0.54} height={size * 0.54} className="gi-glyph"><Glyph id={id} tone={tone} /></svg>
      )}
      <span className="gi-gloss" />
    </span>
  );
}
